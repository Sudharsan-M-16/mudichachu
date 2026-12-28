"""One optional call. All clips, accounts, signed responses and socket frames here are fictional."""

import base64
import io
import json
import wave
from contextlib import asynccontextmanager
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest
from test_accounts import login, seed
from test_continuity import approved
from test_tasks import post

from app import voice_agent as agent
from app.main import create

BASE = "wss://calls.sarvam.ai/test/only"
SPEC = agent.Deployment("sample-org", "workspace", "fictional", 4, BASE)
QUESTION = "Would I waste the bus fare?"
PATH = "/api/desk/ask-voice"


def wav(seconds=1):
    out = io.BytesIO()
    with wave.open(out, "wb") as f:
        f.setparams((1, 2, 16000, 0, "NONE", "NONE"))
        f.writeframes(b"\x12\x34" * (16000 * seconds))
    return out.getvalue()


def fixture(tmp_path, monkeypatch, error=None):
    ledger = tmp_path / "counts.json"
    ledger.write_text(json.dumps({"stt": 12, "llm": 89, "tts": 5, "blocked": False}))
    for k, v in {
        "MUDICHACHU_VOICE_GRANT": "one-question",
        "GRANT_CONFIRMED": "yes",
        "MUDICHACHU_MODE": "offline",
        "MUDICHACHU_PILOT": "1",
    }.items():
        monkeypatch.setenv(k, v)
    path, codes = seed(tmp_path)
    approved(login(create(task_path=path, accounts=True), codes[0]))
    agent.approve(ledger, SPEC, "learner21", 0, 2, wav())
    calls = []
    frames = []
    sent = []

    def signed(req):
        calls.append("sign")
        assert pilot.counts() == {"sign": 1, "socket": 0}
        assert req.method == "GET" and req.url.host == "apps.sarvam.ai"
        assert (
            req.url.path
            == "/api/app-runtime/orgs/sample-org/workspaces/workspace/apps/fictional/url"
        )
        assert dict(req.url.params) == {"version": "4", "interaction_type": "call"}
        assert req.headers["X-API-Key"] == "fake" and not req.content
        if error == "redirect":
            return httpx.Response(302, headers={"location": "https://example.org"})
        if error == "disconnect":
            raise httpx.ReadTimeout("private details")
        if error == "change":
            post(login(app, codes[0]), "priority", 2, index=0, priority=True)
        dest = BASE + "?signature=private"
        if error == "other-host":
            dest = "wss://another.sarvam.ai/test/only?signature=private"
        if error == "identity":
            dest += "&user_identifier=secret"
        return httpx.Response(200, json={"url": dest, "reference_id": "abc"})

    class Socket:
        async def send(self, msg):
            sent.append(json.loads(msg))

        async def recv(self):
            return json.dumps(dict(origin="server", timestamp=1, **frames.pop(0)))

    @asynccontextmanager
    async def socket(url):
        calls.append("socket")
        assert pilot.counts() == {"sign": 1, "socket": 1}
        args = parse_qs(urlsplit(url).query)
        assert url.startswith(BASE + "?") and "learner21" not in url
        assert args["user_identifier_type"] == ["custom"] and args["sample_rate"] == [
            "16000"
        ]
        assert args["interaction_type"] == ["call"]
        if error == "drop":
            raise OSError("private")
        frames.extend(
            [
                {"type": "server.system.ping", "event_id": 9},
                {
                    "type": "server.action.interaction_connected",
                    "reference_id": "bad" if error == "reference" else "abc",
                    "interaction_id": "1",
                },
                {
                    "type": "server.event.transcription",
                    "role": "user",
                    "content": QUESTION,
                },
                {
                    "type": "server.media.audio_chunk",
                    "audio_base64": "untrusted bot audio",
                },
                {
                    "type": "server.event.transcription",
                    "role": "bot",
                    "content": "VISIT",
                },
            ]
        )
        if error == "interrupted":
            frames.insert(-1, {"type": "server.event.user_interrupt"})
        if error == "tool":
            frames.insert(2, {"type": "server.event.tool_call", "name": "send"})
        if error == "repeated":
            frames.insert(3, frames[2])
        if error == "before":
            frames.insert(1, frames[2])
        if error == "output":
            frames[-1]["content"] = "VISIT. You are approved."
        if error == "oversize":
            frames[2]["content"] = "x" * 70000
        if error == "direction":
            frames[2]["content"] = "ask\u202ewhat"
        if error == "changed-later":
            post(login(app, codes[0]), "priority", 2, index=0, priority=True)
        yield Socket()

    pilot = agent.Pilot("fake", SPEC, ledger, httpx.MockTransport(signed), socket)
    app = create(task_path=path, accounts=True, voice_provider=pilot)
    return app, codes, pilot, calls, sent


def submit(client, raw=None, **options):
    data = {"target": "0", "version": "2", "consent": "yes", "review": "yes", **options}
    return client.post(
        PATH,
        data=data,
        files={"file": ("speech.wav", wav() if raw is None else raw, "audio/wav")},
    )


def test_one_question_without_shared_desk_or_execution(tmp_path, monkeypatch):
    app, codes, pilot, calls, sent = fixture(tmp_path, monkeypatch)
    assert not login(app, codes[2]).get("/api/state").json().get("voice_question")
    assert not login(app, codes[1]).get("/api/state").json().get("voice_question")
    assert submit(login(app, codes[2])).status_code == 403
    assert submit(login(app, codes[1])).status_code == 403
    student = login(app, codes[0])
    assert student.get("/api/state").json()["voice_question"] == {
        "index": 0,
        "version": 2,
    }
    baseline = post(student, "list")
    for changes, code in (
        ({"review": "no"}, 422),
        ({"consent": "no"}, 422),
        ({"version": "1"}, 409),
        ({"target": "2"}, 409),
        ({"instruction": "act"}, 400),  # framework multipart field limit
        ({"raw": wav(7)}, 413),  # ASGI size guard before parsing
        ({"raw": wav()[:-2]}, 422),
        ({"raw": wav(2)}, 422),
    ):
        assert submit(student, **changes).status_code == code
    assert not calls
    result = submit(student)
    assert result.status_code == 200, result.text
    assert result.json() == {"transcript": QUESTION, "topic": "VISIT"}
    assert "no-store" in result.headers["cache-control"]
    assert [s["type"] for s in sent] == [
        "client.action.interaction_start",
        "client.system.pong",
        "client.media.audio",
        "client.action.interaction_end",
    ]
    assert sent[1]["event_id"] == 9 and sent[2]["transcribe"] is True
    assert sent[2]["sample_rate"] == 16000 and sent[2]["format"] == "audio/wav"
    assert base64.b64decode(sent[2]["audio_base64"]) == wav()[44:]
    assert all(s["origin"] == "client" for s in sent)
    assert "January" not in str(sent) and QUESTION not in pilot.side.read_text()
    assert post(student, "list") == baseline
    assert not student.get("/api/state").json().get("voice_question")
    assert submit(student).status_code == 403
    assert calls == ["sign", "socket"]
    assert json.loads(pilot.path.read_text()) == {
        "stt": 12,
        "llm": 89,
        "tts": 5,
        "blocked": False,
    }


@pytest.mark.parametrize(
    "error",
    [
        "redirect",
        "identity",
        "other-host",
        "disconnect",
        "change",
        "drop",
        "reference",
        "output",
        "tool",
        "interrupted",
        "before",
        "direction",
        "oversize",
        "repeated",
        "changed-later",
    ],
)
def test_stop_and_keep_attempts_on_first_failure(tmp_path, monkeypatch, error):
    app, codes, pilot, calls, sent = fixture(tmp_path, monkeypatch, error)
    student = login(app, codes[0])
    result = submit(student)
    assert result.status_code in (409, 422), result.text
    assert (
        "private" not in result.text
        and "signature" not in result.text
        and "approved" not in result.text
    )
    assert submit(student).status_code == 403
    assert calls == (
        ["sign"]
        if error in ("redirect", "identity", "other-host", "disconnect", "change")
        else ["sign", "socket"]
    )
    assert not pilot.enabled("learner21")
    if error in ("reference", "before", "changed-later"):
        assert not any("audio_base64" in f for f in sent)


def test_optional_pilot_isolation_counter_binding_expiry(tmp_path, monkeypatch):
    app, codes, pilot, calls, _ = fixture(tmp_path, monkeypatch)
    with pytest.raises(ValueError):
        create(voice_provider=pilot)
    with monkeypatch.context() as ctx:
        ctx.setenv("MUDICHACHU_ORIGIN", "https://example.org")
        with pytest.raises(ValueError):
            create(voice_provider=pilot, accounts=True)
    with pytest.raises(FileExistsError):
        agent.approve(pilot.path, SPEC, "learner21", 0, 2, wav())
    other = agent.Deployment("sample-org", "workspace", "fictional", 5, BASE)
    assert not agent.Pilot("fake", other, pilot.path).enabled("learner21")
    with monkeypatch.context() as ctx:
        ctx.delenv("GRANT_CONFIRMED")
        assert not pilot.enabled("learner21")
    for malformed in ("{}", '{"attempts":{"sign":0,"sign":1}}'):
        with monkeypatch.context() as ctx:
            ctx.setattr(pilot, "side", tmp_path / "bad.json")
            pilot.side.write_text(malformed)
            assert not pilot.enabled("learner21")
    grant = json.loads(pilot.side.read_text())
    grant["expires"] = 1
    pilot.side.write_text(json.dumps(grant))
    assert submit(login(app, codes[0])).status_code == 403
    assert not calls


def test_connect_requires_fixed_origin_and_no_session_parameters():
    for dest in (
        "ws://calls.sarvam.ai/run",
        "wss://example.com/path",
        "wss://calls.sarvam.ai/path?token=1",
        "wss://calls.sarvam.ai/../app",
        "wss://calls.sarvam.ai:8001/path",
    ):
        with pytest.raises(ValueError):
            agent.Deployment("a", "b", "c", 1, dest)
    with pytest.raises(ValueError):
        agent.Deployment("a/b", "b", "c", 1, BASE)
    with pytest.raises(ValueError):
        agent.Deployment("a", "b", "c", 0, BASE)

    for tail in ("?", "?sign=x&sign=y", "?sig=x#y", "?sig=x&sample_rate=1", "?sig=%0A"):
        with pytest.raises(ValueError):
            agent.connect_url(SPEC, BASE + tail)


def test_grant_cannot_be_reserved_twice_or_under_a_block(tmp_path, monkeypatch):
    from concurrent.futures import ThreadPoolExecutor

    _, _, pilot, calls, _ = fixture(tmp_path, monkeypatch)
    approved = pilot.grant()
    base = json.loads(pilot.path.read_text())
    pilot.path.write_text(json.dumps({**base, "blocked": True}))
    assert not pilot.enabled("learner21")
    with pytest.raises(ValueError):
        pilot.reserve("sign", "learner21", approved["input"])
    pilot.path.write_text(json.dumps(base))
    assert pilot.counts() == {"sign": 0, "socket": 0}

    def attempt(_):
        try:
            pilot.reserve("sign", "learner21", approved["input"])
            return True
        except ValueError:
            return False

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sorted(pool.map(attempt, range(2))) == [False, True]
    assert pilot.counts() == {"sign": 1, "socket": 0}
    assert not calls
