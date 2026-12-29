"""Offline account limits in addition to the existing operator ledgers."""

import asyncio
import json
import sqlite3
import time
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from test_accounts import login, seed
from test_source_search import PARAMS, SOURCE, fixture, permit
from test_tasks import post

from app import accounts, provider
from app.allowance import Allowance
from app.main import create
from app.visitors import authority
from scripts.backup_tasks import backup_sqlite


def allocate(path, **changes):
    policy = {
        "kind": "search",
        "unit": "north",
        "participants": ["learner21", "learner22"],
        "expires": int(time.time()) + 300,
        "per_person": 2,
        "units_per_attempt": 3,
        "ceiling": 10,
    }
    limit = Allowance(path, "trial")
    limit.provision(**(policy | changes))
    return limit


def debit(limit, user, kind="search"):
    with authority(lambda: user):
        try:
            limit.reserve(kind)
        except provider.Unavailable:
            return False
        return True


def test_reservations_across_connections_and_restart(tmp_path):
    path, codes = seed(tmp_path)
    first, second, staff, outside = (accounts.lookup(path, k) for k in codes[:4])
    limit = allocate(path)
    assert not limit.enabled("search")
    assert not debit(limit, None)
    assert not debit(limit, staff)
    assert not debit(limit, outside)
    assert not debit(limit, first, "dictate")
    assert limit.summary() == {
        "reserved": 0,
        "ceiling": 10,
        "attempts": 0,
        "closed": False,
    }
    with ThreadPoolExecutor(max_workers=6) as pool:
        assert (
            sum(pool.map(lambda _: debit(Allowance(path, "trial"), first), range(9)))
            == 2
        )
    assert not debit(limit, first)
    assert debit(Allowance(path, "trial"), second)
    assert not debit(limit, second)
    assert limit.summary() == {
        "reserved": 9,
        "ceiling": 10,
        "attempts": 3,
        "closed": False,
    }
    with pytest.raises(sqlite3.IntegrityError):
        allocate(path)
    assert not debit(Allowance(path, "trial"), second)


def test_closure_revocation_and_recovery(tmp_path, monkeypatch):
    path, codes = seed(tmp_path)
    person = accounts.lookup(path, codes[0])
    second = accounts.lookup(path, codes[1])
    end = int(time.time()) + 280
    limit = allocate(path, expires=end)
    assert debit(limit, person)
    backup = tmp_path / "restore.db"
    backup_sqlite(path, backup)
    recovered = Allowance(backup, "trial")
    new_user = accounts.lookup(backup, accounts.rotate(backup, "learner21"))
    assert recovered.summary()["closed"]
    assert not debit(recovered, new_user)
    assert not debit(recovered, person)
    assert not limit.summary()["closed"]
    fresh = accounts.lookup(path, accounts.rotate(path, "learner21"))
    assert not debit(limit, person) and not debit(limit, fresh)
    accounts.revoke(path, "learner21")
    assert not debit(limit, fresh)
    with monkeypatch.context() as ctx:
        ctx.setattr(time, "time", lambda: end)
        assert not debit(limit, second)
    limit.close()
    assert not debit(Allowance(path, "trial"), second)
    assert limit.summary() == {
        "reserved": 3,
        "ceiling": 10,
        "attempts": 1,
        "closed": True,
    }


def test_bad_setup_and_unavailable_storage_cannot_grant(tmp_path):
    path, codes = seed(tmp_path)
    person = accounts.lookup(path, codes[0])
    for changes in [
        {"kind": "unknown"},
        {"kind": "dictate"},
        {"participants": ["local_staff"]},
        {"participants": ["learner21", "learner21"]},
        {"participants": ["learner21", "missing"]},
        {"participants": []},
        {"unit": "south"},
        {"ceiling": False},
        {"expires": 0},
        {"per_person": 1.2},
        {"units_per_attempt": 0},
        {"units_per_attempt": 11},
    ]:
        with pytest.raises(ValueError):
            allocate(path, **changes)
        assert not debit(Allowance(path, "trial"), person)
    limit = allocate(path, participants=["registrar"], kind="dictate")
    assert not debit(limit, person, "dictate")
    assert debit(limit, accounts.lookup(path, codes[2]), "dictate")
    assert not debit(limit, accounts.lookup(path, codes[4]), "dictate")
    path.rename(tmp_path / "moved")
    assert not debit(limit, person)
    assert not path.exists()


def test_withdraw_participant_after_preview_without_stopping_other_people(
    tmp_path, monkeypatch
):
    path, codes = seed(tmp_path)
    ledger = permit(tmp_path, monkeypatch)
    side = provider.start_search(ledger)
    limit = allocate(path)
    attempts = []

    def recorded(request):
        attempts.append(request.url.path)
        return httpx.Response(200, json=fixture())

    service = provider.Sarvam(
        "fixture", ledger, httpx.MockTransport(recorded), budget=limit
    )
    desk = create(service, task_path=path, accounts=True)
    student, neighbor = (login(desk, code) for code in codes[:2])
    post(student, "add", text="Private sample")
    post(student, "suggest", 1, index=0, text=SOURCE)
    post(student, "accept", 1)
    pending = post(student, "find_preview", 2, **PARAMS)
    with pytest.raises(ValueError):
        limit.revoke("local_staff")
    limit.revoke("learner21")
    post(
        student,
        "find_source",
        2,
        status=422,
        preview=pending["preview"],
        ai=True,
        **PARAMS,
    )
    assert not student.get("/api/state").json().get("search_available")
    assert neighbor.get("/api/state").json()["search_available"]
    assert post(student, "list")["items"][0]["text"] == "Private sample"
    assert not attempts and json.loads(side.read_text())["search"] == 0
    assert not debit(limit, accounts.lookup(path, codes[0]))
    assert limit.summary()["attempts"] == 0


def test_members_share_one_cost_cap_under_concurrency(tmp_path):
    path, codes = seed(tmp_path)
    users = [accounts.lookup(path, key) for key in codes[:2]]
    limit = allocate(path, per_person=9, units_per_attempt=4, ceiling=11)
    with ThreadPoolExecutor(max_workers=6) as pool:
        results = list(
            pool.map(lambda person: debit(Allowance(path, "trial"), person), users * 6)
        )
    assert sum(results) == 2
    assert limit.summary()["reserved"] == 8


def test_account_search_allowance_cannot_read_document_jobs(tmp_path, monkeypatch):
    from test_metering import setup_meter

    path, codes = seed(tmp_path)
    user = accounts.lookup(path, codes[0])
    limit = allocate(path)
    calls = setup_meter(tmp_path, monkeypatch)
    meter = provider.start_extensions(calls)
    provider.reserve(calls, "page", "doc_ai_submit")
    before = meter.read_bytes()
    service = provider.Sarvam(
        "fixture", calls, httpx.MockTransport(lambda _: pytest.fail("dispatch")), budget=limit
    )
    with authority(lambda: user):
        for route, operation in (("status", "doc_ai_poll"), ("results", "doc_ai_results")):
            with pytest.raises(provider.Unavailable):
                asyncio.run(service.get(f"/doc-ai/v1/job/abc/{route}", operation=operation))
    assert limit.summary()["attempts"] == 0
    assert meter.read_bytes() == before


def test_real_task_gate_precedes_transport_and_persists_on_error(tmp_path, monkeypatch):
    path, codes = seed(tmp_path)
    ledger = permit(tmp_path, monkeypatch)
    side = provider.start_search(ledger)
    limit = allocate(path, participants=["learner21"], per_person=1)
    attempts = []

    def handle(request):
        attempts.append(limit.summary()["reserved"])
        assert json.loads(side.read_text())["search"] == 1
        return httpx.Response(503, json=fixture())

    def make():
        client = provider.Sarvam(
            "fixture",
            ledger,
            httpx.MockTransport(handle),
            budget=Allowance(path, "trial"),
        )
        return create(client, task_path=path, accounts=True)

    application = make()
    student, other, staff = (login(application, k) for k in codes[:3])
    assert not other.get("/api/state").json().get("search_available")
    assert not staff.get("/api/state").json().get("search_available")
    assert student.get("/api/state").json()["search_available"]
    post(student, "add", text="Private title")
    post(student, "suggest", 1, index=0, text=SOURCE)
    post(student, "accept", 1)
    proof = post(student, "find_preview", 2, **PARAMS)
    assert not attempts and limit.summary()["reserved"] == 0
    post(
        student,
        "find_source",
        2,
        status=503,
        preview=proof["preview"],
        ai=True,
        **PARAMS,
    )
    assert attempts == [3]
    restored = login(make(), codes[0])
    assert not restored.get("/api/state").json().get("search_available")
    assert post(restored, "list")["items"][0]["reply"]["source"] == SOURCE
    assert (
        limit.summary()["attempts"] == 1 and json.loads(side.read_text())["search"] == 1
    )
