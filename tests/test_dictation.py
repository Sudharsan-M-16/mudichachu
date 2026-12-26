"""Counter and fidelity tests. Every provider response here is fictional."""

import json
from concurrent.futures import ThreadPoolExecutor

import httpx
import pytest
from test_accounts import login, seed, staff
from test_continuity import approved
from test_metering import setup_meter
from test_tasks import post
from test_thread_voice import note

from app import provider
from app.main import create


def authorize(tmp_path, monkeypatch):
    p = setup_meter(tmp_path, monkeypatch)
    monkeypatch.setenv("MUDICHACHU_DICTATE_CEILING", "1")
    return p


def result(**fields):
    return {
        "request_id": "fixture",
        "model": "dictate-v1-2026-11-04",
        "transcript": "Please bring the receipt we will respond by 12 April 2032",
        "text": "Please bring the receipt.\nWe will respond by 12 April 2032.",
        "degraded": None,
        "language_code": "en-IN",
        "corrections": [],
        "usage": {
            "audio_duration_s": 0.1,
            "words": 11,
            "llm_input_tokens": 2048,
            "llm_output_tokens": 24,
        },
        **fields,
    }


def test_dictate_has_its_own_ceiling_and_cannot_borrow_saaras(tmp_path, monkeypatch):
    path = authorize(tmp_path, monkeypatch)
    before = path.read_bytes()
    with pytest.raises(provider.Unavailable):
        provider.reserve(path, "dictate", "staff_reply")
    side = provider.start_dictation(path)
    with pytest.raises(FileExistsError):
        provider.start_dictation(path)
    with pytest.raises(provider.Unavailable):
        provider.reserve(path, "dictate", "stt")
    monkeypatch.delenv("MUDICHACHU_DICTATE_CEILING")
    with pytest.raises(provider.Unavailable):
        provider.reserve(path, "dictate", "staff_reply")
    monkeypatch.setenv("MUDICHACHU_DICTATE_CEILING", "1")

    def attempt(_):
        try:
            provider.reserve(path, "dictate", "staff_reply")
        except provider.Unavailable:
            return False
        return True

    with ThreadPoolExecutor(max_workers=4) as pool:
        assert list(pool.map(attempt, range(6))).count(True) == 1
    assert path.read_bytes() == before
    assert json.loads(side.read_text()) == {"dictate": 1}
    provider.reserve(path, None)
    monkeypatch.setenv("MUDICHACHU_DICTATE_CEILING", "2")
    assert not attempt(0)


@pytest.mark.parametrize(
    "edit",
    [
        {"text": "Please bring the receipt. We will respond by 13 April 2032."},
        {"text": "Please bring the receipt. We will not respond by 12 April 2032."},
        {"text": "We will respond by 12 April 2032. Please bring the receipt."},
        {"text": "Please bring the receipt we will respond by 1.2 April 2032"},
        {
            "text": "Please bring the receipt we will respond by 12 April 2032",
            "degraded": "timeout",
        },
        {"text": "Please bring the receipt? We will respond by 12 April 2032."},
        {
            "text": "Please bring the receipt we will respond by 12 April 2032",
            "corrections": [{"heard": "please", "wrote": "please"}],
        },
    ],
)
def test_dictate_withholds_changed_qualifications_values_and_degraded_text(edit):
    from app.dictation import compare

    payload = result(**edit)
    view = compare(payload, "en-IN")
    assert view["transcript"] == payload["transcript"] and not view["candidate"]


def test_cleaned_dictation_preserves_order_and_requires_review(tmp_path, monkeypatch):
    path, keys = seed(tmp_path)
    app = create(task_path=path, accounts=True)
    student = login(app, keys[0])
    request = approved(student)
    post(student, "submit_ticket", 2, index=0, digest=request["digest"])
    office = login(app, keys[2])
    seen = staff(office, "seen", staff(office)[0])[0]
    attempts = []

    def respond(req):
        assert req.url.path == "/v2/dictate" and not req.url.query
        assert b"dictate-v1-2026-11-04" in req.content and b"codemix" in req.content
        assert b"capture.wav" in req.content and b"local.wav" not in req.content
        assert request["subject"].encode() not in req.content
        attempts.append(True)
        return httpx.Response(200, json=result())

    counter = authorize(tmp_path, monkeypatch)
    side = provider.start_dictation(counter)
    model = provider.Sarvam("dummy", counter, httpx.MockTransport(respond))
    live = create(model, task_path=path, accounts=True)
    officer = login(live, keys[2])
    member = login(live, keys[0])
    assert officer.get("/api/state").json()["dictate"]
    assert not member.get("/api/state").json().get("dictate")
    fields = {
        "purpose": "staff",
        "target": seen["id"],
        "version": "2",
        "engine": "dictate",
        "language": "en-IN",
    }
    note(member, 403, **fields)
    note(member, 403, engine="dictate")
    note(officer, 422, **(fields | {"consent": "no"}))
    assert not attempts
    data = note(officer, **fields)
    assert data["transcript"] == result()["transcript"]
    assert data["candidate"] == result()["text"] and data["engine"] == "Dictate"
    assert not officer.get("/api/state").json().get("dictate")
    assert model.metrics[-1]["llm_output_tokens"] == 24
    assert json.loads(side.read_text()) == {"dictate": 1}
    assert staff(officer)[0] == seen and len(attempts) == 1
    assert "12 April 2032" not in str(post(student, "list"))
    assert not model.enabled("dictate")


def test_empty_wrong_language_and_forged_models_are_rejected():
    from app.dictation import compare

    for bad in (
        {"model": "wrong"},
        {"language_code": "ta-IN"},
        {"transcript": ""},
        {"text": "\u202espoof"},
        {"transcript": "\x00hidden"},
        {"usage": {"audio_duration_s": 999}},
    ):
        with pytest.raises(ValueError):
            compare(result(**bad), "en-IN")
