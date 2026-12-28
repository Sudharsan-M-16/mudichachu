"""Real browser audio and task/consent checks, disposable, no remote provider."""

import asyncio
import base64
import json
import os
from contextlib import asynccontextmanager
from pathlib import Path
from tempfile import gettempdir

import httpx

from app import accounts, live_voice, voice_agent
from app.main import create
from scripts.conversation_pilot import modules

path = Path(os.environ["MUDICHACHU_DB"]).resolve()
if (
    path.parent.parent != Path(gettempdir()).resolve()
    or os.environ["MUDICHACHU_MODE"] != "offline"
):
    raise ValueError("Use the disposable browser harness")

ledger = path.with_name("disposable.json")
with ledger.open("x") as stream:
    json.dump({"stt": 0, "llm": 0, "tts": 0, "blocked": False}, stream)

os.environ.update(
    MUDICHACHU_PILOT="1",
    GRANT_CONFIRMED="yes",
    MUDICHACHU_VOICE_GRANT="reviewed-conversation",
)
endpoint = "wss://fixture.sarvam.ai/not-used"
spec = voice_agent.Deployment("demo", "workspace", "app", 5, endpoint)
pickup = os.environ.get("MUDICHACHU_TEST_PICKUP") == "1"
with accounts.database(path) as db:
    student = accounts.Account(
        *db.execute(
            "SELECT owner,handle,role,unit,generation FROM accounts WHERE handle='student07'"
        ).fetchone()
    )


class FictionalSession(live_voice.Conversation):
    def offer(self, handle):
        if handle == student.handle and not self.side.exists():
            try:
                selected = live_voice.snapshot(path, student, 0, 7 if pickup else 1)
            except (ValueError, IndexError):
                return None
            live_voice.approve(ledger, spec, student, selected)
        return super().offer(handle)


def sign(req):
    return httpx.Response(
        200, json={"url": endpoint + "?sig=fake", "reference_id": "test"}
    )


@asynccontextmanager
async def socket(url):
    queue = asyncio.Queue()

    def put(name, **kw):
        queue.put_nowait(
            json.dumps({"origin": "server", "type": "server." + name, **kw})
        )

    class Socket:
        n = 0

        async def send(self, raw):
            msg = json.loads(raw)
            if msg["type"] == "client.action.interaction_start":
                assert msg["agent_variables"]["user_name"] == "Student"
                if pickup:
                    fields = msg["agent_variables"]
                    assert "Revised pickup at Window 5 on 2027-01-07" in fields["conversation_summary"]
                    assert "Window 3" not in str(fields)
                    assert "If collecting for someone else, bring a signed authorization letter." in fields["missing_documents"]
                    assert "Bring your original student ID." in fields["missing_documents"]
                    assert "Student completion unknown" in fields["request_status"]
                put(
                    "action.interaction_connected",
                    reference_id="test",
                    interaction_id="i1",
                )
            if msg["type"] == "client.media.audio_chunk":
                self.n += 1
                assert len(base64.b64decode(msg["audio_base64"])) == 960
                if self.n == 1:
                    put(
                        "event.transcription",
                        role="bot",
                        content="வணக்கம்! என்ன உதவி வேண்டும்?",
                    )
                    put(
                        "media.audio_chunk",
                        format="audio/wav",
                        status="pending",
                        audio_base64=base64.b64encode(bytes(32000)).decode(),
                    )
                if self.n == 7:
                    put("event.user_interrupt")
                    put(
                        "event.transcription",
                        role="user",
                        content="என்ன documents வேண்டும்?",
                    )
                if self.n == 11:
                    put(
                        "event.transcription", role="bot", content="Which office reply?"
                    )
                    put("event.variable_update", call_outcome="resolved")
                    put("event.transcription", role="user", content="What changed?" if pickup else "Can I go today?")

        async def recv(self):
            return await queue.get()

    yield Socket()


pilot = FictionalSession("not-a-key", spec, ledger, httpx.MockTransport(sign), socket)
pilot.modules = modules()
app = create(task_path=path, accounts=True, voice_provider=pilot)
