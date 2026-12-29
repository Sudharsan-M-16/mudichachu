"""Make a real TLS connection to the local MCP endpoint over an ephemeral port."""

import socket
import subprocess
import sys
import time
from contextlib import contextmanager

import httpx
import pytest
from test_accounts import login, seed, staff
from test_continuity import approved
from test_office_mcp import call, data
from test_office_mcp import office as office_fixture
from test_tasks import post

from app import accounts, handover
from app import office_mcp as mcp
from app.main import create
from scripts.browser_accounts import temporary_tls

office = office_fixture


@contextmanager
def listening(tmp_path, path, token):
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
                yield client
        finally:
            server.terminate()
            try:
                server.wait(timeout=4)
            except subprocess.TimeoutExpired:
                server.kill()
                server.wait(timeout=3)


def test_local_tls(tmp_path, office):
    path, _, _, _, token = office
    with listening(tmp_path, path, token) as client:
        assert data(call(client))["request_count"] == 1
        mcp.revoke(path, token)
        assert call(client).status_code == 401


def fictional_handover(tmp_path):
    """Build the rehearsal via real account actions without issuing a grant."""
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    first, second, desk, south = [login(app, key) for key in codes[:4]]
    slot = "Collect your certificate at Window 3 on 7 January 2027 from 10 AM to 1 PM."
    pickup = (
        slot
        + "\nBring your original student ID.\nIf collecting for someone else, bring a signed authorization letter."
    )
    need = "Please provide a signed copy of the application.\nWe will reply by 24 December 2026."
    for student, decision, reply in [
        (first, "resolved", pickup),
        (second, "needs information", need),
    ]:
        draft = approved(student)
        post(student, "submit_ticket", 2, index=0, digest=draft["digest"])
        new = next(r for r in staff(desk) if r["status"] == "received")
        seen = next(r for r in staff(desk, "seen", new) if r["id"] == new["id"])
        staff(desk, "respond", seen, text=reply, decision=decision)
    post(first, "suggest", 5, index=0, text=pickup)
    post(first, "accept", 5)
    ticket = next(r for r in staff(desk) if r["status"] == "resolved")
    staff(
        desk,
        "announce",
        ticket,
        decision="reviewed",
        text="Certificate pickup has moved from Window 3 to Window 5.",
    )

    rows = sorted(staff(desk), key=lambda r: r["status"] != "resolved")
    sel = {t["id"]: t["version"] for t in rows}
    request = {
        "tickets": [
            {k: r[k] for k in ("id", "version", "awaiting_review")} for r in rows
        ]
    }
    url = "/api/office/handover"
    assert south.post(url, json=request).status_code == 409
    with pytest.raises(ValueError):
        mcp.issue(path, accounts.lookup(path, codes[3]), sel)
    actor = accounts.lookup(path, codes[2])
    return path, actor, rows, sel, desk, url, request, second, need


def test_selected_handover_from_two_application_requests(tmp_path):
    """Two real fictional office exchanges, then an independent TLS reader."""
    path, actor, rows, sel, desk, url, request, second, need = fictional_handover(tmp_path)
    token = mcp.issue(path, actor, sel, reviewed=rows)
    with listening(tmp_path, path, token) as client:
        init = client.post(
            "/mcp",
            json={
                "jsonrpc": "2.0",
                "method": "initialize",
                "id": 1,
                "params": {
                    "protocolVersion": "2025-11-25",
                    "capabilities": {},
                    "clientInfo": {"name": "local", "version": "1"},
                },
            },
        )
        assert init.json()["result"]["protocolVersion"] == "2025-11-25"
        notified = client.post(
            "/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"}
        )
        assert notified.status_code == 202
        tools = client.post(
            "/mcp", json={"jsonrpc": "2.0", "method": "tools/list", "id": 2}
        ).json()["result"]["tools"]
        assert len(tools) == 8 and all(t["annotations"]["readOnlyHint"] for t in tools)
        view = data(call(client))
        assert view == desk.post(url, json=request).json()
        assert (
            view["request_count"],
            view["requirement_count"],
            view["unconditional_count"],
            view["conditional_count"],
        ) == (2, 3, 2, 1)
        assert view["outstanding_count"] is None and view["office_review"] == ["R2"]
        assert data(call(client, "list_revised_instructions"))["revised"] == ["R1"]
        assert data(call(client, "list_due_requests"))["due_today"] == (
            ["R1", "R2"] if handover.today_ist() == "2027-01-15" else []
        )
        assert data(call(client, "list_overdue_commitments"))["past_promises"] == (
            ["R2"] if handover.today_ist() > "2026-12-24" else []
        )
        assert data(call(client, "get_confirmed_facts", ref="R2"))["promise_dates"] == [
            "2026-12-24"
        ]
        assert (
            data(call(client, "get_task_status", ref="R1"))["student_completion"]
            == "not_shared"
        )
        assert (
            data(call(client, "get_pickup_readiness", ref="R1"))["pickup"]["changes"][
                0
            ]["to"]
            == 5
        )
        duty = data(call(client, "get_pending_requirements", ref="R1"))["requirements"][
            1
        ]
        assert (
            duty["condition"] == "if_collecting_for_another"
            and duty["action"] == "bring_signed_authorization_letter"
        )
        assert "error" in call(client, "get_task_status", ref="R3").json()
        assert sorted(staff(desk), key=lambda r: r["status"] != "resolved") == rows
        post(second, "suggest", 5, index=0, text=need)
        post(second, "accept", 5)
        assert call(client).status_code == 401
        assert desk.post(url, json=request).status_code == 409
    with accounts.database(path) as db:
        audit = db.execute("SELECT operation,status FROM connector_audit").fetchall()
    assert {op for op, status in audit if status == 200} >= set(mcp.DESCRIPTIONS)
    assert ("stale", 401) in audit
