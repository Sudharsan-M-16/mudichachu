"""Make a real TLS connection to the local MCP endpoint over an ephemeral port."""

import socket
import subprocess
import sys
import time

import httpx
import pytest
from test_office_mcp import call, data
from test_office_mcp import office as office_fixture

from app import office_mcp as mcp
from scripts.browser_accounts import temporary_tls

office = office_fixture


def test_local_tls(tmp_path, office):
    path, _, _, _, token = office
    flags, _, context = temporary_tls(tmp_path)
    with socket.socket() as sock:
        sock.bind(("127.0.0.1", 0))
        server = subprocess.Popen(
            [
                sys.executable,
                "-c",
                (
                    "import sys,uvicorn; from app.office_mcp import application; "
                    "uvicorn.run(application(sys.argv[1]),fd=int(sys.argv[2]),access_log=False,"
                    "proxy_headers=False,ssl_certfile=sys.argv[3],ssl_keyfile=sys.argv[4])"
                ),
                str(path),
                str(sock.fileno()),
                flags[1],
                flags[3],
            ],
            pass_fds=(sock.fileno(),),
            env={},
        )
        try:
            with httpx.Client(
                base_url=f"https://127.0.0.1:{sock.getsockname()[1]}",
                headers={
                    "host": mcp.HOST,
                    "authorization": "Bearer " + token,
                    "accept": "application/json, text/event-stream",
                },
                verify=context,
                trust_env=False,
                timeout=2,
            ) as client:
                for _ in range(80):
                    if server.poll() is not None:
                        pytest.fail("Server stopped")
                    if sock.getsockopt(socket.SOL_SOCKET, socket.SO_ACCEPTCONN):
                        break
                    time.sleep(0.05)
                assert data(call(client))["request_count"] == 1
                mcp.revoke(path, token)
                assert call(client).status_code == 401
        finally:
            server.terminate()
            try:
                server.wait(timeout=4)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait(timeout=3)
