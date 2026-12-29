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
    # The substitute text also directs the reader to an office absent from the source.
    assert set(first["review_words"]) == {
        "original", "ID", "signed", "form", "Student or office"
    }
    assert first["locked"] == ["by 2 PM on 21 August 2033"]
    assert not translate(c, original, target="hi-IN").json()["review_words"]


def test_opposing_instructions_do_not_share_one_polarity_check(tmp_path, monkeypatch):
    """A retained 'no' on the wrong sentence must not certify the whole reply."""
    sent = []

    def stub(req):
        sent.append(req)
        return httpx.Response(
            200,
            json={"translated_text": "படிவத்தை சமர்ப்பிக்க வேண்டாம். கட்டணம் செலுத்துங்கள்."},
        )

    client, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    for source in (
        "Submit the form. Do not pay the fee.",
        "Do not send the form but bring the receipt.",
        "Do not pay or sign anything.",
        "Do not bring ID\nPrint the receipt.",
        "Do not upload the form unless they call.",
    ):
        r = translate(client, source)
        assert r.status_code == 422 and "கட்டணம்" not in r.text
    assert not sent


def test_quantity_words_invisible_script_and_damaged_markers_fail_closed():
    import pytest

    from app.translation import unmask_and_verify

    for target, sample in (
        ("hi-IN", "कृपया पाँच प्रतियाँ लाएँ।"),
        ("ta-IN", "இரண்டு நகல்கள் கொண்டு வாருங்கள்."),
        ("hi-IN", "Send this message. ।"),
        ("ta-IN", "Submit the file ி"),
        ("ta-IN", "கட்டணம் __M__"),
        ("hi-IN", "कृपया दें\u2060"),
    ):
        with pytest.raises(ValueError):
            unmask_and_verify(sample, [], target)
    for target, text in (
        ("hi-IN", "कलम साथ लाएँ।"),
        ("ta-IN", "நகல்களை மட்டும் அனுப்பவும்."),
    ):
        assert unmask_and_verify(text, [], target) == text


def test_negative_reading_aid_keeps_terminal_date_and_never_publishes_reversal(
    tmp_path, monkeypatch
):
    def stub(req):
        return httpx.Response(200, json={"translated_text": "कृपया मूल फॉर्म जमा न करें।"})

    client, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    response = translate(client, "Submit the original form.", target="hi-IN")
    assert response.status_code == 422
    response = translate(
        client, "Do not submit the original form before 22 May 2033.", target="hi-IN"
    )
    assert response.status_code == 200
    assert response.json()["locked"] == ["before 22 May 2033"]


def test_reading_aid_preserves_spelled_out_counts_or_withholds_translation(
    tmp_path, monkeypatch
):
    captured = []

    def stub(req):
        captured.append(json.loads(req.content)["input"])
        return httpx.Response(200, json={"translated_text": "ரசீதைக் கொண்டு வாருங்கள்."})

    c, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    result = translate(c, "Bring two copies of the receipt.")
    assert result.status_code == 422
    assert "ரசீ" not in result.text
    assert captured == ["Bring __M0__ copies of the receipt."]


def test_unsupported_source_language_and_negation_fail_before_sharing(
    tmp_path, monkeypatch
):
    sent = []

    def stub(req):
        sent.append(req.url.path)
        return httpx.Response(200, json={"translated_text": "रसीद लाएँ।"})

    c, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    for source in ("ரசீது தேவையில்லை.", "रसीद मत लाएँ।", "Bring the ID. கட்டணம் வேண்டாம்."):
        refused = translate(c, source, target="hi-IN")
        assert refused.status_code == 422 and "English" in refused.json()["error"]
    assert not sent


def test_selected_native_names_remain_private_in_an_english_instruction(
    tmp_path, monkeypatch
):
    def stub(req):
        assert json.loads(req.content)["input"] == "Show the receipt to __M0__."
        return httpx.Response(200, json={"translated_text": "__M0__ को रसीद दिखाएँ।"})

    c, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    response = translate(c, "Show the receipt to அருண்.", ["அருண்"], target="hi-IN")
    assert response.status_code == 200
    assert "அருண்" in response.json()["text"]
