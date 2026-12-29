"""Version-pinned conversations through the actual session boundary. No provider traffic."""

import asyncio
import base64
import json
from contextlib import asynccontextmanager
from urllib.parse import parse_qs, urlsplit

import httpx
import pytest
from starlette.websockets import WebSocketDisconnect
from test_accounts import login, seed, staff
from test_continuity import approved
from test_tasks import post

from app import accounts, voice_agent
from app import live_voice as live
from app.main import ORIGIN, create

SPEC = voice_agent.Deployment("org", "seat", "demo", 5, "wss://voice.sarvam.ai/fixture")
WS = ORIGIN.replace("http:", "ws:") + "/api/desk/conversation"
PATH = "/api/desk/conversation"
TARGET = {"index": 0, "version": 2}
QUESTION = "என் certificate ready ஆச்சா?"
SLOT = "Collect your certificate at Window 3 on 7 January 2027 from 10 AM to 1 PM."
REPLY = (
    f"{SLOT}\nBring your original student ID.\n"
    "If collecting for someone else, bring a signed collection slip."
)


def signed_frame(kind, **fields):
    return json.dumps({"origin": "server", "type": "server." + kind, **fields})


@pytest.fixture()
def seats(tmp_path, monkeypatch):
    ledger = tmp_path / "counts.json"
    ledger.write_text(json.dumps({"stt": 13, "llm": 89, "tts": 5, "blocked": False}))
    for k, v in {
        "MUDICHACHU_MODE": "offline",
        "MUDICHACHU_PILOT": "1",
        "MUDICHACHU_VOICE_GRANT": "reviewed-conversation",
        "GRANT_CONFIRMED": "yes",
    }.items():
        monkeypatch.setenv(k, v)
    path, codes = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    learner = login(app, codes[0])
    first = approved(learner)
    actor = accounts.lookup(path, codes[0])
    return path, codes, learner, login(app, codes[2]), actor, first, ledger


def test_reviewed_variables_no_prose_no_unconfirmed_updates(seats):
    path, _, learner, office, actor, first, _ = seats
    before = live.snapshot(path, actor, 0, 2)
    assert "2027-01-15" in str(before.variables) and first["body"] not in str(
        before.variables
    )
    assert before.variables["user_name"] == "Student"
    post(learner, "submit_ticket", 2, index=0, digest=first["digest"])
    ticket = staff(office, "seen", staff(office)[0])[0]
    ticket = staff(office, "respond", ticket, decision="resolved", text=REPLY)[0]
    with pytest.raises(ValueError):
        live.snapshot(path, actor, 0, 5)
    post(learner, "suggest", 5, index=0, text=REPLY)
    post(learner, "accept", 5)
    original = live.snapshot(path, actor, 0, 6)
    context = json.dumps(original.variables)
    assert all(
        s in context
        for s in (
            "Window 3",
            "2027-01-07",
            "10 AM",
            "1 PM",
            "original student ID",
            "If collecting for someone else",
        )
    )
    assert all(
        s not in context
        for s in (actor.handle, actor.unit, actor.owner, ticket["id"], first["body"])
    )
    staff(
        office,
        "announce",
        ticket,
        decision="reviewed",
        text="Certificate pickup has moved from Window 3 to Window 5.",
    )
    with pytest.raises(ValueError):
        live.snapshot(path, actor, 0, 7)
    post(learner, "decide_update", 7, index=0, decision="apply", text=SLOT)
    after = live.snapshot(path, actor, 0, 8)
    assert after.digest != original.digest
    assert "Window 5" in str(after.variables) and "Window 3" not in str(after.variables)


def test_untrusted_pasted_reply_is_ineligible(seats):
    path, _, learner, _, actor, _, _ = seats
    post(learner, "suggest", 2, index=0, text="Bring your original student ID.")
    post(learner, "accept", 2)
    with pytest.raises(ValueError):
        live.snapshot(path, actor, 0, 3)


def setup(seats, failure=None, *, signed_query="?sig=private"):
    path, codes, _, _, actor, _, ledger = seats
    snapshot = live.snapshot(path, actor, 0, 2)
    live.approve(ledger, SPEC, actor, snapshot)
    sent = []
    calls = []

    def sign(request):
        assert pilot.counts() == {"sign": 1, "socket": 0}
        calls.append("sign")
        assert (
            request.url.params["version"] == "5"
            and request.headers["X-API-Key"] == "fictional-key"
        )
        return httpx.Response(
            200, json={"reference_id": "ref", "url": SPEC.endpoint + signed_query}
        )

    @asynccontextmanager
    async def socket(url):
        assert pilot.counts() == {"sign": 1, "socket": 1}
        calls.append("socket")
        args = parse_qs(urlsplit(url).query)
        assert args["input_sample_rate"] == args["output_sample_rate"] == ["16000"]
        assert "sample_rate" not in args and "learner" not in url
        queue = asyncio.Queue()

        class Socket:
            async def send(self, text):
                msg = json.loads(text)
                sent.append(msg)
                if msg["type"] == "client.action.interaction_start":
                    queue.put_nowait(
                        signed_frame(
                            "action.interaction_connected",
                            reference_id="ref",
                            interaction_id="one",
                        )
                    )
                if msg["type"] == "client.media.audio_chunk":
                    if failure:
                        if failure == "revoke":
                            accounts.revoke(path, "learner21")
                            return
                        queue.put_nowait(failure)
                        return
                    for message in (
                        signed_frame(
                            "event.transcription", role="user", content=QUESTION
                        ),
                        signed_frame(
                            "event.transcription", role="bot", content="Which document?"
                        ),
                        signed_frame(
                            "media.audio_chunk",
                            audio_base64=base64.b64encode(bytes(640)).decode(),
                            format="audio/wav",
                            sample_rate=16000,
                            status="pending",
                        ),
                        signed_frame("event.user_interrupt"),
                        signed_frame(
                            "event.variable_update",
                            call_outcome="resolved",
                            extra="secret",
                        ),
                        signed_frame(
                            "event.transcription",
                            role="user",
                            content="What should I ask the office?",
                        ),
                        signed_frame("action.interaction_end", call_outcome="resolved"),
                    ):
                        queue.put_nowait(message)

            async def recv(self):
                return await queue.get()

        yield Socket()

    pilot = live.Conversation(
        "fictional-key", SPEC, ledger, httpx.MockTransport(sign), socket
    )
    app = create(task_path=path, accounts=True, voice_provider=pilot)
    return login(app, codes[0]), app, pilot, calls, sent


def request(client):
    preview = client.post(PATH, json=TARGET)
    assert preview.status_code == 200
    assert "2027-01-15" in preview.text
    return {
        **TARGET,
        "consent": True,
        "nonce": client.headers["x-nonce"],
        "review": preview.json()["review"],
    }


@pytest.mark.parametrize("query", [
    "?sig=x&api-key=credential",
    "?sig=x&OrG_ID=another",
    "?signed_url=%ZZ",
    "?token=fictional%2Dkey",
    "?sig=x&%75ser_identifier_type=other",
    "?sig=x;user_identifier=a",
])
def test_rejects_unsafe_signed_result_before_reserving_a_socket(seats, query):
    c, _, pilot, calls, _ = setup(seats, signed_query=query)
    before = post(c, "list")
    start = request(c)
    with c.websocket_connect(WS) as ws:
        ws.send_json(start)
        with pytest.raises(WebSocketDisconnect):
            ws.receive_json()
    assert calls == ["sign"]
    assert pilot.counts() == {"sign": 1, "socket": 0}
    assert post(c, "list") == before
    assert "voice_question" not in c.get("/api/state").json()


def test_live_exchange_isolated_interruption_no_completion(seats):
    c, _app, pilot, calls, sent = setup(seats)
    before = post(c, "list")
    assert c.get("/api/state").json()["voice_question"]["conversation"]
    start = request(c)
    assert calls == []
    with c.websocket_connect(WS) as s:
        s.send_json(start)
        assert s.receive_json() == {"event": "ready"}
        s.send_bytes(bytes(960))
        assert s.receive_json() == {"event": "user", "text": QUESTION}
        assert s.receive_json() == {"event": "bot", "text": "Which document?"}
        assert s.receive_bytes() == bytes(640)
        assert s.receive_json() == {"event": "interrupt"}
        assert s.receive_json()["text"] == "What should I ask the office?"
        assert s.receive_json() == {"event": "end"}
    assert calls == ["sign", "socket"]
    assert sent[0]["initial_language_name"] == "Tamil"
    assert set(sent[0]["agent_variables"]) == {
        "user_name",
        "request_type",
        "request_status",
        "missing_documents",
        "next_action",
        "conversation_summary",
        "call_summary",
    }
    assert "secret" not in str(sent)
    assert (
        sent[1]["type"] == "client.media.audio_chunk"
        and sent[1]["sample_rate"] == 16000
    )
    assert post(c, "list")["items"] == before["items"]
    assert not c.get("/api/state").json().get("voice_question")
    assert c.post(PATH, json=TARGET).status_code == 403
    assert pilot.counts() == {"sign": 1, "socket": 1}


@pytest.mark.parametrize(
    "mode",
    [
        "cross_origin",
        "other",
        "staff",
        "no_auth",
        "nonce",
        "consent",
        "review",
        "extra",
        "changed",
        "revoked",
        "different_version",
    ],
)
def test_no_sign_without_current_consent(seats, mode):
    c, app, _, calls, _ = setup(seats)
    body = request(c)
    if mode in ("other", "staff", "no_auth"):
        c = login(
            app, {"other": seats[1][1], "staff": seats[1][2], "no_auth": None}[mode]
        )
        assert c.post(PATH, json=TARGET).status_code in (401, 403)
    if mode == "changed":
        post(c, "priority", 2, index=0, priority=True)
    if mode == "revoked":
        accounts.revoke(seats[0], "learner21")
    if mode in ("nonce", "review", "extra"):
        body[mode] = "tampered"
    if mode == "consent":
        body["consent"] = 1
    if mode == "different_version":
        body["version"] = 1
    headers = {"origin": "https://outside.invalid"} if mode == "cross_origin" else {}
    with (
        pytest.raises(WebSocketDisconnect),
        c.websocket_connect(WS, headers=headers) as s,
    ):
        s.send_json(body)
        s.receive_json()
    assert not calls


@pytest.mark.parametrize(
    "frame",
    [
        "revoke",
        signed_frame("event.tool_call", tool="send"),
        signed_frame("event.transcription", role="bot", content="Send OTP"),
        signed_frame("media.audio_chunk", format="audio/wav", audio_base64="%%%"),
        "x" * 65537,
    ],
)
def test_fail_closed_at_runtime(seats, frame):
    c, _, pilot, calls, _ = setup(seats, frame)
    start = request(c)
    with c.websocket_connect(WS) as s:
        s.send_json(start)
        assert s.receive_json()["event"] == "ready"
        s.send_bytes(bytes(960))
        with pytest.raises(WebSocketDisconnect):
            s.receive_json()
    assert calls == ["sign", "socket"]
    assert pilot.counts() == {"sign": 1, "socket": 1}


def test_sdk_archive_substitution_is_rejected(tmp_path):
    from scripts.conversation_pilot import modules

    archive = tmp_path / "other.tgz"
    archive.write_bytes(b"not a package")
    with pytest.raises(ValueError):
        modules(archive)


def test_voice_modes_exclude_each_other(seats, monkeypatch):
    from test_voice_agent import wav

    path, _, _, _, actor, _, ledger = seats
    selected = live.snapshot(path, actor, 0, 2)
    live.approve(ledger, SPEC, actor, selected)
    with pytest.raises(FileExistsError):
        live.approve(ledger, SPEC, actor, selected)
    monkeypatch.setenv("MUDICHACHU_VOICE_GRANT", "one-question")
    with pytest.raises(FileExistsError):
        voice_agent.approve(ledger, SPEC, actor.handle, 0, 2, wav())


def test_socket_does_not_take_duplicate_sample_rate():
    for name in ("input_sample_rate", "output_sample_rate", "sample_rate", "version"):
        with pytest.raises(ValueError):
            voice_agent.connect_url(
                SPEC, SPEC.endpoint + "?sig=private&" + name + "=16000", streaming=True
            )


def test_stop_during_signing_cancels_remaining_dispatch(seats):
    import threading

    c, _, pilot, _, sent = setup(seats)
    start = request(c)
    signing = threading.Event()

    async def delayed(_):
        signing.set()
        await asyncio.sleep(0.12)
        return httpx.Response(
            200, json={"reference_id": "ref", "url": SPEC.endpoint + "?sig=test"}
        )

    pilot._transport = httpx.MockTransport(delayed)
    with c.websocket_connect(WS) as s:
        s.send_json(start)
        assert signing.wait(2)
        s.send_text("stop")
        # A late signed response must never open the second connection.
        while s.receive()["type"] != "websocket.close":
            pass
    assert pilot.counts() == {"sign": 1, "socket": 0}
    assert sent == []


def test_microphone_budget_and_normal_stop(seats, monkeypatch):
    c, _, pilot, _, sent = setup(seats)
    monkeypatch.setattr(live, "INPUT_LIMIT", 950)
    start = request(c)
    with c.websocket_connect(WS) as s:
        s.send_json(start)
        assert s.receive_json()["event"] == "ready"
        s.send_bytes(bytes(960))
        with pytest.raises(WebSocketDisconnect):
            s.receive_json()
    assert len(sent) == 1
    assert pilot.counts() == {"sign": 1, "socket": 1}


def test_deadline_stops_a_silent_provider(seats, monkeypatch):
    c, _, pilot, _, sent = setup(seats)
    start = request(c)
    monkeypatch.setattr(live, "WALL_SECONDS", 0.2)
    with c.websocket_connect(WS) as s:
        s.send_json(start)
        assert s.receive_json()["event"] == "ready"
        with pytest.raises(WebSocketDisconnect):
            s.receive_json()
    assert len(sent) == 1
    assert pilot.counts() == {"sign": 1, "socket": 1}
    assert post(c, "list")["version"] == 2


@pytest.mark.parametrize("phase", ["sign", "socket"])
def test_stop_interrupts_stalled_connection_before_provider_timeout(seats, phase):
    import threading

    client, _, pilot, _, sent = setup(seats)
    start = request(client)
    entered, cancelled = threading.Event(), threading.Event()

    async def stall(_):
        entered.set()
        try:
            await asyncio.sleep(3)
        except asyncio.CancelledError:
            cancelled.set()
            raise
        raise TimeoutError

    @asynccontextmanager
    async def handshake(url):
        await stall(url)
        yield

    if phase == "sign":
        pilot._transport = httpx.MockTransport(stall)
    else:
        pilot._socket = handshake
    with client.websocket_connect(WS) as session:
        session.send_json(start)
        assert entered.wait(2)
        session.send_text("stop")
        assert cancelled.wait(1)
        assert session.receive()["type"] == "websocket.close"
    assert pilot.counts() == {"sign": 1, "socket": int(phase == "socket")}
    assert not sent
    assert post(client, "list")["version"] == 2
