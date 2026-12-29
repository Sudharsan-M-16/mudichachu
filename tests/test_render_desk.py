"""No remote requests. Exercise the actual accounts, task engine and HTTP boundary."""

import asyncio
import json
import time

import httpx
import pytest
from fastapi.testclient import TestClient
from test_accounts import approved, post, staff

from app import accounts, tasks
from scripts import render_desk as desk

HOST = "mudichachu-lab-1.onrender.com"
ORIGIN = "https://" + HOST
ENV = {
    "RENDER": "true",
    "RENDER_EXTERNAL_URL": ORIGIN,
    "RENDER_EXTERNAL_HOSTNAME": HOST,
    "RENDER_SERVICE_TYPE": "web",
    "PORT": "10837",
    "MUDICHACHU_MODE": "offline",
    "MUDICHACHU_DB": "/data/tasks.sqlite3",
}


def client(app, key=None):
    c = TestClient(
        app, base_url=ORIGIN, headers={"origin": ORIGIN, "x-forwarded-proto": "https"}
    )
    if key:
        state = c.get("/api/state").json()
        c.headers["x-nonce"] = state["nonce"]
        assert c.post("/api/account/login", json={"key": key}).status_code == 200
        state = c.get("/api/state").json()
        c.headers["x-nonce"] = state["nonce"]
    return c


def test_small_static_cache_is_separate_from_data_and_upload_slots(tmp_path):
    settings, keys = desk.window()
    app = desk.application(dict(ENV, DESK_WINDOW=json.dumps(settings)), tmp_path)
    c = client(app)
    assert c.get("/").headers["cache-control"] == "no-store"
    assert c.get("/api/state").headers["cache-control"] == "no-store"
    for path in ("/scenes.webp", "/core/live-adapter.mjs", "/app.css", "/app.js"):
        r = c.get(path)
        assert r.status_code == 200 and "max-age=60" in r.headers["cache-control"]
        assert "set-cookie" not in r.headers

    async def load():
        started, finish = asyncio.Event(), asyncio.Event()
        hits = 0

        async def pause():
            nonlocal hits
            hits += 1
            if hits == 8:
                started.set()
            await finish.wait()
            yield b"{}"

        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url=ORIGIN,
            headers={"x-forwarded-proto": "https"},
        ) as conn:
            nonce = (await conn.get("/api/state")).json()["nonce"]
            headers = {"x-nonce": nonce, "origin": ORIGIN}
            assert (
                await conn.post(
                    "/api/account/login", json={"key": keys["staff"]}, headers=headers
                )
            ).is_success
            headers.update(
                {
                    "x-nonce": (await conn.get("/api/state")).json()["nonce"],
                    "content-type": "application/json",
                    "content-length": "2",
                }
            )
            jobs = [
                asyncio.create_task(
                    conn.post("/api/office", headers=headers, content=pause())
                )
                for _ in range(8)
            ]
            try:
                await asyncio.wait_for(started.wait(), 2)
                assert (await conn.get("/api/state")).status_code == 429
                assert (await conn.get("/scenes.webp")).status_code == 200
            finally:
                finish.set()
                await asyncio.gather(*jobs)
            assert (await conn.get("/api/state")).status_code == 200

    asyncio.run(load())


def test_unconfigured_and_expired_boot_have_no_desk(tmp_path, monkeypatch):
    settings, _ = desk.window()
    monkeypatch.setattr(time, "time", lambda: settings["expires"])
    for env in [ENV, dict(ENV, DESK_WINDOW=json.dumps(settings))]:
        c = client(desk.application(env, tmp_path))
        assert c.get("/health").json() == {
            "ok": True,
            "mode": "offline",
            "window": "closed",
        }
        assert c.get("/ready").status_code == 503
        for path in ("/", "/api/state", "/index.html", "/mcp"):
            r = c.get(path)
            assert r.status_code == 403 and "set-cookie" not in r.headers
    assert not list(tmp_path.iterdir())


def test_zero_secret_two_role_delivery_expiry_and_revocation(
    tmp_path, capsys, monkeypatch
):
    settings, keys = desk.window()
    assert set(settings) == {"student", "staff", "expires"}
    for role, key in keys.items():
        assert key not in json.dumps(settings) and settings[role] == tasks.identity(key)
    env = dict(ENV, DESK_WINDOW=json.dumps(settings))
    app = desk.application(env, tmp_path)
    student, clerk = (client(app, keys[role]) for role in ("student", "staff"))
    state = student.get("/api/state").json()
    assert (
        state["mode"] == "offline" and state["temporary_until"] == settings["expires"]
    )
    assert (
        "voice_question" not in state
        and "pickup_dub" not in clerk.get("/api/state").json()
    )
    assert student.get("/ready").status_code == 200
    post(clerk, "list", status=403)
    staff(student, code=403)
    snapshot = approved(student)
    post(
        student,
        "issue_link",
        2,
        403,
        index=0,
        decision="share",
        digest=snapshot["digest"],
    )
    post(student, "add", 2, text="Unshared item")
    assert staff(clerk) == []
    post(student, "submit_ticket", 3, index=0, digest=snapshot["digest"])
    (t,) = staff(clerk)
    assert t["body"] == snapshot["body"] and "Unshared item" not in str(t)
    (seen,) = staff(clerk, "seen", t)
    staff(clerk, "seen", t, code=409)
    staff(clerk, "respond", seen, decision="resolved", text="Bring the signed form.")
    restored = client(app, keys["student"])
    item = post(restored, "list")["items"][0]
    assert item["ticket"]["pending"] == "Bring the signed form."
    assert item["stage"] not in tasks.CLOSED
    accounts.revoke(tmp_path / "desk.db", "clerk")
    staff(clerk, code=401)
    with pytest.raises(ValueError):
        desk.application(env, tmp_path)
    monkeypatch.setattr(time, "time", lambda: settings["expires"])
    assert restored.get("/api/state").status_code == 403
    assert restored.get("/health").json()["window"] == "closed"
    assert restored.get("/ready").status_code == 503
    logged = str(capsys.readouterr())
    for secret in (
        *keys.values(),
        *map(str, settings.values()),
        snapshot["body"],
        "Unshared item",
    ):
        assert secret not in logged


def test_same_origin_no_proxy_trust_no_guest_and_login_limits(tmp_path):
    settings, _ = desk.window()
    app = desk.application(dict(ENV, DESK_WINDOW=json.dumps(settings)), tmp_path)
    c = client(app)
    for change in [
        {"host": "other.onrender.com"},
        {"x-forwarded-proto": "http"},
        {"x-forwarded-host": "other.onrender.com"},
        {"origin": "https://sudharsan-m-16.github.io"},
        {"x-forwarded-proto": "https, http"},
    ]:
        r = c.get("/api/state", headers=change)
        assert r.status_code == 403 and "access-control-allow-origin" not in r.headers
    assert (
        c.options(
            "/api/state", headers={"origin": "https://sudharsan-m-16.github.io"}
        ).status_code
        == 403
    )
    assert c.post("/mcp", json={}).status_code == 403
    assert c.post("/api/reply/open", json={}).status_code == 403
    assert c.get("/reply.html").status_code == 403
    r = c.get("/api/state")
    assert all(
        s in r.headers["set-cookie"]
        for s in ("__Host-", "HttpOnly", "Secure", "SameSite=strict")
    )
    assert r.headers["cache-control"] == "no-store"
    c.headers["x-nonce"] = r.json()["nonce"]
    post(c, "list", status=401)
    for i in range(6):
        r = c.post(
            "/api/account/login",
            headers={"x-forwarded-for": f"192.0.2.{i}"},
            json={"key": "k" * 43},
        )
        assert r.status_code == (401 if i < 5 else 429)
    del c.headers["x-forwarded-proto"]
    assert c.get("/api/state").status_code == 403


def test_dedicated_render_environment_and_bounded_window(tmp_path):
    assert desk.port(ENV) == 10837
    assert desk.port({}) == 8000
    for value in ["", "99", "65536", "18012", "19099", "18013", "8000; false", "١٠٠٠٠"]:
        with pytest.raises(ValueError):
            desk.port({"PORT": value})
    for patch in [
        {"RENDER": "false"},
        {"RENDER_SERVICE_TYPE": "worker"},
        {"RENDER_EXTERNAL_HOSTNAME": "other.onrender.com"},
        {"RENDER_EXTERNAL_URL": "http://" + HOST},
        {"MUDICHACHU_WORKSPACE": "personal"},
        {"MUDICHACHU_MODE": "live"},
        {"MUDICHACHU_DB": "different"},
        {"SARVAM_API_KEY": "unused"},
        {"GRANT_CONFIRMED": "yes"},
        {"DATABASE_URL": "wrong service"},
        {"DESK_WINDOW": "not json"},
    ]:
        with pytest.raises(ValueError):
            desk.application({**ENV, **patch}, tmp_path)
    settings, _ = desk.window()
    for patch in [
        {"student": settings["staff"]},
        {"staff": "x" * 64},
        {"expires": True},
        {"role": "staff"},
        {"expires": int(time.time()) + 5500},
    ]:
        with pytest.raises(ValueError):
            desk.application(
                dict(ENV, DESK_WINDOW=json.dumps({**settings, **patch})), tmp_path
            )
    assert not list(tmp_path.iterdir())


def test_preparation_writes_hashes_only_and_never_overwrites(tmp_path, capsys):
    directory = tmp_path / "offline"
    desk.prepare(directory)
    hashes = json.loads((directory / "render-window.txt").read_text())
    for role in ["student", "staff"]:
        file = directory / (role + ".key")
        key = file.read_text().strip()
        assert file.stat().st_mode & 0o777 == 0o600 and hashes[role] == tasks.identity(
            key
        )
        assert key not in str(capsys.readouterr())
    with pytest.raises((FileExistsError, ValueError)):
        desk.prepare(directory)
    assert json.loads((directory / "render-window.txt").read_text()) == hashes
    with pytest.raises(ValueError):
        desk.prepare(desk.Path(__file__).parent / "should-not-exist")
    assert not (desk.Path(__file__).parent / "should-not-exist").exists()
