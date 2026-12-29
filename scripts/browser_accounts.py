"""Exercise an offline, disposable installation with two independent Chromium profiles."""

import argparse
import base64
import hashlib
import json
import os
import re
import shutil
import socket
import ssl
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "http://127.0.0.1:8001"
HOST = "127.0.0.1"


def temporary_tls(folder):
    """Pin one disposable localhost certificate in a testing browser process only."""
    crt, key = folder / "test.crt", folder / "test.key"

    def openssl(*args, data=None):
        return subprocess.run(
            ["openssl", *args],
            input=data,
            capture_output=True,
            timeout=10,
            check=True,
        ).stdout

    openssl(
        "req",
        "-x509",
        "-newkey",
        "rsa:2048",
        "-nodes",
        "-days",
        "1",
        "-subj",
        "/CN=office.test",
        "-addext",
        "subjectAltName=DNS:office.test,IP:127.0.0.1",
        "-keyout",
        str(key),
        "-out",
        str(crt),
    )
    pub = openssl("x509", "-pubkey", "-noout", "-in", str(crt))
    der = openssl("pkey", "-pubin", "-outform", "der", data=pub)
    pin = base64.b64encode(hashlib.sha256(der).digest()).decode("ascii")
    return (
        ["--ssl-certfile", str(crt), "--ssl-keyfile", str(key)],
        "--ignore-certificate-errors-spki-list=" + pin,
        ssl.create_default_context(cafile=crt),
    )


def visit_fixture():
    """Use one date for the two browsers, pickup and staff handover."""
    return _offline_clock("2027-01-07T11:10:00+05:30")


def reminder_fixture():
    """Keep the Jan 7 reminder in the future for browser-reply-date.js."""
    return _offline_clock("2026-12-27T09:00:00+00:00")


def _offline_clock(instant):
    from datetime import datetime
    from zoneinfo import ZoneInfo

    from app import handover, tasks
    from app.main import app

    if os.environ.get("MUDICHACHU_MODE") != "offline":
        raise ValueError("Use the offline browser harness")
    fixed = int(datetime.fromisoformat(instant).timestamp())
    tasks.visit_time = lambda: fixed
    handover.today_ist = lambda: datetime.fromtimestamp(fixed, ZoneInfo("Asia/Kolkata")).date().isoformat()
    return app


def run(chromium, scenario="accounts", https=False, desktop=False, reviewed_pickup=False, pg_test=None):
    from app.accounts import issue

    executable = shutil.which("playwright-cli")
    if executable is None:
        raise SystemExit("Playwright CLI is required.")
    with tempfile.TemporaryDirectory() as directory, socket.socket() as sock:
        folder = Path(directory)
        path = folder / "desk.db"
        if pg_test:
            import secrets

            from app import postgres
            from scripts.postgres_store import initialize

            if postgres.settings(pg_test)["host"] != "127.0.0.1" or not https:
                raise ValueError("Use a disposable loopback PostgreSQL server and --https.")
            profile = folder / "runtime.json"
            path = initialize(pg_test, profile, "mudtest_" + secrets.token_hex(5))
        keys = [
            issue(path, handle, role, "north")
            for handle, role in (
                ("student07", "student"),
                ("office03", "staff"),
                ("student23", "student"),
            )
        ]
        if reviewed_pickup and scenario != "conversation":
            raise ValueError("The reviewed pickup flag belongs to the conversation fixture")
        if scenario in ("voice-question","conversation") and https:
            raise ValueError("Voice pilot uses the isolated loopback profile only")
        if scenario not in ("accounts", "thread", "link", "leave", "pickup", "announcement", "voice-question", "conversation"):
            raise ValueError("Unknown browser scenario")
        spec = (ROOT / f"tests/browser-{scenario}.js").read_text()
        script = folder / "session.js"
        script.write_text(
            "async page=>{const run=("
            + spec
            + ");return run(page,"
            + json.dumps(keys)
            + ",("
            + (ROOT / "tests/attach-wave.js").read_text()
            + ")," + json.dumps(desktop) + "," + json.dumps(reviewed_pickup) + ")}"
        )
        sock.bind((HOST, 0))
        port = sock.getsockname()[1]
        origin = "https://office.test" if https else ORIGIN
        address = "office.test:443" if https else f"{HOST}:8001"
        flags, pin, context = temporary_tls(folder) if https else ([], "", None)
        options = {
            "args": [
                "--disable-background-networking",
                f"--host-resolver-rules=MAP {address} {HOST}:{port}",
                "--no-proxy-server",
                *([pin] if https else []),
            ]
        }
        if scenario=="conversation":
            options["args"] += ["--use-fake-device-for-media-stream", "--use-fake-ui-for-media-stream"]
        if chromium:
            options["executablePath"] = str(chromium.resolve(strict=True))
        config = folder / "chromium.json"
        config.write_text(
            json.dumps(
                {"browser": {"browserName": "chromium", "launchOptions": options}}
            )
        )
        # Never load a dotenv file, contact the user's own server or reuse browser state.
        env = {
            k: v
            for k, v in os.environ.items()
            if not k.startswith(("MUDICHACHU_", "SARVAM_", "GRANT_", "UV_ENV_FILE"))
        }
        env.update(
            MUDICHACHU_ORIGIN=origin,
            MUDICHACHU_MODE="offline",
            MUDICHACHU_WORKSPACE="accounts",
            MUDICHACHU_DB=str(path),
        )
        if pg_test:
            path.close()
            del env["MUDICHACHU_DB"]
            env["MUDICHACHU_PG_FILE"] = str(profile)
            env["MUDICHACHU_PG_SCHEMA"] = path.schema
        if reviewed_pickup:
            env["MUDICHACHU_TEST_PICKUP"] = "1"

        def cli(*args, timeout=70):
            response = subprocess.run(
                [executable, "-s=seat-" + str(port), *args],
                cwd=ROOT,
                env=env,
                timeout=timeout,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                text=True,
                check=False,
            )
            if response.returncode != 0 or "### Error" in response.stdout:
                milestone = re.search(r"account-stage=([a-z-]{1,32})", response.stdout)
                label = milestone[1] if milestone else "launcher"
                raise RuntimeError(
                    f"Browser check failed at {label}. See tests/browser-{scenario}.js."
                )
            return response.stdout

        server = subprocess.Popen(
            [
                sys.executable,
                "-m",
                "uvicorn",
                *(
                    ["scripts.browser_accounts:visit_fixture", "--factory"]
                    if scenario in ("pickup", "announcement")
                    else ["voice_question_app:app", "--app-dir", str(ROOT / "tests")]
                    if scenario == "voice-question"
                    else ["conversation_app:app", "--app-dir", str(ROOT / "tests"),
                          "--ws","websockets-sansio","--ws-max-size","2048","--ws-per-message-deflate","false"]
                    if scenario=="conversation"
                    else ["app.main:app"]
                ),
                "--fd",
                str(sock.fileno()),
                "--no-access-log",
                "--no-proxy-headers",
                *flags,
            ],
            pass_fds=(sock.fileno(),),
            cwd=ROOT,
            env=env,
        )
        try:
            import time

            for _ in range(50):
                if server.poll() is not None:
                    raise RuntimeError("Isolated server failed to start")
                try:
                    probe = Request(
                        f"{origin.split(':')[0]}://{HOST}:{port}/ready",
                        headers={"Host": origin.split("://")[1]},
                    )
                    with urlopen(probe, timeout=1, context=context) as r:
                        if json.load(r) == {"ok": True, "mode": "offline"}:
                            break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("Disposable database unavailable")
            cli("open", origin, "--config=" + str(config), timeout=16)
            output = cli("run-code", "--filename", str(script))
            if '"PASS issued seats' not in output:
                raise RuntimeError("Browser check did not complete.")
            print(f"PASS offline isolated profiles · {scenario}")
        finally:
            # Close keep-alive clients before uvicorn drains the TLS sockets.
            try:
                cli("close", timeout=9)
            finally:
                server.terminate()
                try:
                    server.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    server.kill()
                    server.wait(timeout=5)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--chromium", type=Path, help="Optional path to a local Chromium executable"
    )
    parser.add_argument(
        "--scenario",
        choices=["accounts", "thread", "link", "leave", "pickup", "announcement", "voice-question", "conversation"],
        default="accounts",
    )
    parser.add_argument(
        "--https",
        action="store_true",
        help="Use an ephemeral, loopback-only TLS origin. Requires local OpenSSL.",
    )
    parser.add_argument("--desktop", action="store_true", help="Exercise the conversation at desktop width")
    parser.add_argument("--pg-test", type=Path, help="Disposable local TLS test cluster profile only")
    parser.add_argument("--reviewed-pickup", action="store_true", help="Exercise the synthetic conversation on a reviewed counter change")
    args = parser.parse_args()
    run(args.chromium, args.scenario, args.https, args.desktop, args.reviewed_pickup, args.pg_test)
