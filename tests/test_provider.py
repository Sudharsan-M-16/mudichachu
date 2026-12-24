import asyncio
import io
import json
import wave

import httpx
import pytest

from app.provider import Sarvam, Unavailable, wav


def audio(n=1600):
    out = io.BytesIO()
    with wave.open(out, "wb") as w:
        w.setparams((1, 2, 16000, 0, "NONE", ""))
        w.writeframes(bytes(n * 2))
    return out.getvalue()


def test_audio():
    wav(audio())
    for raw in [audio(0), audio(320001), audio()[:-1], b"RIFF", bytes(1100000)]:
        with pytest.raises(ValueError):
            wav(raw)


def test_limit(tmp_path):
    path = tmp_path / "calls.json"
    calls = []

    def handle(r):
        calls.append(r.url.path)
        return httpx.Response(429)

    for data in [
        "{}",
        "broken",
        '{"stt":80,"llm":0,"tts":0,"blocked":false}',
        '{"stt":79,"llm":0,"tts":0,"blocked":false}',
        None,
    ]:
        if data:
            path.write_text(data)
        with pytest.raises(Unavailable):
            asyncio.run(
                Sarvam("dummy", path, httpx.MockTransport(handle)).hear(
                    audio(), "ta-IN"
                )
            )
    assert calls == ["/speech-to-text"]
    assert json.loads(path.read_text())["stt"] == 80
