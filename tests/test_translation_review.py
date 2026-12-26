"""Protect named spans and locked roles. A successful transport is not semantic evidence."""

import json

import httpx
from test_services import live_fixture


def translate(c, source, keep=None, target="ta-IN"):
    req = {"consent": True, "target": target, "text": source}
    if keep is not None:
        req["keep"] = keep
    return c.post("/api/translate", json=req)


def test_name_and_confirmed_roles_do_not_go_to_mayura(tmp_path, monkeypatch):
    sent = []

    def stub(req):
        sent.append(json.loads(req.content))
        return httpx.Response(
            200, json={"translated_text": "__M0__ அவர்களுக்கு விண்ணப்பத்தை அனுப்புங்கள்."}
        )

    c, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    locked = [
        "I requested a bonafide certificate on 2 August 2032.",
        "My internship application deadline is 16 August 2032.",
    ]
    original = "Send the form to Anu Rao.\n" + "\n".join(locked)
    response = translate(c, original, ["Anu Rao"])
    assert response.status_code == 200
    assert sent[0]["input"] == "Send the form to __M0__."
    assert "Anu Rao" in response.json()["text"] and response.json()["locked"] == locked
    assert not response.json()["review_words"]


def test_name_loss_ambiguity_overlap_and_condition_rejected(tmp_path, monkeypatch):
    sent = []

    def stub(req):
        sent.append(json.loads(req.content)["input"])
        return httpx.Response(200, json={"translated_text": "ஏற்றுக்கொண்டோம்."})

    c, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    for keep in (
        ["Rao", "Anu Rao"],
        ["Rao", "Rao"],
        ["R"],
        ["5 July 2034"],
        ["Not named"],
        ["__M2__"],
        "Anu Rao",
        ["Anu\nRao"],
    ):
        assert (
            translate(c, "Give Anu Rao the original by 5 July 2034.", keep).status_code
            == 422
        )
    assert translate(c, "If paid, contact the office.").status_code == 422
    assert not sent
    assert translate(c, "Call Anu Rao or mail Anu Rao.", ["Anu Rao"]).status_code == 422
    assert sent == ["Call __M0__ or mail __M1__."]


def test_missing_document_cues_are_flagged_with_original_instructions(
    tmp_path, monkeypatch
):
    replies = iter(
        ["அலுவலகத்திற்குச் செல்லுங்கள்.", "अपना मूल पहचान पत्र और हस्ताक्षर किया हुआ फॉर्म लेकर आएँ।"]
    )

    def stub(req):
        return httpx.Response(200, json={"translated_text": next(replies)})

    c, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    original = (
        "Bring the original ID and signed application form by 2 PM on 21 August 2033."
    )
    first = translate(c, original).json()
    assert set(first["review_words"]) == {"original", "ID", "signed", "form"}
    assert first["locked"] == ["by 2 PM on 21 August 2033"]
    assert not translate(c, original, target="hi-IN").json()["review_words"]
