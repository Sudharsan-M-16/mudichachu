import json

import pytest
from fastapi.testclient import TestClient

from app.main import create
from app.provider import Unavailable, reserve


@pytest.mark.parametrize("port", [8000, 8001])
def test_local_origin(monkeypatch, port):
    origin = f"http://127.0.0.1:{port}"
    other = f"http://127.0.0.1:{16001 - port}"
    monkeypatch.delenv("MUDICHACHU_ORIGIN", raising=False)
    if port == 8001:
        monkeypatch.setenv("MUDICHACHU_ORIGIN", origin)
    with TestClient(create(), base_url=origin) as client:
        state = client.get("/api/state").json()
        assert client.get(other + "/health").status_code == 403
        headers = {"X-Nonce": state["nonce"]}
        for value in [None, other, "null", origin + ".example.org", origin + "/"]:
            response = client.post(
                "/api/reset",
                json={"revision": 0},
                headers=headers | ({"Origin": value} if value else {}),
            )
            assert response.status_code == 403
        assert (
            client.post(
                "/api/reset", json={"revision": 0}, headers=headers | {"Origin": origin}
            ).status_code
            == 200
        )
    for bad in [
        "",
        "*",
        "http://0.0.0.0:8000",
        origin + "/",
        origin + "@evil.test",
        "http://localhost:8001",
    ]:
        monkeypatch.setenv("MUDICHACHU_ORIGIN", bad)
        with pytest.raises(ValueError):
            create()


def test_pilot_budget(tmp_path, monkeypatch):
    path = tmp_path / "calls.json"
    path.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    for kind, limit in [("llm", 6), ("stt", 2), ("tts", 2)]:
        for _ in range(limit):
            reserve(path, kind)
        with pytest.raises(Unavailable):
            reserve(path, kind)
    assert json.loads(path.read_text()) == {
        "stt": 2,
        "llm": 6,
        "tts": 2,
        "blocked": False,
    }


def test_pilot_reuses_provider_loop(tmp_path):
    import asyncio

    import httpx
    from test_provider import audio

    from app.fixtures import example, extract
    from app.provider import Sarvam
    from eval.pilot import session

    loops = []

    async def respond(request):
        loop = asyncio.get_running_loop()
        if loops and loop is not loops[0]:
            raise RuntimeError("Event loop is closed")
        loops.append(loop)
        if request.url.path == "/speech-to-text":
            return httpx.Response(200, json={"transcript": example})
        data = extract({"text": example, "id": "s2"})
        choice = {"finish_reason": "stop", "message": {"content": json.dumps(data)}}
        return httpx.Response(200, json={"choices": [choice]})

    ledger = tmp_path / "calls.json"
    ledger.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')
    with session(Sarvam("dummy", ledger, httpx.MockTransport(respond))) as client:
        state = client.get("/api/state").json()
        client.headers["x-nonce"] = state["nonce"]
        heard = client.post(
            "/api/hear",
            data={
                "language": "en-IN",
                "purpose": "source",
                "consent": "yes",
                "revision": 0,
            },
            files={"file": ("sample.wav", audio())},
        ).json()
        result = client.post(
            "/api/interpret",
            json={"text": heard["heard"]["text"], "revision": heard["revision"]},
        )
        assert result.status_code == 200 and result.json()["stage"] == "ready"
        assert len(loops) == 2


def test_continuation_is_absolute_and_opt_in(monkeypatch, tmp_path):
    path = tmp_path / "calls.json"
    initial = {"stt": 1, "llm": 6, "tts": 0, "blocked": False}
    path.write_text(json.dumps(initial))
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "2:11:2")
    for kind, additional in (("llm", 5), ("stt", 1), ("tts", 2)):
        for _ in range(additional):
            reserve(path, kind)
        with pytest.raises(Unavailable):
            reserve(path, kind)
    assert json.loads(path.read_text()) == {**initial, "stt": 2, "llm": 11, "tts": 2}
    for pilot, grant, baseline in [
        ("1", "2:12:2", initial),
        ("0", "2:11:2", initial),
        ("1", "2:11:2", {**initial, "llm": 5}),
    ]:
        path.write_text(json.dumps(baseline))
        monkeypatch.setenv("MUDICHACHU_PILOT", pilot)
        monkeypatch.setenv("MUDICHACHU_CONTINUATION", grant)
        with pytest.raises(Unavailable):
            reserve(path, "tts")
        assert json.loads(path.read_text()) == baseline


def test_final_gate_cannot_replenish_attempts(monkeypatch, tmp_path):
    path = tmp_path / "calls.json"
    start = {"stt": 1, "llm": 9, "tts": 1, "blocked": False}
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "2:12:2")
    for kind in ("stt", "llm", "tts"):
        before = {**start, kind: start[kind] - 1}
        path.write_text(json.dumps(before))
        with pytest.raises(Unavailable):
            reserve(path, "llm")
        assert json.loads(path.read_text()) == before
    path.write_text(json.dumps(start))
    for kind in ("stt", "llm", "llm", "llm", "tts"):
        reserve(path, kind)
    for kind in ("stt", "llm", "tts"):
        with pytest.raises(Unavailable):
            reserve(path, kind)
    assert json.loads(path.read_text()) == {**start, "stt": 2, "llm": 12, "tts": 2}


def test_evaluation_caps_and_counter_race(monkeypatch, tmp_path):
    from concurrent.futures import ThreadPoolExecutor

    path = tmp_path / "calls.json"
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "4:38:2")
    base = {"stt": 2, "llm": 12, "tts": 2, "blocked": False}
    for key in ("llm", "stt", "tts"):
        path.write_text(json.dumps({**base, key: base[key] - 1}))
        with pytest.raises(Unavailable):
            reserve(path, "llm")
    path.write_text(json.dumps(base))

    def try_call(kind):
        try:
            reserve(path, kind)
            return 1
        except Unavailable:
            return 0

    with ThreadPoolExecutor(max_workers=6) as pool:
        for kind, allowed in (("llm", 26), ("stt", 2), ("tts", 0)):
            assert sum(pool.map(try_call, [kind] * (allowed + 3))) == allowed
    assert json.loads(path.read_text()) == {**base, "stt": 4, "llm": 38}


def test_development_grant_uses_absolute_floor_and_ceiling(tmp_path, monkeypatch):
    path = tmp_path / "calls.json"
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "4:41:2")
    start = {"stt": 4, "llm": 36, "tts": 2, "blocked": False}
    for kind in ("stt", "llm", "tts"):
        prior = start | {kind: start[kind] - 1}
        path.write_text(json.dumps(prior))
        with pytest.raises(Unavailable):
            reserve(path, "llm")
        assert json.loads(path.read_text()) == prior
    path.write_text(json.dumps(start))
    for _ in range(5):
        reserve(path, "llm")
    for kind in ("llm", "stt", "tts"):
        with pytest.raises(Unavailable):
            reserve(path, kind)
    assert json.loads(path.read_text()) == start | {"llm": 41}


def test_structured_grant(tmp_path, monkeypatch):
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "4:61:2")
    path = tmp_path / "calls.json"
    base = {"stt": 4, "llm": 41, "tts": 2, "blocked": False}
    for key in ("llm", "stt", "tts"):
        path.write_text(json.dumps(base | {key: base[key] - 1}))
        with pytest.raises(Unavailable):
            reserve(path, "llm")
    path.write_text(json.dumps(base))
    for _ in range(20):
        reserve(path, "llm")
    for k in ("llm", "stt", "tts"):
        with pytest.raises(Unavailable):
            reserve(path, k)
    assert json.loads(path.read_text()) == base | {"llm": 61}


def test_device_session_cannot_retry_or_exchange_operations(tmp_path, monkeypatch):
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "6:65:3")
    path = tmp_path / "calls.json"
    path.write_text('{"stt":4,"llm":61,"tts":2,"blocked":false}')
    for operation in ("stt", "extract", "draft", "stt", "correct", "explain", "tts"):
        kind = operation if operation in ("stt", "tts") else "llm"
        before = path.read_bytes()
        with pytest.raises(Unavailable):
            reserve(path, "llm", "draft" if operation != "draft" else "extract")
        assert path.read_bytes() == before
        reserve(path, kind, operation)
        with pytest.raises(Unavailable):
            reserve(path, kind, operation)
    assert json.loads(path.read_bytes()) == {
        "stt": 6,
        "llm": 65,
        "tts": 3,
        "blocked": False,
    }


@pytest.mark.parametrize("grant", ["6:65:3", "5:69:2", "7:72:3", "8:73:3"])
def test_retired_device_grant_cannot_resume(monkeypatch, grant):
    from app.provider import configured

    monkeypatch.setenv("MUDICHACHU_MODE", "live")
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", grant)
    monkeypatch.setenv("GRANT_CONFIRMED", "yes")
    monkeypatch.setenv("SARVAM_API_KEY", "dummy")
    with pytest.raises(Unavailable, match="closed"):
        configured()
