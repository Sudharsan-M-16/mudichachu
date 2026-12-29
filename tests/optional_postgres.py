"""Integration against a disposable TLS PostgreSQL cluster only."""

import os
import secrets
import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import pytest
from test_accounts import login, seed, staff
from test_allowance import allocate, debit
from test_continuity import approved
from test_tasks import post

from app import accounts, postgres, tasks
from app.allowance import Allowance
from app.main import create
from app.visitors import SessionEnded
from scripts import postgres_store


@pytest.fixture
def db(tmp_path):
    cfg = Path(os.environ["MUDICHACHU_TEST_PG"])
    assert postgres.settings(cfg)["host"] == "127.0.0.1"
    schema = "mudtest_" + secrets.token_hex(5)
    profile = tmp_path / "runtime.json"
    admin = postgres_store.initialize(cfg, profile, schema)
    runtime = postgres.Postgres(profile, schema)
    try:
        yield admin, runtime
    finally:
        runtime.close()
        admin.close()


def test_tls_roles_reopen_and_conflicts(db):
    admin, storage = db
    keys = [
        accounts.issue(admin, *a)
        for a in [
            ("learner21", "student", "north"),
            ("learner22", "student", "north"),
            ("clerk", "staff", "north"),
            ("elsewhere", "staff", "south"),
        ]
    ]
    with storage.transaction() as sql:
        assert sql.execute(
            "SELECT ssl FROM pg_stat_ssl WHERE pid=pg_backend_pid()"
        ).fetchone()[0]
    app = create(task_path=storage, accounts=True)
    a, b, office, other = [login(app, k) for k in keys]
    s = approved(a)
    post(a, "add", 2, text="Private unsubmitted task")
    assert not staff(office)
    post(a, "submit_ticket", 3, index=0, digest=s["digest"])
    assert not post(b, "list")["items"] and not staff(other)
    ticket = staff(office)[0]
    assert "Private unsubmitted" not in str(ticket)
    staff(other, "seen", ticket, 404)
    seen = staff(office, "seen", ticket)[0]
    staff(office, "seen", ticket, 409)
    staff(office, "respond", seen, decision="resolved", text="Collect at Window 5.")
    new = postgres.Postgres(storage.path, storage.schema)
    try:
        fresh = login(create(task_path=new, accounts=True), keys[0])
        assert (
            post(fresh, "list")["items"][0]["ticket"]["pending"]
            == "Collect at Window 5."
        )
    finally:
        new.close()
    student = accounts.lookup(storage, keys[0])
    with pytest.raises(SessionEnded):
        tasks.store(storage, student.owner, account=accounts.lookup(storage, keys[1]))
    with storage.transaction() as sql:
        assert sql.execute("SELECT count(*) FROM desks").fetchone()[0] == 0
    with pytest.raises(sqlite3.DatabaseError), storage.transaction(write=True) as sql:
        sql.execute("UPDATE accounts SET role='staff'")
    accounts.revoke(admin, "learner21")
    with pytest.raises(SessionEnded):
        tasks.store(storage, student.owner, account=student)


def test_caps_and_state_are_durable(db, tmp_path):
    admin, store = db
    path, keys = seed(tmp_path)
    import hashlib

    before = hashlib.sha256(path.read_bytes()).digest()
    assert postgres_store.migrate(path, admin)["accounts"] == len(keys)
    assert hashlib.sha256(path.read_bytes()).digest() == before
    assert accounts.lookup(store, keys[0]) is None
    user = accounts.lookup(store, accounts.rotate(admin, "learner21"))
    second = accounts.lookup(store, accounts.rotate(admin, "learner22"))
    allocate(admin)

    def reserve(index):
        return debit(Allowance(store, "trial"), [user, second][index % 2])

    with ThreadPoolExecutor(max_workers=6) as pool:
        assert sum(pool.map(reserve, range(14))) == 3
    assert Allowance(store, "trial").summary()["reserved"] == 9
    assert not store.limited("peer", limit=1)
    new = postgres.Postgres(store.path, store.schema)
    try:
        assert new.limited("peer", limit=1)
        assert not debit(Allowance(new, "trial"), user)
        assert not new.limited("another", limit=1)
    finally:
        new.close()
    with pytest.raises(ValueError):
        postgres_store.migrate(path, admin)
    tasks.store(store, user.owner, 0, [{"title": "Keep this"}], account=user)
    backup = tmp_path / "backup.db"
    postgres_store.backup(admin, backup)
    assert accounts.lookup(backup, keys[0]) is None
    clone = postgres_store.initialize(
        admin.path, tmp_path / "second.json", "mudtest_" + secrets.token_hex(5)
    )
    try:
        postgres_store.migrate(backup, clone)
        assert Allowance(clone, "trial").summary() == {
            "attempts": 3,
            "reserved": 9,
            "ceiling": 10,
            "closed": True,
        }
        renewed = accounts.lookup(clone, accounts.rotate(clone, "learner21"))
        assert not debit(Allowance(clone, "trial"), renewed)
        assert (
            tasks.store(clone, renewed.owner, account=renewed)[1][0]["title"]
            == "Keep this"
        )
    finally:
        clone.close()


def test_rollback_revoke_and_concurrent_writes(db):
    admin, store = db
    key = accounts.issue(admin, "learner21", "student", "north")
    person = accounts.lookup(store, key)
    with pytest.raises(RuntimeError), admin.transaction(write=True) as cx:
        cx.execute("UPDATE accounts SET expires=0")
        raise RuntimeError("abort")
    assert accounts.lookup(store, key)

    def write(i):
        try:
            tasks.store(store, person.owner, 0, [{"title": str(i)}], account=person)
            return True
        except tasks.Conflict:
            return False

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert sum(pool.map(write, range(4))) == 1
    allocate(admin, participants=["learner21"], per_person=4, ceiling=15)
    limit = Allowance(store, "trial")
    assert debit(limit, person)
    Allowance(admin, "trial").revoke("learner21")
    assert not debit(limit, person)
    assert limit.summary()["attempts"] == 1
    allocate2 = Allowance(admin, "rotation")
    allocate2.provision(
        unit="north",
        kind="search",
        participants=["learner21"],
        expires=int(time.time()) + 90,
        per_person=2,
        units_per_attempt=2,
        ceiling=5,
    )
    accounts.rotate(admin, "learner21")
    assert not debit(Allowance(store, "rotation"), person)


def test_atomic_guest_reply_can_retire_the_only_authorizing_link(db):
    from fastapi.testclient import TestClient
    from test_reply_links import answer, grant, visit

    from app.main import ORIGIN

    admin, store = db
    key = accounts.issue(admin, "learner21", "student", "north")
    app = create(task_path=store, accounts=True)
    a = login(app, key)
    client = TestClient(app, base_url=ORIGIN, headers={"origin": ORIGIN})
    link = grant(a, approved(a))
    permit = visit(client, link)["permit"]
    assert answer(client, link, permit)["received"]
    answer(client, link, permit, 410)
    visit(client, link, 410)
    assert post(a, "list")["items"][0]["external"]["text"] == "Bring your ID."
    with store.transaction() as sql:
        assert sql.execute("SELECT count(*) FROM desks").fetchone()[0] == 0


def test_backend_restart_signs_out_and_preserves_inbox(db):
    import socket
    import subprocess
    import sys
    from contextlib import contextmanager

    import httpx

    admin, store = db
    student = accounts.issue(admin, "changeme", "student", "north")
    clerk = accounts.issue(admin, "registrar", "staff", "north")
    origin = "http://127.0.0.1:8001"

    @contextmanager
    def boot():
        env = {
            k: v
            for k, v in os.environ.items()
            if not k.startswith(("SARVAM_", "MUDICHACHU_", "NEON_", "GRANT_", "DESK_"))
        }
        env.update(
            MUDICHACHU_MODE="offline",
            MUDICHACHU_WORKSPACE="accounts",
            MUDICHACHU_ORIGIN=origin,
            MUDICHACHU_PG_FILE=str(store.path),
            MUDICHACHU_PG_SCHEMA=store.schema,
        )
        with socket.socket() as sock:
            sock.bind(("127.0.0.1", 0))
            port = sock.getsockname()[1]
            process = subprocess.Popen(
                [
                    sys.executable,
                    "-m",
                    "uvicorn",
                    "app.main:app",
                    "--no-access-log",
                    "--no-proxy-headers",
                    "--fd",
                    str(sock.fileno()),
                ],
                env=env,
                pass_fds=(sock.fileno(),),
            )
            try:
                with httpx.Client(
                    base_url=f"http://127.0.0.1:{port}",
                    trust_env=False,
                    headers={"host": "127.0.0.1:8001", "origin": origin},
                    timeout=3,
                ) as c:
                    for _ in range(80):
                        try:
                            r = c.get("/health")
                        except httpx.ConnectError:
                            time.sleep(0.05)
                            continue
                        assert r.json()["mode"] == "offline"
                        break
                    else:
                        pytest.fail("offline server did not start")
                    yield c
            finally:
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait(timeout=3)

    def signin(c, key):
        c.headers["x-nonce"] = c.get("/api/state").json()["nonce"]
        assert c.post("/api/account/login", json={"key": key}).status_code == 200
        c.headers["x-nonce"] = c.get("/api/state").json()["nonce"]

    with boot() as c:
        signin(c, student)
        approved_copy = approved(c)
        post(c, "submit_ticket", 2, index=0, digest=approved_copy["digest"])
        old_session = c.cookies
        old_nonce = c.headers["x-nonce"]
    with boot() as c:
        c.cookies.update(old_session)
        c.headers["x-nonce"] = old_nonce
        post(c, "list", 0, 403)
        c.cookies.clear()
        signin(c, clerk)
        ticket = staff(c)[0]
        assert ticket["body"] == approved_copy["body"]
        seen = staff(c, "seen", ticket)[0]
        staff(c, "respond", seen, decision="resolved", text="Collect at Window 5.")
    with boot() as c:
        signin(c, student)
        assert (
            post(c, "list")["items"][0]["ticket"]["pending"] == "Collect at Window 5."
        )
