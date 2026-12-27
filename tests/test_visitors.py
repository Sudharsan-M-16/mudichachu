from fastapi.testclient import TestClient

from app.main import ORIGIN, create


def test_isolation():
    app = create()
    with TestClient(app, base_url=ORIGIN) as a, TestClient(app, base_url=ORIGIN) as b:
        response = a.get("/api/state")
        assert "microphone=(self)" in response.headers["permissions-policy"]
        s = response.json()
        headers = {"origin": ORIGIN, "x-nonce": s["nonce"]}
        data = {"revision": 0, "text": s["example"]}
        assert a.post("/api/interpret", headers=headers, json=data).status_code == 200
        other = b.get("/api/state").json()
        assert other["nonce"] != s["nonce"] and not other["sources"]
        assert b.post("/api/interpret", headers=headers, json=data).status_code == 403


def test_hosted(monkeypatch):
    now = [0]
    origin = "https://sample.example.org"
    monkeypatch.setenv("MUDICHACHU_ORIGIN", origin)
    with TestClient(create(clock=lambda: now[0]), base_url=origin) as client:
        assert client.get("/ready").status_code == 200
        response = client.get("/api/state")
        assert "microphone=()" in response.headers["permissions-policy"]
        assert all(
            k in response.headers["set-cookie"].lower()
            for k in [
                "secure",
                "httponly",
                "samesite=strict",
                "max-age=1800",
                "__host-",
            ]
        )
        assert "strict-transport-security" in response.headers
        assert client.get("https://other.example.org/api/state").status_code == 403
        now[0] = 1801
        assert client.get("/api/state").json()["nonce"] != response.json()["nonce"]


def test_public_boundary(monkeypatch):
    origin = "https://sample.example.org"
    monkeypatch.setenv("MUDICHACHU_ORIGIN", origin)

    class Paid:
        live = True

    import pytest

    with pytest.raises(ValueError):
        create(Paid())
    with TestClient(create(), base_url=origin) as client:
        assert client.get("/health", headers={"host": "internal:8000"}).json() == {
            "ok": True,
            "mode": "offline",
        }
        assert (
            client.get("/api/state", headers={"host": "internal:8000"}).status_code
            == 403
        )
        for _ in range(90):
            assert client.get("/api/state").status_code == 200
        assert client.get("/api/state").status_code == 429


def test_restricted_error_headers_and_sanitized_route_counts(monkeypatch, capsys):
    import json

    origin = "https://sample.example.org"
    monkeypatch.setenv("MUDICHACHU_ORIGIN", origin)
    with TestClient(create(), base_url=origin) as client:
        for path in ("tasks", "reply/answer", "office", "SENSITIVE-path"):
            response = client.post(
                "/api/" + path + "?SENSITIVE-value",
                headers={"origin": "https://other.example.org"},
                json={"text": "SENSITIVE-body"},
            )
            assert response.status_code == 403
            assert response.headers["cache-control"] == "no-store"
            assert response.headers["referrer-policy"] == "no-referrer"
            assert "frame-ancestors 'none'" in response.headers["content-security-policy"]
            assert "microphone=()" in response.headers["permissions-policy"]
    logs = capsys.readouterr().out
    assert "SENSITIVE" not in logs
    records = [json.loads(line) for line in logs.splitlines()]
    assert [r["operation"] for r in records] == [
        "tasks", "reply/answer", "office", "unknown"
    ]
    assert all(r["status"] == 403 and r["estimated_credits"] == 0 for r in records)
