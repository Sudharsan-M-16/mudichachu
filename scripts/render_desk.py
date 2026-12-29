"""Run the regular local desk or an expiring, provider-free two-person rehearsal."""

import argparse
import asyncio
import json
import os
import re
import secrets
import time
from pathlib import Path
from tempfile import TemporaryDirectory

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, PlainTextResponse

from app import accounts, provider, tasks
from app.domain import require
from scripts import render_host, render_neon
from scripts.render_host import port

WINDOW = 90 * 60
SEATS = {"student": "learner", "staff": "clerk"}


def window():
    keys = {role: secrets.token_urlsafe(32) for role in SEATS}
    return {
        "expires": int(time.time()) + WINDOW,
        **{role: tasks.identity(key) for role, key in keys.items()},
    }, keys


def prepare(directory):
    require(directory is not None and not directory.exists())
    checkout = Path(__file__).resolve().parents[1]
    require(not directory.resolve().is_relative_to(checkout))
    settings, keys = window()
    directory.mkdir(mode=0o700)
    require(directory.stat().st_mode & 0o077 == 0)
    files = {role + ".key": key for role, key in keys.items()}
    files["render-window.txt"] = json.dumps(settings, separators=(",", ":"))
    for name, value in files.items():
        with open(
            directory / name, "x", opener=lambda p, flags: os.open(p, flags, 0o600)
        ) as output:
            output.write(value + "\n")
    print("Only render-window.txt goes into DESK_WINDOW. Keep both .key files private.")
    print(
        "Access ends at",
        time.strftime("%Y-%m-%d %H:%M:%S UTC", time.gmtime(settings["expires"])),
    )


def settings_for(raw):
    if raw is None:
        return None
    require(0 < len(raw) <= 256)
    config = provider.strict(raw)
    require(type(config) is dict and config.keys() == {*SEATS, "expires"})
    for role in SEATS:
        require(
            type(config[role]) is str and re.fullmatch("[a-f0-9]{64}", config[role])
        )
    require(config["student"] != config["staff"])
    expires = config["expires"]
    require(type(expires) is int and 0 < expires <= time.time() + WINDOW)
    return config if expires > time.time() else None


def response(status, **body):
    return JSONResponse(
        body,
        status,
        headers={
            "Cache-Control": "no-store",
            "X-Content-Type-Options": "nosniff",
            "Referrer-Policy": "no-referrer",
            "Content-Security-Policy": "default-src 'none'",
        },
    )


def application(env, folder):
    host = render_host.guard(env, desk=True)
    grant = render_neon.read(env, host)
    persistent = grant is not None
    config = (
        {"expires": grant["expires"]}
        if persistent
        else settings_for(env.get("DESK_WINDOW"))
    )
    revision = env.get("RENDER_GIT_COMMIT", "")
    origin = "https://" + host
    if config is None:
        # Health-only boot lets an operator check Render before issuing any access.
        app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    else:
        from app.main import create

        until = config["expires"]
        end = time.monotonic() + (until - time.time())
        if grant:
            path = render_neon.connect(folder, grant)
        else:
            path = folder / "desk.db"
            require(not path.exists() and not path.is_symlink())
            with accounts.database(path, initialize=True) as db:
                for role, name in SEATS.items():
                    accounts.provision(db, name, role, "sample", config[role], until)
        app = create(
            task_path=path,
            accounts=True,
            rehearsal_origin=origin,
            temporary_until=until,
        )

    # Browser profiles fetch modules in parallel. Bound body processing
    # independently so static downloads never consume the upload budget.
    requests = asyncio.Semaphore(8)

    def opened():
        return config is not None and time.time() < until and time.monotonic() < end

    @app.middleware("http")
    async def edge(request: Request, call_next):
        headers = request.headers
        if (
            headers.getlist("host") != [host]
            or headers.getlist("origin") not in ([], [origin])
            or "forwarded" in headers
            or headers.getlist("x-forwarded-host") not in ([], [host])
        ):
            return response(403, error="Use the assigned website.")
        path = request.scope["path"]
        if (
            request.method == "GET"
            and path == "/health"
            and not request.scope["query_string"]
        ):
            health = response(
                200, ok=True, mode="offline", window="open" if opened() else "closed"
            )
            if render_neon.REVISION.fullmatch(revision):
                health.headers["X-Desk-Revision"] = revision
            health.headers["X-Desk-Storage"] = (
                "none" if not opened() else "postgres" if persistent else "temporary"
            )
            return health
        if not opened():
            if path == "/ready":
                return response(503, ok=False)
            if path == "/" and request.method == "GET":
                return PlainTextResponse(
                    "The temporary practice desk is closed. Ask the organizer before starting a new session.",
                    403,
                    headers={"Cache-Control": "no-store", "X-Robots-Tag": "noindex"},
                )
            return response(403, error="This temporary desk is closed.")
        # Render terminates TLS. Forwarding metadata never chooses a user or peer.
        if (
            headers.getlist("x-forwarded-proto") != ["https"]
            or path in ("/mcp", "/reply.html")
            or path.startswith("/api/reply/")
        ):
            return response(403, error="Use the assigned HTTPS desk.")
        if persistent:
            # Render's private proxies can change across restarts. Use a shared
            # persistent bucket, never a client-supplied IP or role.
            request.scope["client"] = ("render-desk", 0)
            if request.scope["query_string"] and path.startswith("/api/"):
                return response(400, error="No API query parameters.")
        if path.startswith("/api/") or request.method == "POST" or path == "/ready":
            if requests.locked():
                return response(429, error="The practice desk is busy. Wait a moment.")
            async with requests:
                result = await call_next(request)
        else:
            result = await call_next(request)
            if (
                request.method == "GET"
                and result.status_code == 200
                and "set-cookie" not in result.headers
                and re.fullmatch(
                    r"/(?:core/|fonts/)?[a-zA-Z0-9_-]+\.(?:css|m?js|woff2|svg|webp)",
                    path,
                )
            ):
                result.headers["Cache-Control"] = "private, max-age=60, must-revalidate"
        if not opened():
            return response(403, error="This temporary desk is closed.")
        result.headers["X-Robots-Tag"] = "noindex, nofollow, noarchive"
        return result

    return app


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("prepare", "serve"))
    parser.add_argument("--directory", type=Path)
    args = parser.parse_args()
    os.umask(0o077)
    if args.action == "prepare":
        prepare(args.directory)
        return
    require(args.directory is None)
    env = os.environ
    number = port(env)
    if "DESK_WINDOW" in env or any(
        k == "RENDER" or k.startswith("RENDER_") for k in env
    ):
        with TemporaryDirectory() as folder:
            try:
                app = application(env, Path(folder))
            except (ValueError, TypeError, RecursionError, OSError):
                raise SystemExit(
                    "Check the isolated offline Render settings."
                ) from None
            render_host.serve(app, number, connections=32)
    else:
        # Existing operator-managed installation with persistent /data.
        from app.main import app

        render_host.serve(app, number)


if __name__ == "__main__":
    main()
