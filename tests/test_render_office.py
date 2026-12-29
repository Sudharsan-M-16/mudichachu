"""Render-like edge in front of a disposable, local MCP service. No network."""

import json
import time
from datetime import date, timedelta

import pytest
from fastapi.testclient import TestClient
from test_connector_tls import fictional_handover
from test_office_mcp import call, data

from app import office_mcp as mcp
from scripts import check_release
from scripts import render_office as hosted

HOST = "office-demo-123.onrender.com"
ENV = {
    "RENDER": "true",
    "RENDER_SERVICE_TYPE": "web",
    "RENDER_EXTERNAL_HOSTNAME": HOST,
    "RENDER_EXTERNAL_URL": "https://" + HOST,
    "MUDICHACHU_MODE": "offline",
}


def client(app, key):
    return TestClient(
        app,
        base_url="http://" + HOST,
        headers={"Authorization": "Bearer " + key, "X-Forwarded-Proto": "https"},
    )


def tools(c):
    return c.post("/mcp", json={"jsonrpc": "2.0", "id": 3, "method": "tools/list"})


def test_discovery_isolated_across_restarts(tmp_path, capsys):
    plan = hosted.plan("discover")
    with hosted.service(ENV, plan, tmp_path) as (app, challenge):
        assert not list(tmp_path.iterdir())
        key = hosted.derive(plan, HOST, challenge)
        c = client(app, key)
        assert len(tools(c).json()["result"]["tools"]) == 8
        assert call(c).status_code == 403
        assert c.get("/mcp").status_code == 405
        assert c.get("/ready").status_code == 403
        assert c.post("/api/office", json={}).status_code == 403
        assert tools(client(app, plan["seed"])).status_code == 401
        for changed in (
            {"host": "another.onrender.com"},
            {"origin": "https://different.onrender.com"},
            {"x-forwarded-host": HOST},
            {"x-forwarded-proto": "http"},
            {"cookie": "unexpected"},
        ):
            assert c.post("/mcp", json={}, headers=changed).status_code == 403
        del c.headers["x-forwarded-proto"]
        assert tools(c).status_code == 403
        assert not list(tmp_path.iterdir())
    with hosted.service(ENV, plan, tmp_path) as (again, nonce):
        assert nonce != challenge
        assert tools(client(again, key)).status_code == 401
    logs = str(capsys.readouterr())
    assert plan["seed"] not in logs and key not in logs


def test_approved_fictional_run_equals_staff_report_and_fails_closed(tmp_path):
    local = tmp_path / "reference"
    path, _, _, _, desk, url, body, _, _ = fictional_handover(local)
    expected = desk.post(url, json=body).json()
    assert expected["request_count"] == 2 and expected["requirement_count"] == 3
    reviewed = hosted.plan("fictional", expected)
    slot = tmp_path / "run"
    slot.mkdir(mode=0o700)
    with hosted.service(ENV, reviewed, slot) as (app, challenge):
        key = hosted.derive(reviewed, HOST, challenge)
        c = client(app, key)
        assert tools(c).status_code == 200
        assert data(call(c)) == expected
        assert "error" in call(c, "prepare_handover", unit="south").json()
        assert "error" in call(c, "get_task_status", ref="R3").json()
        assert "error" in call(c, "submit_ticket").json()
        assert (
            tools(
                client(app, hosted.derive(reviewed, "other.onrender.com", challenge))
            ).status_code
            == 401
        )
        for _ in range(mcp.LIMIT - 5):
            assert tools(c).status_code == 200
        assert call(c).status_code == 429
    assert call(c).status_code == 401
    assert path.exists()
    reviewed["scope"] = "f" * 64
    with (
        pytest.raises(ValueError),
        hosted.service(ENV, reviewed, tmp_path / "mismatch"),
    ):
        pytest.fail("mismatched expected report")


def test_config_rejects_untrusted_sites_and_credentials(tmp_path):
    plan = hosted.plan("discover")
    for patch in (
        {"RENDER": "false"},
        {"RENDER_SERVICE_TYPE": "other"},
        {"MUDICHACHU_MODE": "live"},
        {"SARVAM_API_KEY": "fake"},
        {"MUDICHACHU_DB": "outside.db"},
        {"DESK_WINDOW": "wrong service"},
        {"DATABASE_URL": "unrelated"},
        {"RENDER_EXTERNAL_URL": "http://" + HOST},
        {"RENDER_EXTERNAL_HOSTNAME": "evil.onrender.com.attacker.invalid"},
        {"RENDER_EXTERNAL_HOSTNAME": "host.trycloudflare.com"},
    ):
        with (
            pytest.raises(ValueError),
            hosted.service({**ENV, **patch}, plan, tmp_path),
        ):
            pytest.fail("insecure deployment")
    for patch in (
        {"mode": "fictional"},
        {"mode": "live"},
        {"db": "ignored"},
        {"scope": "a" * 64},
        {"seed": "none"},
        {"expires": int(time.time()) - 1},
        {"expires": int(time.time()) + 5401 + 20},
    ):
        with (
            pytest.raises(ValueError),
            hosted.service(ENV, {**plan, **patch}, tmp_path),
        ):
            pytest.fail("insecure configuration")
    assert not list(tmp_path.iterdir())


def test_midnight_changes_the_approved_report_and_revokes_the_grant(
    tmp_path, monkeypatch
):
    today = date.fromisoformat(mcp.handover.today_ist())
    _, _, report = hosted.rehearsal(tmp_path / "review.db")
    plan = hosted.plan("fictional", report)
    with hosted.service(ENV, plan, tmp_path) as (app, nonce):
        c = client(app, hosted.derive(plan, HOST, nonce))
        assert data(call(c)) == report
        with monkeypatch.context() as patch:
            patch.setattr(
                mcp.handover,
                "today_ist",
                lambda: (today + timedelta(days=1)).isoformat(),
            )
            assert call(c).status_code == 401
        assert call(c).status_code == 401


def test_status_evidence_has_no_user_input_or_credentials(tmp_path, capsys):
    plan = hosted.plan("discover")
    with hosted.service(ENV, plan, tmp_path) as (app, nonce):
        key = hosted.derive(plan, HOST, nonce)
        c = client(app, key)
        assert tools(c).status_code == 200
        assert call(c, "sensitive").status_code == 403
        assert c.post("/private?leak=sensitive", json={}).status_code == 403
        assert tools(client(app, "private")).status_code == 401
    lines = capsys.readouterr().out.splitlines()
    events = [json.loads(line) for line in lines]
    assert [event["status"] for event in events] == [200, 403, 403, 401]
    assert events[0]["operation"] == "tools/list"
    assert all(set(row) == {"event", "status", "operation", "count"} for row in events)
    for value in ("sensitive", "private", key, nonce, plan["seed"]):
        assert value not in "".join(lines)


def test_local_key_issuance_exclusive_and_expired(tmp_path, monkeypatch):
    plan = hosted.plan("discover")
    directory = tmp_path / "operator"
    directory.mkdir(mode=0o700)
    hosted.write_private(directory / "office.json", json.dumps(plan))
    with hosted.service(ENV, plan, tmp_path) as (app, nonce):
        hosted.bind(directory, HOST, nonce)
        secret = directory / "shared-key"
        c = client(app, secret.read_text().strip())
        assert tools(c).status_code == 200
        assert secret.stat().st_mode & 0o077 == 0
        with pytest.raises(FileExistsError):
            hosted.bind(directory, HOST, nonce)
        monkeypatch.setattr(time, "time", lambda: plan["expires"])
        assert tools(c).status_code == 401
        with pytest.raises(ValueError):
            hosted.derive(plan, HOST, nonce)


def test_operator_credentials_stay_outside_the_repository(tmp_path, monkeypatch):
    root = tmp_path / "checkout"
    root.mkdir()
    monkeypatch.setattr(hosted, "__file__", str(root / "scripts/render_office.py"))
    alias = tmp_path / "alias"
    alias.symlink_to(root, target_is_directory=True)
    for location in (root, alias):
        with pytest.raises(ValueError):
            hosted.prepare("discover", location / "desk")
    assert not list(root.iterdir())


def test_release_scan_blocks_connector_secrets_even_if_the_plan_is_renamed():
    assert check_release.restricted("nested/office.json")
    assert check_release.restricted("nested/shared-key")
    with pytest.raises(SystemExit):
        check_release.check_blob(json.dumps(hosted.plan("discover")).encode())


def test_database_expiry_cannot_outlive_the_service_approval(tmp_path, monkeypatch):
    _, _, report = hosted.rehearsal(tmp_path / "review.db")
    plan = hosted.plan("fictional", report)
    plan["expires"] -= 300
    with hosted.service(ENV, plan, tmp_path) as (_, nonce):
        key = hosted.derive(plan, HOST, nonce)
        with monkeypatch.context() as patch:
            patch.setattr(time, "time", lambda: plan["expires"])
            # Simulate a request already in the worker queue at the time limit.
            result, _ = mcp.dispatch(
                tmp_path / "fictional.db",
                mcp.tasks.identity(key),
                {"jsonrpc": "2.0", "id": 1, "method": "tools/list"},
            )
            assert result.status_code == 401
