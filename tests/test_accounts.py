"""Two separately authenticated browsers, a second office and a private student desk."""

import sqlite3
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from fastapi.testclient import TestClient
from test_continuity import approved, editor
from test_tasks import post

from app.main import ORIGIN, create


def seed(tmp_path):
    from app.accounts import issue

    path = tmp_path / "campus.db"
    codes = [
        issue(path, handle, role, unit)
        for handle, role, unit in (
            ("learner21", "student", "north"),
            ("learner22", "student", "north"),
            ("registrar", "staff", "north"),
            ("local_staff", "staff", "south"),
            ("registrar2", "staff", "north"),
        )
    ]
    return path, codes


def login(app, code=None, origin=ORIGIN):
    c = TestClient(app, base_url=origin, headers={"origin": origin})
    nonce = editor(c)["nonce"]
    c.headers["x-nonce"] = nonce
    if code:
        r = c.post("/api/account/login", json={"key": code})
        assert r.status_code == 200, r.text
        state = editor(c)
        assert state["nonce"] != nonce and state["account"]["role"] in (
            "student",
            "staff",
        )
        c.headers["x-nonce"] = state["nonce"]
    return c


def staff(c, op="list", ticket=None, code=200, **kw):
    data = {"op": op, **kw}
    if ticket:
        data.update(id=ticket["id"], version=ticket["version"])
    r = c.post("/api/office", json=data)
    assert r.status_code == code, r.text
    return r.json().get("tickets", [])


def test_authenticated_routing_and_closure(tmp_path):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    a, b, office, outsider = [login(app, k) for k in codes[:4]]
    assert "desk_owner" not in a.cookies
    s = approved(a)
    post(a, "add", 2, text="Private unsubmitted task")
    post(a, "submit_ticket", 3, 422, index=0, digest="wrong")
    assert not staff(office)
    x = post(a, "submit_ticket", 3, index=0, digest=s["digest"])
    assert x["items"][0]["ticket"]["unit"] == "north"
    post(a, "submit_ticket", 3, 409, index=0, digest=s["digest"])
    post(a, "seen", 4, 403, index=0)
    post(a, "respond", 4, 403, index=0, decision="resolved", text="yes")
    post(a, "complete", 4, 422, index=0)
    assert len(post(a, "list")["items"]) == 2
    assert not post(b, "list")["items"]
    assert "desk_owner" not in a.cookies
    post(office, "list", status=403)
    staff(a, code=403)
    t = staff(office)[0]
    assert (
        t["version"] == 1
        and t["status"] == "received"
        and t["deadline"] == "2027-01-15"
    )
    assert t["body"] == s["body"] and "Private unsubmitted" not in str(t)
    assert "digest" not in t and "facts" not in t and not staff(outsider)
    staff(outsider, "seen", t, 404)
    staff(office, "respond", t, 422, decision="resolved", text="yes")
    seen = staff(office, "seen", t)[0]
    staff(office, "seen", t, 409)
    post(a, "cancel", 4, 409, index=0)
    note = "Provide the course list.\nBring an ID."
    asked = staff(office, "respond", seen, decision="needs information", text=note)[0]
    assert asked["version"] == 3 and asked["status"] == "needs information"
    staff(office, "respond", asked, 422, decision="resolved", text="Done")
    restored = create(task_path=path, accounts=True)
    a = login(restored, codes[0])
    reply = post(a, "list")["items"][0]
    assert reply["ticket"]["pending"] == note
    post(a, "suggest", 6, index=0, text=note)
    post(a, "accept", 6)
    post(a, "check", 7, index=0, part=0)
    post(a, "share_response", 8, 422, index=0, digest="made-up")
    post(a, "prepare", 8, index=0, revision=0)
    response = editor(a)
    editor(a, "approve", digest=response["digest"], review=True)
    post(a, "save", 8, digest=response["digest"])
    post(a, "share_response", 9, index=0, digest=response["digest"])
    post(a, "share_response", 10, 422, index=0, digest=response["digest"])
    pending = staff(office)[0]
    assert (
        pending["events"][-1]["text"] == response["body"]
        and pending["body"] == s["body"]
    )
    assert pending["status"] == "received"
    seen = staff(office, "seen", pending)[0]
    closed = staff(
        office, "respond", seen, decision="resolved", text="Your letter is ready."
    )[0]
    assert closed["status"] == "resolved"
    post(a, "complete", 12, 422, index=0)
    post(a, "suggest", 12, index=0, text="Your letter is ready.")
    item = post(a, "accept", 12)["items"][0]
    assert item["outstanding"] == ["Bring an ID."] and item["stage"] != "Completed"
    post(a, "check", 13, index=0, part=0)
    post(a, "complete", 14, 422, index=0)
    post(a, "resolve", 14, index=0, part=0)
    item = post(a, "complete", 15, index=0)["items"][0]
    assert item["stage"] == "Completed"
    post(a, "reopen", 16, index=0)
    post(a, "reopen_ticket", 17, index=0)
    assert staff(office)[0]["status"] == "received"
    post(a, "erase", 18)
    assert not staff(office) and not post(a, "list")["items"]
    post(a, "add", 0, 409, text="stale")


def test_login_rotation_expiry_revoke_and_session_isolation(tmp_path):
    from app.accounts import revoke

    path, codes = seed(tmp_path)
    now = [0]
    app = create(task_path=path, accounts=True, clock=lambda: now[0])
    c = login(app)
    prior = c.cookies["mudichachu"]
    assert c.post("/api/tasks", json={"op": "list", "version": 0}).status_code == 401
    assert (
        c.post(
            "/api/account/login", json={"key": codes[0], "role": "staff"}
        ).status_code
        == 422
    )
    assert (
        c.post(
            "/api/account/login", json={"key": codes[0]}, headers={"x-nonce": "bad"}
        ).status_code
        == 403
    )
    assert c.post("/api/account/login", json={"key": codes[0]}).status_code == 200
    assert c.cookies["mudichachu"] != prior
    c.headers["x-nonce"] = editor(c)["nonce"]
    approved(c)
    for key in codes:
        assert key.encode() not in Path(path).read_bytes() and key not in str(editor(c))
    original = c.cookies["mudichachu"]
    assert c.post("/api/account/logout", json={}).status_code == 200
    assert not editor(c)["sources"] and not editor(c)["account"]
    replay = TestClient(app, base_url=ORIGIN)
    replay.cookies.set("mudichachu", original)
    assert not editor(replay)["account"]
    c = login(app, codes[0])
    assert post(c, "list")["items"]
    revoke(path, "learner21")
    assert c.post("/api/tasks", json={"op": "list", "version": 0}).status_code == 401
    assert not editor(c)["account"]
    second = login(app, codes[1])
    now[0] += 1801
    assert not editor(second)["account"]


def test_concurrent_review_and_cancellation_are_safe(tmp_path):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    a = login(app, codes[0])
    t = approved(a)
    post(a, "submit_ticket", 2, index=0, digest=t["digest"])
    users = [login(app, codes[i]) for i in (2, 4)]
    q = staff(users[0])[0]
    with ThreadPoolExecutor(2) as pool:
        codes_seen = list(
            pool.map(
                lambda c: (
                    c.post(
                        "/api/office", json={"op": "seen", "id": q["id"], "version": 1}
                    ).status_code
                ),
                users,
            )
        )
    assert sorted(codes_seen) == [200, 409]
    post(a, "cancel", 4, index=0)
    assert not staff(users[0])
    staff(users[1], "respond", {**q, "version": 2}, 404, decision="resolved", text="ok")
    assert post(a, "reopen", 5, index=0)["items"][0]["ticket"]["body"] == t["body"]


def test_full_rate_bucket_allows_only_verified_signout(tmp_path, monkeypatch):
    from app import accounts

    path, codes = seed(tmp_path)
    now = [1000]
    app = create(task_path=path, accounts=True, clock=lambda: now[0])
    c = login(app, codes[0])
    stale = c.cookies["mudichachu"]
    for _ in range(90):
        r = c.get("/api/state")
        if r.status_code == 429:
            break
        assert r.status_code == 200
    assert r.status_code == 429
    endpoint = "/api/account/logout"
    assert c.post(endpoint, json={}, headers={"x-nonce": "wrong"}).status_code in (403, 429)
    assert c.post(endpoint, json={}, headers={"origin": "https://other.test"}).status_code == 403
    assert c.post("/api/tasks", json={"op": "list", "version": 0}).status_code == 429
    # Ending this in-memory session needs no database access or new quota.
    with monkeypatch.context() as patch:
        def unavailable(*args):
            raise sqlite3.DatabaseError("storage asleep")

        patch.setattr(accounts, "active", unavailable)
        assert c.post(endpoint, json={}).status_code == 200
    assert c.cookies["mudichachu"] != stale
    assert c.get("/api/state").status_code == 429
    assert c.post(endpoint, json={}).status_code == 429
    now[0] += 61
    replay = TestClient(app, base_url=ORIGIN)
    replay.cookies.set("mudichachu", stale)
    assert editor(replay)["account"] is None
    assert editor(c)["account"] is None


def test_credential_expiry_limits_and_role_restrictions(tmp_path):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    c = login(app, codes[2])
    assert (
        c.post("/api/interpret", json={"revision": 0, "text": "Try"}).status_code == 403
    )
    with sqlite3.connect(path) as db:
        db.execute("UPDATE accounts SET expires=0 WHERE handle='registrar'")
    assert c.post("/api/office", json={"op": "list"}).status_code == 401
    for _ in range(5):
        x = login(app)
        assert x.post("/api/account/login", json={"key": "X" * 43}).status_code in (
            401,
            429,
        )
    x = login(app)
    assert x.post("/api/account/login", json={"key": "X" * 43}).status_code == 429


def test_secure_cookie_and_unauthorized_host(tmp_path, monkeypatch):
    path, codes = seed(tmp_path)
    monkeypatch.setenv("MUDICHACHU_ORIGIN", "https://pilot.example.org")
    with pytest.raises(ValueError):
        create(type("Live", (), {"live": True})(), accounts=True, task_path=path)
    app = create(task_path=path, accounts=True)
    c = login(app, codes[1], "https://pilot.example.org")
    assert "__Host-mudichachu" in c.cookies
    post(c, "add", text="Test profile")
    assert (
        c.post(
            "/api/tasks", headers={"origin": "https://bad.example.org"}, json={}
        ).status_code
        == 403
    )
    assert "desk_owner" not in c.cookies


def test_reopened_ticket_invalidates_prior_staff_decision(tmp_path):
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student, officer = login(app, codes[0]), login(app, codes[2])
    original = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=original["digest"])
    pending = staff(officer, "seen", staff(officer)[0])[0]
    post(student, "cancel", 4, index=0)
    post(student, "reopen", 5, index=0)
    staff(officer, "respond", pending, 409, decision="rejected", text="Stale ruling")


def test_rotate_allows_immediate_new_login_without_old_desk_leak(tmp_path):
    from app.accounts import rotate

    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student = login(app, codes[0])
    post(student, "add", text="Personal claim")
    key = rotate(path, "learner21")
    fresh = editor(student)
    assert fresh["account"] is None
    r = student.post(
        "/api/account/login", json={"key": key}, headers={"x-nonce": fresh["nonce"]}
    )
    assert r.status_code == 200
    student.headers["x-nonce"] = editor(student)["nonce"]
    assert post(student, "list")["items"][0]["text"] == "Personal claim"


def test_backup_does_not_overwrite_existing_data(tmp_path):
    from scripts.backup_tasks import backup_sqlite

    path, _ = seed(tmp_path)
    other = tmp_path / "copy"
    other.write_text("Keep")
    with pytest.raises(FileExistsError):
        backup_sqlite(path, other)
    assert other.read_text() == "Keep"
    other.unlink()
    backup_sqlite(path, other)
    with pytest.raises(FileExistsError):
        backup_sqlite(path, other)


def test_revoke_while_receiving_a_command_prevents_commit(tmp_path, monkeypatch):
    """Authorization must still hold when a pending upload finishes."""
    from starlette.requests import Request

    from app.accounts import revoke, rotate

    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student = login(app, codes[0])
    original = Request.body

    async def interrupted(request):
        body = await original(request)
        if request.url.path == "/api/tasks":
            revoke(path, "learner21")
        return body

    with monkeypatch.context() as mp:
        mp.setattr(Request, "body", interrupted)
        result = student.post(
            "/api/tasks", json={"op": "add", "version": 0, "text": "Unapproved save"}
        )
    replacement = login(app, rotate(path, "learner21"))
    assert post(replacement, "list")["items"] == []
    assert result.status_code == 401


def test_expired_while_planning_never_returns_the_plan(tmp_path):
    from app.accounts import rotate

    path, codes = seed(tmp_path)

    class DuringPlanning:
        live = True

        async def chat(self, task, data):
            rotate(path, "learner21")
            return {"quotes": ["Ask for transcript", "Check travel bill"]}

    c = login(create(DuringPlanning(), task_path=path, accounts=True), codes[0])
    r = c.post(
        "/api/tasks",
        json={
            "op": "plan",
            "version": 0,
            "ai": True,
            "text": "Ask for transcript and Check travel bill",
        },
    )
    assert r.status_code == 401 and "travel bill" not in r.text
    assert not editor(c)["account"]


def test_backup_cannot_reactivate_a_revoked_login_and_keeps_ticket(tmp_path):
    from app.accounts import lookup, ready, revoke, rotate
    from scripts.backup_tasks import backup_sqlite

    path, codes = seed(tmp_path)
    original = create(task_path=path, accounts=True)
    student = login(original, codes[0])
    s = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=s["digest"])
    target = tmp_path / "recovery.db"
    result = backup_sqlite(path, target)
    assert lookup(path, codes[0]) and lookup(path, codes[2])
    revoke(path, "learner21")
    assert not any(lookup(target, code) for code in codes)
    assert not ready(target)
    assert result["disabled_logins"] == len(codes)
    assert result["desk_rows"] == 1 and (target.stat().st_mode & 0o777) == 0o600

    recovered = create(task_path=target, accounts=True)
    assert login(recovered).get("/ready").status_code == 503
    key = rotate(target, "learner21")
    current = login(recovered, key)
    assert current.get("/ready").status_code == 200
    assert post(current, "list")["items"][0]["digest"] == s["digest"]
    recovered_staff = login(recovered, rotate(target, "registrar"))
    ticket = staff(recovered_staff)[0]
    assert ticket["status"] == "received" and ticket["body"] == s["body"]
    assert lookup(target, codes[0]) is None
    assert lookup(path, key) is None


def test_staff_reply_blocks_credentials_and_hidden_reordering_without_consuming_revision(tmp_path):
    path, keys = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student, officer = [login(app, keys[i]) for i in (0, 2)]
    s = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=s["digest"])
    seen = staff(officer, "seen", staff(officer)[0])[0]
    for text in ("Send your OTP.", "Enter your UPI PIN.", "Verify\u202e 221", "पासवर्ड भेजें", "கடவுச்சொல் தேவை"):
        staff(officer, "respond", seen, 422, text=text, decision="needs information")
        assert staff(officer)[0] == seen
    reply = "Please bring your ID."
    sent = staff(officer, "respond", seen, decision="needs information", text=reply)[0]
    assert sent["version"] == seen["version"] + 1
    assert sent["events"][-1]["text"] == reply
