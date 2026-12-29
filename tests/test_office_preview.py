"""The tunnel can discover tools before it can read even a fictional ticket."""

import json
import secrets

import pytest
from fastapi.testclient import TestClient
from test_office_mcp import call, data
from test_office_mcp import office as office_fixture

from app import office_mcp as mcp
from app import tasks

office = office_fixture
HOST = "fictional-registration-111.trycloudflare.com"


def new_session(path, now):
    discovery = secrets.token_urlsafe(32)
    preview = mcp.Preview(HOST, tasks.identity(discovery), clock=lambda: now[0])
    client = TestClient(
        mcp.application(path, preview=preview),
        base_url="https://" + HOST,
        headers={"x-forwarded-proto": "https", "authorization": "Bearer " + discovery},
    )
    return preview, client, discovery


def rpc(c, method):
    packet = {"jsonrpc": "2.0", "method": method}
    if method != "notifications/initialized":
        packet["id"] = 7
    return c.post("/mcp", json=packet)


def test_registration_never_reads_data_or_upgrades_an_existing_key(office):
    path, _, _, ticket, grant = office
    current = [20]
    preview, c, discovery = new_session(path, current)
    assert rpc(c, "initialize").json()["result"]["capabilities"]["tools"]
    assert rpc(c, "notifications/initialized").status_code == 202
    response = rpc(c, "tools/list")
    tools = response.json()["result"]["tools"]
    assert {row["name"] for row in tools} == mcp.DESCRIPTIONS.keys()
    assert all(row["annotations"]["readOnlyHint"] for row in tools)
    assert response.headers["cache-control"] == "no-store"
    for tool in tools:
        denied = call(c, tool["name"], ref="R1")
        assert denied.status_code == 403 and not denied.content
    assert rpc(c, "registration/issue").status_code == 403
    c.headers["authorization"] = "Bearer " + grant
    assert call(c).status_code == 401  # Even a real database grant has to be selected.
    with pytest.raises(ValueError):
        preview.activate(tasks.identity(discovery))
    preview.activate(tasks.identity(grant))
    assert data(call(c))["request_count"] == 1
    with pytest.raises(ValueError):
        preview.activate(tasks.identity(grant))
    c.headers["authorization"] = "Bearer " + discovery
    assert rpc(c, "tools/list").status_code == 401
    c.headers["authorization"] = "Bearer " + grant
    mcp.revoke(path, grant)
    assert call(c).status_code == 401
    audit = json.dumps(preview.counts)
    assert all(x not in audit + response.text for x in (ticket["id"], grant, discovery))
    assert preview.counts["tools/list"] == 1
    assert preview.counts["denied"] == 9
    preview.close()
    assert call(c).status_code == 401


def test_registration_is_host_bound_tls_only_and_time_limited(tmp_path):
    now = [100]
    # Discovery works with no database at all.
    db = tmp_path / "absent"
    preview, c, key = new_session(db, now)
    assert rpc(c, "tools/list").status_code == 200
    for headers in (
        {"x-forwarded-proto": "http"},
        {"host": "other.trycloudflare.com"},
        {"host": mcp.HOST},
        {"origin": "https://evil.invalid"},
        {"cookie": "x=test"},
        {"forwarded": "proto=https"},
        {"x-forwarded-host": "evil.invalid"},
        [("x-forwarded-proto", "https"), ("x-forwarded-proto", "https")],
    ):
        assert c.post("/mcp", json={}, headers=headers).status_code == 403
    for url in ("/mcp?key=redacted", "/mcp/", "/%6dcp", "/api/state", "/docs", "/"):
        assert c.post(url, json={}).status_code == 403
    assert c.get("/mcp").status_code == 405
    assert c.post("http://" + HOST + "/mcp", json={}).status_code == 403
    assert (
        c.post(
            "/mcp", content=b"[]", headers={"content-type": "application/json"}
        ).status_code
        == 400
    )
    del c.headers["x-forwarded-proto"]
    assert rpc(c, "tools/list").status_code == 403
    c.headers["x-forwarded-proto"] = "https"
    now[0] += 5400
    assert rpc(c, "tools/list").status_code == 401
    with pytest.raises(ValueError):
        preview.activate(tasks.identity("another"))
    assert not db.exists()
    for host in (
        "",
        "trycloudflare.com",
        "w.trycloudflare.com.example.org",
        "localhost",
        HOST + ":443",
        "*." + HOST,
    ):
        with pytest.raises(ValueError):
            mcp.Preview(host, tasks.identity(key))


def test_registration_budget_and_revocation_without_database(tmp_path):
    preview, c, _ = new_session(tmp_path / "missing", [1])
    for _ in range(mcp.LIMIT):
        assert rpc(c, "ping").status_code == 200
    assert rpc(c, "ping").status_code == 429
    preview.close()
    assert rpc(c, "ping").status_code == 401


def test_discovery_cannot_spend_the_data_grant_or_extend_its_deadline(office):
    path, _, _, _, token = office
    now = [0]
    preview, client, _ = new_session(path, now)
    assert call(client).status_code == 403
    assert rpc(client, "tools/list").status_code == 200
    now[0] = 5300
    preview.activate(tasks.identity(token))
    client.headers["authorization"] = "Bearer " + token
    assert data(call(client))["request_count"] == 1
    now[0] += 100
    assert call(client).status_code == 401
    # Explicit shutdown revokes the database grant as well as the preview.
    mcp.revoke(path, token)


def test_registration_never_treats_an_input_parameter_as_a_permission(office):
    path, _, _, _, token = office
    now = [80]
    preview, client, _ = new_session(path, now)
    headers = [("Authorization", "Bearer " + token)] * 2
    assert client.post("/mcp", json={}, headers=headers).status_code == 401
    packet = {
        "id": 8,
        "method": "tools/list",
        "params": {"method": "tools/call", "name": "prepare_handover", "unit": "north"},
        "jsonrpc": "2.0",
    }
    result = client.post("/mcp", json=packet).json()["result"]
    assert list(result) == ["tools"]
    assert "requests" not in result
    preview.activate(tasks.identity(token))
    client.headers["authorization"] = "Bearer " + token
    assert "error" in call(client, "get_task_status", ref="R2").json()
    assert "error" in call(client, "prepare_handover", unit="south").json()
    assert "error" in call(client, "send_message").json()
    now[0] += 900
    assert call(client).status_code == 401
