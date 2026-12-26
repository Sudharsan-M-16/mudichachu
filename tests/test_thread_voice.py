"""No remote traffic. The only speech source is an in-memory test waveform."""

import httpx
from test_accounts import login, seed, staff
from test_continuity import approved, editor
from test_provider import audio
from test_tasks import connect, post

from app.main import create
from app.provider import Sarvam


def gateway(tmp_path, respond):
    path = tmp_path / "artificial.json"
    path.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')
    return Sarvam("dummy", path, httpx.MockTransport(respond))


def note(client, status=200, raw=None, **fields):
    form = {
        "purpose": "reply",
        "target": "0",
        "version": "1",
        "language": "hi-IN",
        "consent": "yes",
        "attempt": "E" * 24,
    }
    response = client.post(
        "/api/desk/voice",
        data=form | fields,
        files={"file": ("local.wav", audio() if raw is None else raw, "audio/wav")},
    )
    assert response.status_code == status, response.text
    return response.json()


def test_forwarded_audio_requires_a_current_task_and_consent(tmp_path):
    calls = []

    def transcribe(req):
        calls.append(req.url.path)
        assert b"hi-IN" in req.content and b"saaras:v4" in req.content
        assert b"local.wav" not in req.content
        return httpx.Response(200, json={"transcript": "कृपया मूल रसीद लाएँ।"})

    path = tmp_path / "desk.sqlite3"
    c = connect(path, gateway(tmp_path, transcribe))
    note(c, 409)
    post(c, "add", text="Rail travel reimbursement")
    before = editor(c)
    note(c, 422, consent="no")
    note(c, 422, raw=audio(320001))
    note(c, 422, language="guess")
    note(c, 422, purpose="respond")
    note(c, 409, target="1")
    note(c, 409, version="2")
    assert calls == []
    data = note(c)
    assert data["transcript"] == "कृपया मूल रसीद लाएँ।"
    assert post(c, "list")["items"][0]["reply"] is None
    assert editor(c) == before
    note(c, 409)
    assert calls == ["/speech-to-text"]
    assert "रसीद".encode() not in path.read_bytes()
    post(c, "suggest", 1, index=0, text="मूल रसीद लाएँ।")
    task = post(c, "accept", 1)["items"][0]
    assert task["reply"]["quotes"] == ["मूल रसीद लाएँ।"]


def test_staff_dictation_is_bound_to_seen_unit_and_revision(tmp_path):
    path, codes = seed(tmp_path)
    base = create(task_path=path, accounts=True)
    c = login(base, codes[0])
    s = approved(c)
    post(c, "submit_ticket", 2, index=0, digest=s["digest"])
    first = login(base, codes[2])
    row = staff(first)[0]
    calls = []

    def transcribe(req):
        calls.append(True)
        return httpx.Response(200, json={"transcript": "Bring a copy."})

    real = create(gateway(tmp_path, transcribe), task_path=path, accounts=True)
    own, other, student = [login(real, codes[i]) for i in (2, 3, 1)]
    note(own, 409, purpose="staff", target=row["id"])
    seen = staff(own, "seen", row)[0]
    fields = {"purpose": "staff", "target": row["id"], "version": "2"}
    note(other, 409, **fields)
    note(student, 403, **fields)
    note(own, 403)
    note(own, 409, **(fields | {"version": "1"}))
    assert not calls
    assert note(own, **fields)["transcript"] == "Bring a copy."
    assert staff(own)[0] == seen
    staff(
        own,
        "respond",
        seen,
        decision="needs information",
        text="Bring the signed copy.",
    )
    assert post(c, "list")["items"][0]["ticket"]["pending"] == "Bring the signed copy."
    assert len(calls) == 1


def test_unavailable_and_late_audio_do_not_replace_a_reply(tmp_path):
    path = tmp_path / "desk"
    calls = []

    def late(req):
        calls.append(True)
        if len(calls) == 1:
            return httpx.Response(429)
        post(other, "priority", 1, index=0)
        return httpx.Response(200, json={"transcript": "Private late words"})

    c = connect(path, gateway(tmp_path, late))
    post(c, "add", text="Fee statement")
    other = connect(path)
    other.cookies.set("desk_owner", c.cookies["desk_owner"])
    assert "Private" not in str(note(c, 503))
    assert len(calls) == 1
    assert "Private" not in str(note(c, 409, attempt="Z" * 24))
    assert post(c, "list")["version"] == 2
    note(other, 403, version="2")
    assert len(calls) == 2
