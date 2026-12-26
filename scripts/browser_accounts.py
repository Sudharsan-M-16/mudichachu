"""Exercise an offline, disposable installation with two independent Chromium profiles."""

import argparse
import json
import os
import re
import shutil
import socket
import subprocess
import sys
import tempfile
from pathlib import Path
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
ORIGIN = "http://127.0.0.1:8001"
HOST = "127.0.0.1"


def run(chromium, scenario="accounts"):
    from app.accounts import issue

    executable = shutil.which("playwright-cli")
    if executable is None:
        raise SystemExit("Playwright CLI is required.")
    with tempfile.TemporaryDirectory() as directory, socket.socket() as sock:
        folder = Path(directory)
        path = folder / "desk.db"
        keys = [
            issue(path, handle, role, "north")
            for handle, role in (
                ("student07", "student"),
                ("office03", "staff"),
                ("student23", "student"),
            )
        ]
        if scenario not in ("accounts", "thread", "link", "leave", "pickup"):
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
            + "))}"
        )
        sock.bind((HOST, 0))
        port = sock.getsockname()[1]
        options = {
            "args": [
                "--disable-background-networking",
                f"--host-resolver-rules=MAP {HOST}:8001 {HOST}:{port}",
            ]
        }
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
            MUDICHACHU_ORIGIN=ORIGIN,
            MUDICHACHU_MODE="offline",
            MUDICHACHU_WORKSPACE="accounts",
            MUDICHACHU_DB=str(path),
        )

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
                "app.main:app",
                "--fd",
                str(sock.fileno()),
                "--no-access-log",
                "--no-proxy-headers",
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
                        f"http://{HOST}:{port}/ready", headers={"Host": f"{HOST}:8001"}
                    )
                    with urlopen(probe, timeout=1) as r:
                        if json.load(r) == {"ok": True, "mode": "offline"}:
                            break
                except OSError:
                    time.sleep(0.1)
            else:
                raise RuntimeError("Disposable database unavailable")
            cli("open", ORIGIN, "--config=" + str(config), timeout=16)
            output = cli("run-code", "--filename", str(script))
            if '"PASS issued seats' not in output:
                raise RuntimeError("Browser check did not complete.")
            print(f"PASS offline isolated profiles · {scenario}")
        finally:
            server.terminate()
            try:
                server.wait(timeout=5)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait(timeout=5)
            cli("close", timeout=9)


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument(
        "--chromium", type=Path, help="Optional path to a local Chromium executable"
    )
    parser.add_argument(
        "--scenario",
        choices=["accounts", "thread", "link", "leave", "pickup"],
        default="accounts",
    )
    args = parser.parse_args()
    run(args.chromium, args.scenario)
