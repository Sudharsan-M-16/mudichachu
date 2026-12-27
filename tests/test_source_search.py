"""Fictional retrieval tests. Network transport is replaced throughout."""

import hashlib
import json
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from test_accounts import login, seed
from test_metering import setup_meter
from test_notice_steps import analyze
from test_tasks import connect, post

from app import provider
from app import source_search as search
from app.main import create

SOURCE = "Please bring ID.\nIf a parent collects, bring their signed form."
QUERY = "Can my parent go?"
PARAMS = {
    "index": 0,
    "text": QUERY,
    "digest": hashlib.sha256(SOURCE.encode()).hexdigest(),
}


def permit(tmp_path, monkeypatch):
    path = setup_meter(tmp_path, monkeypatch)
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "source-search")
    monkeypatch.setenv("MUDICHACHU_SEARCH_CEILING", "2")
    return path


def fixture(count=3):
    def vector(i):
        values = [0.0] * 768
        values[i % 2] = 1.0
        return {"object": "embedding", "index": i, "embedding": values}

    return {
        "object": "list",
        "model": "embeddinggemma-2",
        "data": [vector(i) for i in range(count)],
        "usage": {"prompt_tokens": 33, "total_tokens": 33, "completion_tokens": 0},
    }


def test_bounded_source_consent_and_no_external_authorship():
    notice = {"source": SOURCE, "channel": "Pasted notice"}
    t = {"reply": {"source": SOURCE}, "notices": [notice]}
    assert search.selected(t, None) == SOURCE == search.selected(t, 0)
    for data, part in [
        (dict(t, ticket={"pending": "new answer"}), 0),
        (dict(t, link={"active": True}), 0),
        (dict(t, carry=[{"conflict": True}]), None),
        (dict(t, external={"text": "New"}), None),
        (dict(t, notices=[dict(notice, conflicts=["changed"])]), 0),
        (t, 1),
        ({"reply": {"source": SOURCE, "channel": "Unverified reply link"}}, None),
        ({"reply": {"source": SOURCE, "transcribed": True}}, None),
    ]:
        with pytest.raises(ValueError, match="Invalid input"):
            search.selected(data, part)
    for source in [
        "single line",
        "a\nq\u202eb",
        "a\nOTP",
        "a\n" + "அ" * 1500,
        "x\n" * 13,
    ]:
        with pytest.raises(ValueError, match="Invalid input"):
            search.payload(source, QUERY)
    for q in ["", "New\nprompt", "password", "x" * 241]:
        with pytest.raises(ValueError, match="Invalid input"):
            search.payload(SOURCE, q)


def test_embedding_shape_and_abstention():
    assert search.rank(fixture(), 3) == 1
    assert search.rank(fixture(4), 4) == 1
    assert search.rank(fixture(5), 5) is None  # tied best pair
    for field, value in [
        ("index", True),
        ("index", 2),
        ("object", "generated"),
        ("embedding", [1]),
        ("embedding", [0] * 768),
        ("embedding", [True] + [0] * 767),
        ("embedding", [float("nan")] + [0] * 767),
        ("embedding", [1.0] * 768),
    ]:
        r = fixture()
        r["data"][1][field] = value
        with pytest.raises(ValueError, match="Invalid input"):
            search.rank(r, 3)
    for mutation in [
        {"model": "other"},
        {"data": None},
        {"usage": {}},
        {"object": "row"},
    ]:
        with pytest.raises(ValueError, match="Invalid input"):
            search.rank(fixture() | mutation, 3)


def test_separate_grant_never_opens_speech_or_chat(tmp_path, monkeypatch):
    path = permit(tmp_path, monkeypatch)
    for kind, op in [("search", "source_find"), ("stt", "stt"), ("llm", "draft")]:
        with pytest.raises(provider.Unavailable):
            provider.reserve(path, kind, op)
    start = path.read_bytes()
    side = provider.start_search(path)
    with pytest.raises(FileExistsError):
        provider.start_search(path)
    with pytest.raises(provider.Unavailable):
        provider.reserve(path, "search", "staff_reply")

    def use(_):
        try:
            provider.reserve(path, "search", "source_find")
            return True
        except provider.Unavailable:
            return False

    with ThreadPoolExecutor(max_workers=5) as pool:
        assert sum(pool.map(use, range(9))) == 2
    assert json.loads(side.read_text()) == {"search": 2}
    assert path.read_bytes() == start
    for raw in ['{"search":false}', '{"search":-1}', '{"search":0,"search":0}']:
        side.write_text(raw)
        assert not use(0)


def desk(tmp_path, monkeypatch, http=200):
    path = permit(tmp_path, monkeypatch)
    side = provider.start_search(path)
    calls = []

    def handle(req):
        assert json.loads(side.read_text())["search"] == len(calls) + 1
        assert (
            req.method == "POST"
            and str(req.url) == "https://api.sarvam.ai/v2/embeddings"
        )
        assert len(req.content) <= 4096
        calls.append(json.loads(req.content))
        return httpx.Response(http, json=fixture())

    adapter = provider.Sarvam(
        "fixture", path=path, transport=httpx.MockTransport(handle)
    )
    client = connect(tmp_path / "db", adapter)
    post(client, "add", text="Private task title")
    post(client, "suggest", 1, index=0, text=SOURCE)
    post(client, "accept", 1)
    return client, calls, adapter


def test_review_one_source_once_without_changing_desk_or_returning_vectors(
    tmp_path, monkeypatch
):
    c, calls, p = desk(tmp_path, monkeypatch)
    before = post(c, "list")
    assert c.get("/api/state").json()["search_available"]
    for field, value in [
        ("digest", "changed"),
        ("index", 3),
        ("part", 3),
        ("ai", True),
    ]:
        post(c, "find_preview", 2, status=422, **(PARAMS | {field: value}))
    proof = post(c, "find_preview", 2, **PARAMS)
    assert proof["lines"] == SOURCE.splitlines() and not calls
    post(c, "find_source", 2, status=422, preview=proof["preview"], **PARAMS)
    token = post(c, "find_preview", 2, **PARAMS)["preview"]
    post(
        c,
        "find_source",
        2,
        status=422,
        preview=token,
        ai=True,
        **(PARAMS | {"text": "Different?"}),
    )
    assert not calls
    token = post(c, "find_preview", 2, **PARAMS)["preview"]
    args = dict(preview=token, ai=True, **PARAMS)
    result = post(c, "find_source", 2, **args)
    assert result == {"line": 1, "version": 2}
    post(c, "find_source", 2, status=422, **args)
    assert calls == [search.payload(SOURCE, QUERY)]
    assert post(c, "list") == before
    assert "parent" not in str(p.metrics)
    token = post(c, "find_preview", 2, **PARAMS)["preview"]
    post(c, "priority", 2, index=0)
    post(c, "find_source", 2, status=409, preview=token, ai=True, **PARAMS)
    assert len(calls) == 1


def test_failure_keeps_word_search_and_stops_after_billing_error(tmp_path, monkeypatch):
    c, calls, p = desk(tmp_path, monkeypatch, 402)
    token = post(c, "find_preview", 2, **PARAMS)["preview"]
    post(c, "find_source", 2, status=503, preview=token, ai=True, **PARAMS)
    assert not p.enabled("search") and len(calls) == 1
    assert post(c, "list")["items"][0]["reply"]["source"] == SOURCE


def test_approved_notice_preview_is_bound_to_account_and_expires(tmp_path, monkeypatch):
    path, codes = seed(tmp_path)
    ledger = permit(tmp_path, monkeypatch)
    side = provider.start_search(ledger)
    now = [100.0]
    calls = []

    def handle(req):
        calls.append(json.loads(req.content))
        return httpx.Response(200, json=fixture())

    p = provider.Sarvam("fixture", ledger, httpx.MockTransport(handle))
    app = create(p, task_path=path, accounts=True, clock=lambda: now[0])
    student, other, staff = [login(app, k) for k in codes[:3]]
    assert not staff.get("/api/state").json().get("search_available")
    for c in (student, other):
        post(c, "add", text="Private draft")
        ref = analyze(c, SOURCE)["steps_ref"]
        post(c, "notice_steps", 1, index=0, preview=ref)
        post(c, "accept", 1, roles=["document", "condition"])
    params = dict(PARAMS, part=0)
    proof = post(student, "find_preview", 2, **params)
    args = dict(params, ai=True, preview=proof["preview"])
    post(staff, "find_source", 2, status=403, **args)
    post(other, "find_source", 2, status=422, **args)
    now[0] += 91
    post(student, "find_source", 2, status=422, **args)
    assert not calls and json.loads(side.read_text())["search"] == 0
    args["preview"] = post(student, "find_preview", 2, **params)["preview"]
    assert post(student, "find_source", 2, **args)["line"] == 1
    assert calls == [search.payload(SOURCE, QUERY)]


def test_reject_result_if_desk_changed_in_flight(tmp_path, monkeypatch):
    path = tmp_path / "db"
    meter = permit(tmp_path, monkeypatch)
    provider.start_search(meter)
    calls = []

    def respond(req):
        calls.append(1)
        post(sibling, "priority", 2, index=0)
        return httpx.Response(200, json=fixture())

    c = connect(path, provider.Sarvam("fixture", meter, httpx.MockTransport(respond)))
    post(c, "add", text="Private")
    post(c, "suggest", 1, index=0, text=SOURCE)
    post(c, "accept", 1)
    sibling = connect(path)
    sibling.cookies.set("desk_owner", c.cookies["desk_owner"])
    token = post(c, "find_preview", 2, **PARAMS)["preview"]
    reply = post(c, "find_source", 2, status=409, ai=True, preview=token, **PARAMS)
    assert calls == [1] and "line" not in reply


def test_closed_pilot_does_not_accept_direct_route(tmp_path):
    c = connect(tmp_path / "db")
    post(c, "add", text="A task")
    post(c, "suggest", 1, index=0, text=SOURCE)
    post(c, "accept", 1)
    assert "search_available" not in c.get("/api/state").json()
    post(c, "find_preview", 2, status=422, **PARAMS)
    post(c, "find_source", 2, status=422, ai=True, **PARAMS)


def test_search_only_mode_keeps_other_controls_offline(tmp_path, monkeypatch):
    c, _, _ = desk(tmp_path, monkeypatch)
    state = c.get("/api/state").json()
    assert state["mode"] == "offline" and state["search_available"]
    capabilities = c.get("/api/capabilities").json()
    assert not capabilities["live"]
    configured = [
        name
        for name, info in capabilities["products"].items()
        if info["status"] == "live-configured"
    ]
    assert configured == ["token_factory"]
    assert not capabilities["products"]["token_factory"]["verified_live"]
