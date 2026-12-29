"""One-worker, single-boot Render Free rehearsal. No app server or public control API."""

import argparse
import asyncio
import base64
import hmac
import json
import os
import re
import secrets
import stat
import time
from collections import Counter
from contextlib import contextmanager
from pathlib import Path
from tempfile import TemporaryDirectory

from app import office_mcp as mcp
from app import provider, tasks
from app.domain import require

TTL = {"discover": 5400, "fictional": 900}
RANDOM = re.compile(r"[A-Za-z0-9_-]{43}")
SECRET = Path("/etc/secrets/office.json")


class RenderPreview(mcp.Preview):
    """The edge owns TLS only on the explicitly selected Render web service."""

    hostname = re.compile(r"[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.onrender\.com")

    def secure_transport(self, request):
        # No general proxy trust. matches() also checks the one forwarded
        # protocol, raw path and excluded headers. Host is pinned at boot.
        return request.headers.getlist("x-forwarded-proto") == ["https"]

    def authorize(self, digest):
        return time.time() < self.expires and super().authorize(digest)


class Evidence:
    """Emit only bounded server-defined counters, never request values."""

    def __init__(self):
        self.events = Counter()

    def __call__(self, status, operation):
        if operation not in mcp.DESCRIPTIONS and operation not in {
            "initialize",
            "notifications/initialized",
            "tools/list",
            "ping",
            "denied",
            "refused",
            "unavailable",
            "stale",
            "limit",
        }:
            operation = "rejected"
        self.events[status, operation] += 1
        count = self.events[status, operation]
        # Retain the full rehearsal window and then sample repeated rejections.
        if count <= mcp.LIMIT or count & (count - 1) == 0:
            print(
                json.dumps(
                    {
                        "event": "office_mcp",
                        "status": status,
                        "operation": operation,
                        "count": count,
                    }
                ),
                flush=True,
            )


def plan(mode, report=None):
    require(mode in TTL)
    require(
        (mode == "discover" and report is None)
        or (
            mode == "fictional"
            and isinstance(report, dict)
            and report.get("request_count") == 2
        )
    )
    return {
        "mode": mode,
        "expires": int(time.time()) + TTL[mode],
        "seed": secrets.token_urlsafe(32),
        "scope": mcp.fingerprint(report) if report else "",
    }


def derive(settings, host, nonce):
    """A fresh public challenge makes credentials from previous boots useless."""
    require(settings.keys() == {"mode", "expires", "seed", "scope"})
    mode = settings["mode"]
    require(mode in TTL and type(settings["expires"]) is int)
    require(0 < settings["expires"] - time.time() <= TTL[mode])
    require(RenderPreview.hostname.fullmatch(host))
    require(RANDOM.fullmatch(nonce) and RANDOM.fullmatch(settings["seed"]))
    selection = settings["scope"]
    require(
        selection == ""
        if mode == "discover"
        else re.fullmatch("[a-f0-9]{64}", selection)
    )
    binding = "\n".join(
        ("office-v1", host, nonce, mode, str(settings["expires"]), selection)
    )
    raw = hmac.digest(settings["seed"].encode(), binding.encode(), "sha256")
    return base64.urlsafe_b64encode(raw).rstrip(b"=").decode("ascii")


def guard(env):
    require(env.get("RENDER") == "true" and env.get("RENDER_SERVICE_TYPE") == "web")
    require(env.get("MUDICHACHU_MODE") == "offline")
    require(
        not any(
            k.startswith(("SARVAM_", "GRANT_", "MUDICHACHU_"))
            and k != "MUDICHACHU_MODE"
            for k in env
        )
    )
    host = env.get("RENDER_EXTERNAL_HOSTNAME", "")
    require(RenderPreview.hostname.fullmatch(host))
    require(env.get("RENDER_EXTERNAL_URL") == "https://" + host)
    return host


def rehearsal(path):
    from scripts.fictional_office import build

    return asyncio.run(build(path))


@contextmanager
def service(env, settings, folder):
    host = guard(env)
    nonce = secrets.token_urlsafe(32)
    digest = tasks.identity(derive(settings, host, nonce))
    path = folder / "fictional.db"
    require(not path.exists())
    data = settings["mode"] == "fictional"
    # Data mode is a new authorized boot. It cannot accept the discovery key.
    preview = RenderPreview(host, secrets.token_hex(32) if data else digest)
    preview.expires = settings["expires"]
    preview.until = time.monotonic() + min(
        TTL[settings["mode"]], preview.expires - time.time()
    )
    if data:
        actor, tickets, expected = rehearsal(path)
        require(mcp.fingerprint(expected) == settings["scope"])
        selected = {t["id"]: t["version"] for t in tickets}
        mcp._issue(path, actor, selected, digest, tickets, expires=preview.expires)
        preview.activate(digest)
    try:
        yield (
            mcp.application(
                path,
                preview=preview,
                reviewed_report=settings["scope"] if data else None,
                audit=Evidence(),
            ),
            nonce,
        )
    finally:
        preview.close()
        if data:
            mcp.revoke_digest(path, digest)


def outside_checkout(directory):
    require(not directory.resolve().is_relative_to(Path(__file__).resolve().parents[1]))
    require(not directory.is_symlink())


def write_private(path, value):
    outside_checkout(path.parent)
    require(path.parent.stat().st_mode & 0o077 == 0)
    with open(
        path, "x", opener=lambda name, flags: os.open(name, flags, 0o600)
    ) as stream:
        stream.write(value)


def bind(directory, host, nonce):
    outside_checkout(directory)
    file = directory / "office.json"
    require(directory.stat().st_mode & 0o077 == 0)
    require(stat.S_ISREG(file.lstat().st_mode) and file.stat().st_mode & 0o077 == 0)
    token = derive(provider.strict(file.read_text()), host, nonce)
    write_private(directory / "shared-key", token)


def prepare(mode, directory):
    require(directory is not None and not directory.exists())
    outside_checkout(directory)
    report = None
    if mode == "fictional":
        guard_local()
        with TemporaryDirectory() as temp:
            _, _, report = rehearsal(Path(temp) / "fictional.db")
        print(json.dumps(report, ensure_ascii=False, indent=2))
        require(
            input(
                "Review passed and fictional selection approved? Type FICTIONAL to continue. "
            )
            == "FICTIONAL"
        )
    directory.mkdir(mode=0o700)
    config = plan(mode, report)
    write_private(directory / "office.json", json.dumps(config))
    print(
        "Created the private configuration. UTC expiry",
        time.strftime("%Y-%m-%d %H:%M:%S", time.gmtime(config["expires"])),
    )


def guard_local():
    require(os.getenv("MUDICHACHU_MODE", "offline") == "offline")
    require(
        not any(
            k.startswith(("SARVAM_", "GRANT_", "MUDICHACHU_"))
            and k != "MUDICHACHU_MODE"
            for k in os.environ
        )
    )


def serve():
    import uvicorn

    guard(os.environ)
    port = int(os.environ["PORT"])
    require(1024 <= port <= 65535)
    settings = provider.strict(SECRET.read_bytes())
    with (
        TemporaryDirectory() as temp,
        service(os.environ, settings, Path(temp)) as (app, nonce),
    ):
        # This public challenge is useless without the operator's private seed.
        print("Office boot challenge", nonce, flush=True)
        uvicorn.run(
            app,
            host="0.0.0.0",
            port=port,
            workers=1,
            access_log=False,
            log_level="warning",
            server_header=False,
            proxy_headers=False,
            ws="none",
            limit_concurrency=12,
            timeout_keep_alive=4,
            timeout_graceful_shutdown=4,
            h11_max_incomplete_event_size=16384,
        )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("discover", "fictional", "bind", "serve"))
    parser.add_argument("--directory", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    if args.action == "serve":
        require(args.directory is None)
        serve()
    elif args.action == "bind":
        require(args.directory is not None)
        bind(
            args.directory,
            input("Exact Render hostname only > ").strip(),
            input("Public boot challenge > ").strip(),
        )
        print("Wrote shared-key privately. Do not send the key in chat.")
    else:
        prepare(args.action, args.directory)


if __name__ == "__main__":
    main()
