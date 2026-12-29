"""Local Docker-only rehearsal of the two Render entrypoints. No cloud credentials."""

import argparse
import json
import os
import ssl
import subprocess
import threading
import time
from contextlib import contextmanager
from http.client import HTTPConnection
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory

import httpx

from scripts import render_desk, render_office
from scripts.browser_accounts import ROOT, temporary_tls
from scripts.container_check import docker

HOST = "mudichachu-local-check.onrender.com"
ORIGIN = "https://" + HOST
PORT = 10837


@contextmanager
def container(image, *extra):
    """Publish to loopback only, pin CPU and RAM, remove the disposable container."""
    started = time.monotonic()
    cid = docker(
        "run",
        "-d",
        "--read-only",
        "--cap-drop=ALL",
        "--security-opt=no-new-privileges",
        "--memory=512m",
        "--memory-swap=512m",
        "--cpus=0.1",
        "--pids-limit=96",
        "--tmpfs=/tmp:rw,noexec,nosuid,size=32m",
        "-p",
        f"127.0.0.1::{PORT}",
        "-e",
        f"PORT={PORT}",
        "-e",
        "RENDER=true",
        "-e",
        "RENDER_SERVICE_TYPE=web",
        "-e",
        "RENDER_EXTERNAL_HOSTNAME=" + HOST,
        "-e",
        "RENDER_EXTERNAL_URL=" + ORIGIN,
        *extra,
        image,
    )
    try:
        address = docker("port", cid, f"{PORT}/tcp")
        assert address.startswith("127.0.0.1:")
        with httpx.Client(
            base_url="http://" + address,
            trust_env=False,
            timeout=5,
            headers={"Host": HOST, "X-Forwarded-Proto": "https"},
        ) as client:
            for attempt in range(180):
                if (
                    attempt % 12 == 0
                    and docker("inspect", "-f", "{{.State.Running}}", cid) != "true"
                ):
                    raise RuntimeError(
                        "Container exited before readiness. Check image and file permissions."
                    )
                try:
                    # A non-authenticating local readiness probe, never an MCP operation.
                    r = client.get("/health")
                    if r.status_code in (200, 403):
                        break
                except httpx.TransportError:
                    pass
                time.sleep(0.16)
            else:
                raise RuntimeError("Local image did not reach readiness")
            print(
                f"Local container startup {time.monotonic() - started:.2f}s", flush=True
            )
            yield cid, address, client
        peak = int(docker("exec", cid, "cat", "/sys/fs/cgroup/memory.peak"))
        assert peak < 512 * 1024 * 1024
        print(f"Peak cgroup memory {peak / 1048576:.1f} MiB", flush=True)
    finally:
        try:
            docker("stop", "-t", "5", cid)
        finally:
            docker("rm", "-f", cid)


def office(image, folder, mode):
    report = None
    if mode == "fictional":
        _, _, report = render_office.rehearsal(folder / "fixture.db")
    settings = render_office.plan(mode, report)
    config = folder / "office.json"
    config.write_text(json.dumps(settings))
    # Only the unprivileged image needs to read this throwaway file. Its parent
    # is a private temporary directory, never the checkout or a real grant.
    config.chmod(0o444)
    with container(image, "-v", str(config) + ":/etc/secrets/office.json:ro") as (
        cid,
        _,
        c,
    ):
        assert c.get("/api/state").status_code == 403
        nonce = docker("logs", cid).split("Office boot challenge ")[1].splitlines()[0]
        token = render_office.derive(settings, HOST, nonce)
        listing = {"jsonrpc": "2.0", "id": 1, "method": "tools/list"}
        assert c.post("/mcp", json=listing).status_code == 401
        c.headers["Authorization"] = "Bearer " + token
        result = c.post("/mcp", json=listing).raise_for_status().json()["result"]
        assert len(result["tools"]) == 8
        assert all(tool["annotations"]["readOnlyHint"] for tool in result["tools"])
        r = c.post(
            "/mcp",
            json={
                **listing,
                "method": "tools/call",
                "params": {"name": "prepare_handover", "arguments": {}},
            },
        )
        if report is None:
            assert r.status_code == 403
        else:
            assert (
                json.loads(r.raise_for_status().json()["result"]["content"][0]["text"])
                == report
            )
        assert all(s not in docker("logs", cid) for s in (token, settings["seed"]))
        print("PASS local connector", mode)


@contextmanager
def local_tls(folder, address):
    """Browser test only. Never forward a supplied destination or log a request."""

    class Edge(BaseHTTPRequestHandler):
        def log_message(self, *args):
            pass

        def do_GET(self):
            if self.headers.get_all("Host") != [HOST] or not self.path.startswith("/"):
                return self.send_error(403)
            size = int(self.headers.get("Content-Length", "0"))
            if not 0 <= size < 32000:
                return self.send_error(413)
            conn = HTTPConnection(address, timeout=6)
            try:
                started = time.monotonic()
                headers = dict(self.headers.items())
                headers.update({"X-Forwarded-Proto": "https", "Connection": "close"})
                conn.request(self.command, self.path, self.rfile.read(size), headers)
                r = conn.getresponse()
                buf = r.read()
                route = (
                    self.path
                    if self.path in {"/api/account/login", "/api/state", "/api/office"}
                    else "other"
                )
                if r.status >= 400 or route != "other":
                    print(
                        f"Edge {route} {r.status} in {time.monotonic() - started:.2f}s",
                        flush=True,
                    )
                self.send_response(r.status)
                for name, value in r.getheaders():
                    if name.lower() not in {
                        "transfer-encoding",
                        "connection",
                        "content-length",
                    }:
                        self.send_header(name, value)
                self.send_header("Content-Length", str(len(buf)))
                self.end_headers()
                self.wfile.write(buf)
            finally:
                conn.close()

        do_POST = do_GET

    flags, pin, _ = temporary_tls(folder)
    with ThreadingHTTPServer(("127.0.0.1", 0), Edge) as server:
        tls = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
        tls.load_cert_chain(flags[1], flags[3])
        server.socket = tls.wrap_socket(server.socket, server_side=True)
        thread = threading.Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            yield server.server_port, pin
        finally:
            server.shutdown()
            thread.join(timeout=3)


def browser(folder, address, keys, chromium, phone, *, persistent=False):
    with local_tls(folder, address) as (port, pin):
        options = {
            "executablePath": str(chromium.resolve(strict=True)),
            "args": [
                "--disable-background-networking",
                "--no-proxy-server",
                pin,
                f"--host-resolver-rules=MAP {HOST}:443 127.0.0.1:{port}, MAP * ~NOTFOUND",
            ],
        }
        config = folder / "browser.json"
        config.write_text(
            json.dumps(
                {"browser": {"browserName": "chromium", "launchOptions": options}}
            )
        )
        script = folder / "test.js"
        spec = (ROOT / "tests/browser-accounts.js").read_text()
        script.write_text(
            "async page=>("
            + spec
            + ")(page,"
            + json.dumps([keys["student"], keys["staff"]])
            + ",null,"
            + json.dumps(phone)
            + ","
            + json.dumps(persistent)
            + ")"
        )

        def cli(*args):
            result = subprocess.run(
                ["playwright-cli", "-s=render-" + str(port), *args],
                cwd=ROOT,
                capture_output=True,
                timeout=75,
                text=True,
                check=False,
            )
            if result.returncode or "### Error" in result.stdout:
                import re

                found = re.search(r"account-stage=([a-z-]{1,40})", result.stdout)
                raise RuntimeError(
                    "Browser failed at " + (found[1] if found else "launch")
                )
            return result.stdout

        try:
            cli("open", ORIGIN, "--config=" + str(config))
            assert "PASS issued seats" in cli("run-code", "--filename", str(script))
            print("PASS simulated TLS with separate student and staff browsers")
        finally:
            cli("close")


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("image")
    parser.add_argument("--office", choices=("discover", "fictional"))
    parser.add_argument("--chromium", type=Path)
    parser.add_argument("--phone-student", action="store_true")
    args = parser.parse_args()
    os.umask(0o077)
    with TemporaryDirectory() as tmp:
        folder = Path(tmp)
        if args.office:
            office(args.image, folder, args.office)
            return
        if not args.chromium:
            with container(args.image) as (_, _, c):
                assert c.get("/health").json()["window"] == "closed"
                assert (
                    c.get("/api/state").status_code == 403
                    and c.get("/ready").status_code == 503
                )
                print("PASS closed before invitations")
            return
        settings, keys = render_desk.window()
        with container(args.image, "-e", "DESK_WINDOW=" + json.dumps(settings)) as (
            cid,
            address,
            c,
        ):
            assert c.get("/ready").status_code == 200
            assert (
                c.get(
                    "/api/state", headers={"Origin": "https://sudharsan-m-16.github.io"}
                ).status_code
                == 403
            )
            browser(folder, address, keys, args.chromium, args.phone_student)
            assert not any(key in docker("logs", cid) for key in keys.values())


if __name__ == "__main__":
    main()
