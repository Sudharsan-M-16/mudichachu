import asyncio
import json
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest

from app import provider as api


def setup_meter(tmp_path, monkeypatch):
    path = tmp_path / "counts.json"
    path.write_text('{"stt":2,"llm":6,"tts":2,"blocked":false}')
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("GRANT_CONFIRMED", "yes")
    monkeypatch.setenv("MUDICHACHU_MODE", "live")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "development")
    monkeypatch.setenv("MUDICHACHU_DEV_CEILING", "2:7:2")
    monkeypatch.setenv("MUDICHACHU_EXT_CEILING", "1:2:1")
    return path


def test_missing_extension_ledger_and_blocked_provider_fail_before_dispatch(
    tmp_path, monkeypatch
):
    path = setup_meter(tmp_path, monkeypatch)
    with pytest.raises(api.Unavailable):
        api.reserve(path, "page", "doc_ai_submit")
    side = api.start_extensions(path)
    before = side.read_bytes()
    with pytest.raises(FileExistsError):
        api.start_extensions(path)
    for env in ("", "-1:2:1", "not:an:allowance", "10000:0:1"):
        monkeypatch.setenv("MUDICHACHU_EXT_CEILING", env)
        with pytest.raises(api.Unavailable):
            api.reserve(path, "page", "doc_ai_submit")
    monkeypatch.setenv("MUDICHACHU_EXT_CEILING", "1:2:1")
    for key, op in (
        ("page", "unexpected"),
        ("poll", "doc_ai_poll"),
        ("result", "doc_ai_results"),
    ):
        with pytest.raises(api.Unavailable):
            api.reserve(path, key, op)
    api.reserve(path, None)
    with pytest.raises(api.Unavailable):
        api.reserve(path, "prism", "prism_verify")
    assert before == side.read_bytes()


def test_concurrent_extension_limits_and_corruption(tmp_path, monkeypatch):
    path = setup_meter(tmp_path, monkeypatch)
    side = api.start_extensions(path)

    def attempt(pair):
        try:
            api.reserve(path, *pair)
            return True
        except api.Unavailable:
            return False

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert sum(pool.map(attempt, [("translate", "mayura_translate")] * 6)) == 2
    api.reserve(path, "page", "doc_ai_submit")
    for _ in range(8):
        api.reserve(path, "poll", "doc_ai_poll")
    api.reserve(path, "result", "doc_ai_results")
    for pair in (
        ("poll", "doc_ai_poll"),
        ("result", "doc_ai_results"),
        ("page", "doc_ai_submit"),
    ):
        assert not attempt(pair)
    assert json.loads(path.read_text()) == {
        "stt": 2,
        "llm": 6,
        "tts": 2,
        "blocked": False,
    }
    side.write_text('{"page":true}')
    assert not attempt(("prism", "prism_verify"))


def test_sender_bound_get_status_202_and_rejected_destination(tmp_path, monkeypatch):
    path = setup_meter(tmp_path, monkeypatch)
    side = api.start_extensions(path)
    sent = []

    def mock(req):
        sent.append((req.method, req.url.path))
        assert req.url.host == "api.sarvam.ai"
        assert json.loads(side.read_text())["page"] == 1
        return httpx.Response(
            202 if req.method == "POST" else 200,
            json={"job_id": "j1", "status": "pending"},
        )

    p = api.Sarvam("dummy", path, httpx.MockTransport(mock))

    async def run():
        for url in (
            "https://example.com",
            "//example.com/abc",
            "/doc-ai/v1/job/../status",
        ):
            with pytest.raises(ValueError):
                await p.get(url, operation="doc_ai_poll")
            with pytest.raises(ValueError):
                await p.send("translate", url, operation="mayura_translate")
        await p.send(
            "page",
            "/doc-ai/v1/job/extract",
            operation="doc_ai_submit",
            files={"file": ("document.png", b"x", "image/png")},
        )
        await p.get("/doc-ai/v1/job/j1/status", operation="doc_ai_poll")

    asyncio.run(run())
    assert sent == [
        ("POST", "/doc-ai/v1/job/extract"),
        ("GET", "/doc-ai/v1/job/j1/status"),
    ]
    assert "j1" not in str(p.metrics)


def test_cross_service_failure_is_persistent(tmp_path, monkeypatch):
    path = setup_meter(tmp_path, monkeypatch)
    api.start_extensions(path)
    calls = []

    def transport(req):
        calls.append(req.method)
        return httpx.Response(403, json={"message": "private"})

    p = api.Sarvam("dummy", path, httpx.MockTransport(transport))
    with pytest.raises(api.Unavailable):
        asyncio.run(
            p.send(
                "translate",
                "/translate",
                operation="mayura_translate",
                json={"input": "private"},
            )
        )
    with pytest.raises(api.Unavailable):
        api.reserve(path, "llm", "plan")
    assert calls == ["POST"]
    assert p.metrics[-1]["http"] == 403 and "private" not in str(p.metrics)
