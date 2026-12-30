"""Integration against a disposable TLS PostgreSQL cluster only."""

import base64
import hashlib
import json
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


def test_provider_bootstrap_generates_key_privately_and_refuses_nested_logs(db):
    import psycopg

    admin, _ = db
    # Test the hosted login creation path with a disposable local role.
    with psycopg.connect(**postgres.settings(admin.path)) as connection:
        name = "mudtest_" + secrets.token_hex(5) + "_app"
        with connection.transaction(force_rollback=True):
            connection.execute("SET LOCAL log_statement = 'all'")
            with pytest.raises(ValueError):
                postgres_store.private_login(connection, name)
        with connection.transaction(force_rollback=True):
            key = postgres_store.private_login(connection, name)
            assert len(key) > 32
            assert connection.execute(
                "SELECT rolcanlogin,rolinherit,rolsuper FROM pg_roles WHERE rolname=%s",
                (name,),
            ).fetchone() == (True, False, False)
            definition = connection.execute(
                "SELECT pg_get_functiondef('pg_temp.create_desk_role(name)'::regprocedure)"
            ).fetchone()[0]
            if key in definition:
                pytest.fail("Secret appeared in executable text")
        assert (
            connection.execute(
                "SELECT 1 FROM pg_roles WHERE rolname=%s", (name,)
            ).fetchone()
            is None
        )


def test_supervised_window_keeps_credentials_and_credit_controls_local(
    db, tmp_path, monkeypatch
):
    from test_render_desk import ENV, HOST, client

    from scripts import hosted_access, render_desk, render_neon

    admin, _ = db
    folder = tmp_path / "private"
    revision = "f" * 40
    project = "example-test-12345"
    monkeypatch.setattr(hosted_access, "verified_project", lambda *args: project)
    hosted_access.prepare(admin, folder, HOST, revision, project)
    mount = folder / "desk-access.json"
    grant = json.loads(postgres.private_read(mount))
    assert grant["profile"]["user"].startswith("mudhost_")
    # Test only. Emulate Neon's project marker in the disposable database.
    from psycopg import sql

    with admin.transaction(write=True) as cx:
        cx.conn.execute(
            sql.SQL("ALTER ROLE {} SET neon.project_id TO {}").format(
                sql.Identifier(grant["profile"]["user"]), sql.Literal(project)
            )
        )
    with pytest.raises(ValueError):
        hosted_access.prepare(admin, tmp_path / "duplicate", HOST, revision, project)
    keys = [
        postgres.private_read(folder / (r + ".key")).strip()
        for r in ("student", "staff")
    ]
    assert all(key not in mount.read_text() for key in keys)
    # Only the test harness substitutes a local CA, schema and endpoint.
    monkeypatch.setattr(render_neon, "read", lambda *args: grant)
    real = render_neon.WindowStore
    stores = []

    def local_store(path, grant):
        store = real(path, grant, admin.schema)
        stores.append(store)
        return store

    monkeypatch.setattr(render_neon, "WindowStore", local_store)

    def boot(n):
        path = tmp_path / str(n)
        path.mkdir(mode=0o700)
        return render_desk.application(ENV | {"RENDER_GIT_COMMIT": revision}, path)

    app = boot(1)
    learner, clerk = [client(app, key) for key in keys]
    assert learner.get("/health").headers["x-desk-storage"] == "postgres"
    assert learner.get("/api/state").json()["persistent_desk"]
    assert learner.get("/ready").status_code == 200
    assert clerk.get("/api/state?test=true").status_code == 400
    assert clerk.get("/reply.html").status_code == 403
    post(clerk, "list", status=403)
    staff(learner, code=403)
    for statement in [
        "SELECT * FROM pilot_pools",
        "UPDATE pilot_members SET attempts=0",
        "DELETE FROM accounts",
        "CREATE TABLE forbidden (id text)",
    ]:
        with (
            pytest.raises(sqlite3.DatabaseError),
            stores[0].transaction(write=True) as cx,
        ):
            cx.execute(statement)
    snapshot = approved(learner)
    post(learner, "add", 2, text="Private scholarship")
    assert not staff(clerk)
    post(learner, "submit_ticket", 3, index=0, digest=snapshot["digest"])
    (t,) = staff(clerk)
    assert "Private scholarship" not in str(t)
    (seen,) = staff(clerk, "seen", t)
    staff(clerk, "seen", t, code=409)
    staff(clerk, "respond", seen, decision="resolved", text="Bring your ID.")
    assert not stores[0].limited("durable-test", limit=1)
    stores[0].close()
    fresh = boot(2)
    prior = client(fresh)
    prior.cookies.update(learner.cookies)
    assert prior.get("/api/state").json()["account"] is None
    resumed = client(fresh, keys[0])
    item = post(resumed, "list")["items"][0]
    assert (
        item["ticket"]["pending"] == "Bring your ID."
        and item["stage"] not in tasks.CLOSED
    )
    assert stores[1].limited("durable-test", limit=1)
    second_staff = client(fresh, keys[1])
    bucket = hashlib.sha256(b"render-desk").hexdigest()
    with admin.transaction(write=True) as cx:
        assert cx.execute(
            "UPDATE request_rates SET attempts=90 WHERE bucket=?", (bucket,)
        ).rowcount == 1
    assert second_staff.get("/api/state").status_code == 429
    assert second_staff.post("/api/account/logout", json={}).status_code == 200
    assert second_staff.get("/api/state").status_code == 429
    # The ordinary user and office operations must still be charged as before.
    with admin.transaction() as cx:
        assert cx.execute(
            "SELECT attempts FROM request_rates WHERE bucket=?", (bucket,)
        ).fetchone() == (90,)
    with pytest.raises(ValueError):
        hosted_access.close(admin, folder, "different-project")
    assert accounts.lookup(stores[1], keys[0]) is not None
    hosted_access.close(admin, folder, project)
    assert not mount.exists() and not (folder / "student.key").exists()
    assert resumed.get("/api/state").status_code in (401, 503)
    stores[1].close()
    with admin.transaction() as cx:
        assert cx.execute("SELECT count(*) FROM accounts").fetchone() == (0,)
        assert cx.execute("SELECT count(*) FROM desks").fetchone() == (0,)
        assert not cx.execute(
            "SELECT 1 FROM pg_roles WHERE rolname=?", (grant["profile"]["user"],)
        ).fetchone()


def test_runtime_refuses_profile_substitution_and_invalid_tls(db, tmp_path):
    import psycopg

    admin, store = db
    profile = json.loads(store.path.read_text())
    # This fixture is a disposable, local cluster with a private CA.
    wrong_ca = tmp_path / "invalid.crt"
    wrong_ca.write_text("Not a certificate.")
    store.path.write_text(json.dumps(dict(profile, sslrootcert=str(wrong_ca))))
    with pytest.raises(psycopg.OperationalError):
        psycopg.connect(**postgres.settings(store.path))
    store.path.write_bytes(admin.path.read_bytes())
    with pytest.raises(sqlite3.DatabaseError), store.transaction():
        pytest.fail("Runtime cannot use operator credentials after profile replacement")


def test_pool_resets_identity_and_never_caches_active_logins(db):
    admin, store = db
    key = accounts.issue(admin, "learner21", "student", "north")
    person = accounts.lookup(store, key)
    assert accounts.active(store, person)
    with store.transaction(write=True, actor=person, link="demo") as cx:
        cx.execute("SELECT set_config('mud.reply_owner','test',true)")
        backend = cx.execute("SELECT pg_backend_pid()").fetchone()
    with store.transaction() as cx:
        assert cx.execute("SELECT pg_backend_pid()").fetchone() == backend
        for identity in ("actor", "link", "reply_owner"):
            assert not cx.execute(
                "SELECT current_setting(?,true)", ("mud." + identity,)
            ).fetchone()[0]
    accounts.revoke(admin, "learner21")
    assert not accounts.active(store, person)
    assert not accounts.ready(store)
    assert not accounts.lookup(store, key)


def test_runtime_cannot_reset_spending_or_serialize_inexact_values(db):
    admin, store = db
    person = accounts.lookup(
        store, accounts.issue(admin, "learner21", "student", "north")
    )
    allocate(admin, participants=["learner21"])
    limit = Allowance(store, "trial")
    assert debit(limit, person)
    with (
        pytest.raises(sqlite3.DatabaseError),
        store.transaction(write=True, actor=person) as cx,
    ):
        cx.execute("UPDATE pilot_members SET attempts=0")
    assert json.loads(json.dumps(limit.summary()))["reserved"] == 3
    with admin.transaction(write=True) as cx:
        cx.execute("UPDATE pilot_pools SET expires=0")
    assert not debit(limit, person)
    assert limit.summary()["attempts"] == 1


def test_expired_private_records_are_removed_on_demand(db):
    admin, store = db
    person = accounts.lookup(
        store, accounts.issue(admin, "learner21", "student", "north")
    )
    tasks.store(store, person.owner, 0, [{"title": "Expired test"}], account=person)
    with admin.transaction(write=True) as cx:
        cx.execute("UPDATE desks SET expires=0")
        cx.execute("INSERT INTO reply_openings VALUES ('test','permit',0)")
        cx.execute(
            "INSERT INTO reply_audio VALUES ('test',?,0,?)",
            (person.owner, b"synthetic"),
        )
    with store.transaction(actor=person) as cx:
        assert cx.execute("SELECT count(*) FROM reply_audio").fetchone() == (0,)
    assert not store.limited("peer")
    with admin.transaction() as cx:
        for resource in ("desks", "reply_audio", "reply_openings"):
            assert cx.execute(f"SELECT count(*) FROM {resource}").fetchone() == (0,)


def test_clip_delivery_cannot_read_another_desk_or_bypass_global_cap(
    db, monkeypatch, tmp_path
):
    from fastapi.testclient import TestClient
    from test_provider import audio
    from test_reply_links import answer, grant, visit

    from app.main import ORIGIN

    admin, store = db
    app = create(task_path=store, accounts=True)
    key1, key2 = (
        accounts.issue(admin, name, "student", "north")
        for name in ("learner21", "learner22")
    )
    first, second = login(app, key1), login(app, key2)
    client = TestClient(app, base_url=ORIGIN, headers={"origin": ORIGIN})
    clips = {"voice": base64.b64encode(audio()).decode(), "consent": True}
    link = grant(first, approved(first), voice=True)
    assert answer(client, link, visit(client, link)["permit"], **clips)["received"]
    request = {"index": 0, "version": 4}
    assert first.post("/api/reply/audio", json=request).content == audio()
    assert second.post("/api/reply/audio", json=request).status_code == 404
    dest = tmp_path / "no-recordings.sqlite3"
    postgres_store.backup(admin, dest)
    assert audio() not in dest.read_bytes() and b"clip_id" not in dest.read_bytes()
    monkeypatch.setattr("app.reply_links.MAX_CLIPS", 1)
    link = grant(second, approved(second), voice=True)
    permit = visit(client, link)["permit"]
    answer(client, link, permit, 409, **clips)
    with store.transaction() as cx:
        cx.execute(
            "SELECT set_config('mud.reply_owner',?,true)",
            (accounts.lookup(store, key2).owner,),
        )
        assert cx.execute("SELECT count(*) FROM reply_audio").fetchone() == (0,)
    assert answer(client, link, permit)["received"]


def test_tls_roles_reopen_and_conflicts(db):
    admin, storage = db
    postgres_store.check_runtime(storage)
    with pytest.raises(ValueError):
        postgres_store.check_runtime(admin)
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
        assert sql.conn.pgconn.ssl_in_use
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
    assert backup.stat().st_mode & 0o077 == 0
    with pytest.raises(ValueError):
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
