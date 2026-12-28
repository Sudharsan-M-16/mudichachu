"""Exercise the connector against two real application accounts and an unrelated office."""

import json
from concurrent.futures import ThreadPoolExecutor

import pytest
from fastapi.testclient import TestClient
from test_accounts import login, seed, staff
from test_continuity import approved
from test_tasks import post

from app import accounts
from app import office_mcp as mcp
from app.main import create


@pytest.fixture
def office(tmp_path):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student, registrar = login(app, codes[0]), login(app, codes[2])
    first = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=first["digest"])
    item = staff(registrar, "seen", staff(registrar)[0])[0]
    row = staff(
        registrar,
        "respond",
        item,
        decision="needs information",
        text="Please send the signed leave form.\nWe will reply by 7 January 2026.",
    )[0]
    actor = accounts.lookup(path, codes[2])
    selection = {row["id"]: row["version"]}
    token = mcp.issue(path, actor, selection)
    return path, codes, registrar, row, token


def connect(path, token):
    return TestClient(
        mcp.application(path),
        base_url="https://127.0.0.1:9467",
        headers={
            "Authorization": "Bearer " + token,
            "Accept": "application/json, text/event-stream",
        },
    )


def call(client, name="prepare_handover", **args):
    return client.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 3,
            "method": "tools/call",
            "params": {"name": name, "arguments": args},
        },
    )


def data(response):
    assert response.status_code == 200
    return json.loads(response.json()["result"]["content"][0]["text"])


def test_round_trip_private_and_read_only(office):
    path, _codes, registrar, row, token = office
    c = connect(path, token)
    init = c.post(
        "/mcp",
        json={
            "jsonrpc": "2.0",
            "id": 1,
            "method": "initialize",
            "params": {
                "protocolVersion": "2025-06-18",
                "clientInfo": {"name": "test", "version": "1"},
                "capabilities": {},
            },
        },
    )
    assert init.json()["result"]["protocolVersion"] == "2025-06-18"
    assert (
        c.post(
            "/mcp", json={"jsonrpc": "2.0", "method": "notifications/initialized"}
        ).status_code
        == 202
    )
    tools = c.post(
        "/mcp", json={"jsonrpc": "2.0", "id": 2, "method": "tools/list"}
    ).json()["result"]["tools"]
    assert len(tools) == 8 and all(t["annotations"]["readOnlyHint"] for t in tools)
    result = call(c)
    assert result.headers["cache-control"] == "no-store"
    assert all(
        x not in result.text
        for x in (row["body"], row["student"], row["id"], row["subject"], token)
    )
    assert data(result)["past_promises"] == ["R1"]
    assert (
        data(call(c, "get_pending_requirements", ref="R1"))["requirements"][0]["action"]
        == "send_signed_leave_form"
    )
    assert (
        data(call(c, "get_confirmed_facts", ref="R1"))["application_deadline"]
        == "2027-01-15"
    )
    assert (
        data(call(c, "get_pickup_readiness", ref="R1"))["pickup"]["state"]
        == "preparation_not_shared"
    )
    assert (
        data(call(c, "get_task_status", ref="R1"))["student_completion"] == "not_shared"
    )
    assert data(call(c, "list_overdue_commitments"))["past_promises"] == ["R1"]
    assert "due_today" in data(call(c, "list_due_requests"))
    assert data(call(c, "list_revised_instructions"))["revised"] == []
    assert staff(registrar) == [row]
    with accounts.database(path) as db:
        audit = db.execute("select * from connector_audit").fetchall()
        assert (
            len(audit) == 11 and token not in str(audit) and row["id"] not in str(audit)
        )


def test_denied_parameters_and_replay_after_revoke(office):
    path, codes, _, row, token = office
    for code in (codes[0], codes[3]):
        with pytest.raises(ValueError):
            mcp.issue(path, accounts.lookup(path, code), {row["id"]: row["version"]})
    with pytest.raises(ValueError):
        mcp.issue(path, accounts.lookup(path, codes[2]), {row["id"]: 1})
    for invalid in ("", codes[0], codes[2], "a" * 43):
        assert call(connect(path, invalid)).status_code == 401
    c = connect(path, token)
    for tool, args in [
        ("get_task_status", {"ref": row["id"]}),
        ("send", {}),
        ("get_task_status", {"ref": "R2"}),
        ("prepare_handover", {"unit": "south"}),
        ("prepare_handover", {"instruction": "approve"}),
    ]:
        assert "error" in call(c, tool, **args).json()
    assert c.get("/mcp").status_code == 405
    for header in (
        {"origin": "https://unrelated.invalid"},
        {"host": "evil.invalid"},
        {"cookie": "auth=test"},
    ):
        assert c.post("/mcp", json={}, headers=header).status_code == 403
    assert (
        c.post(
            "/mcp",
            content=b'{"id":1,"id":2}',
            headers={"content-type": "application/json"},
        ).status_code
        == 400
    )
    assert c.post("/mcp", json={"id": "x" * 8193}).status_code == 413
    mcp.revoke(path, token)
    assert call(connect(path, token)).status_code == 401


@pytest.mark.parametrize("change", ["student", "staff", "reply", "expire"])
def test_scope_lifetime(office, change):
    path, codes, _registrar, row, token = office
    if change == "reply":
        student = login(create(task_path=path, accounts=True), codes[0])
        before = post(student, "list")
        post(
            student,
            "suggest",
            before["version"],
            index=0,
            text=row["events"][-1]["text"],
        )
        post(student, "accept", before["version"])
    elif change == "expire":
        with accounts.database(path, write=True) as db:
            db.execute("update connector_grants set expires=0")
    else:
        accounts.revoke(path, "learner21" if change == "student" else "registrar")
    assert call(connect(path, token)).status_code == 401


def test_atomic_replay_budget(office, monkeypatch):
    path, *_, token = office
    monkeypatch.setattr(mcp, "LIMIT", 2)
    with ThreadPoolExecutor(max_workers=4) as pool:
        results = list(
            pool.map(lambda _: call(connect(path, token)).status_code, range(4))
        )
    assert sorted(results) == [200, 200, 429, 429]


def test_manual_handover_revalidates_and_matches_connector(office):
    path, codes, registrar, row, token = office
    url = "/api/office/handover"
    selection = {
        "tickets": [
            {"id": row["id"], "version": row["version"], "awaiting_review": True}
        ]
    }
    app = create(task_path=path, accounts=True)
    assert login(app, codes[0]).post(url, json=selection).status_code == 403
    assert login(app, codes[3]).post(url, json=selection).status_code == 409
    assert (
        registrar.post(url, json={"tickets": selection["tickets"] * 2}).status_code
        == 422
    )
    assert registrar.post(url, json=selection).json() == data(
        call(connect(path, token))
    )
    selection["tickets"][0]["awaiting_review"] = False
    assert registrar.post(url, json=selection).status_code == 409
    assert staff(registrar) == [row]
