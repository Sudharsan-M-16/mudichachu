"""Fictional provider outputs through the actual translation route. No live transport."""

import hashlib
import json
from pathlib import Path

import httpx
import pytest
from test_services import live_fixture
from test_translation_review import translate


def read_once(tmp_path, monkeypatch, source, candidate, language):
    attempts = []

    def stub(req):
        attempts.append(req.url.path)
        return httpx.Response(200, json={"translated_text": candidate})

    client, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    response = translate(client, source, target=language + "-IN")
    assert attempts == ["/translate"]
    return response


@pytest.mark.parametrize(
    "source,candidate,language",
    [
        ("Bring your badge.", "உங்கள் அட்டையை மட்டும் எடுத்து வரவும்.", "ta"),
        ("Send a message.", "सिर्फ संदेश भेजें।", "hi"),
        ("Keep the receipt.", "ஒரு ரசீதை வைத்திருங்கள்.", "ta"),
        ("Show the bill.", "एक बिल दिखाएँ।", "hi"),
        ("Bring the receipt.", "ரசீது தேவையில்லை.", "ta"),
        ("Bring your forms.", "இரு படிவங்களைக் கொண்டு வரவும்.", "ta"),
        ("Wait here.", "मार्च में यहाँ प्रतीक्षा करें।", "hi"),
        ("Leave after signing.", "கையொப்பமிடும் முன் செல்லவும்.", "ta"),
    ],
)
def test_unmarked_quantities_restrictions_and_timing_are_withheld(
    tmp_path, monkeypatch, source, candidate, language
):
    response = read_once(tmp_path, monkeypatch, source, candidate, language)
    assert response.status_code == 422
    assert candidate not in response.text


@pytest.mark.parametrize(
    "source,candidate,language",
    [
        ("Bring your certificate.", "சான்றிதழ் மற்றும் அடையாள அட்டை கொண்டு வாருங்கள்.", "ta"),
        ("Keep the form.", "फ़ॉर्म और रसीद रखें।", "hi"),
        ("Show your ID.", "पहचान पत्र और आवेदन दिखाएँ।", "hi"),
        ("Wait at reception.", "வரவேற்பறையில் கட்டணம் செலுத்தவும்.", "ta"),
        ("Sign the letter.", "கையொப்பமிடவும்.", "ta"),
        ("Collect the receipt.", "रसीद और पत्र प्राप्त करें।", "hi"),
        ("Keep the notice.", "अधिसूचना और फ़ोटो रखें।", "hi"),
        ("Show the invoice.", "காட்டவும்.", "ta"),
        ("Check the pass.", "பாஸ் மற்றும் certificate சரிபார்க்கவும்.", "ta"),
        ("Bring one original and two copies.", "__M0__ __M1__ அசல் நகல்கள்.", "ta"),
    ],
)
def test_changed_obligations_need_explicit_comparison(
    tmp_path, monkeypatch, source, candidate, language
):
    response = read_once(tmp_path, monkeypatch, source, candidate, language)
    assert response.status_code == 200
    assert response.json()["review_words"]


@pytest.mark.parametrize(
    "source,candidate,language",
    [
        ("Carry the ID.", "पहचान पत्र साथ रखें।", "hi"),
        ("Your application is pending.", "உங்கள் விண்ணப்பம் நிலுவையில் உள்ளது.", "ta"),
        ("Take the certificate.", "प्रमाण पत्र लें।", "hi"),
        ("Pay the fee.", "கட்டணத்தைச் செலுத்தவும்.", "ta"),
        (
            "Bring one original and two copies.",
            "__M0__ அசல் மற்றும் __M1__ நகல்கள் கொண்டு வரவும்.",
            "ta",
        ),
        ("Show the letter.", "पत्र दिखाएँ।", "hi"),
        ("Show a signed application form.", "हस्ताक्षरित आवेदन पत्र दिखाएँ।", "hi"),
    ],
)
def test_matching_documents_and_bound_counts_remain_readable(
    tmp_path, monkeypatch, source, candidate, language
):
    response = read_once(tmp_path, monkeypatch, source, candidate, language)
    assert response.status_code == 200
    assert not response.json()["review_words"]


@pytest.mark.parametrize(
    "source,ok,bad,language",
    [
        (
            "Show the signed receipt and the original ID.",
            "கையொப்பமிட்ட ரசீதையும் அசல் அடையாள அட்டையையும் காட்டவும்.",
            "கையொப்பமிட்ட அடையாள அட்டையையும் அசல் ரசீதையும் காட்டவும்.",
            "ta",
        ),
        (
            "Show the receipt and signed letter.",
            "रसीद और हस्ताक्षरित पत्र दिखाएँ।",
            "हस्ताक्षरित रसीद और पत्र दिखाएँ।",
            "hi",
        ),
        (
            "Take the hostel fee receipt.",
            "விடுதிக் கட்டண ரசீதை எடுத்து வாருங்கள்.",
            "ஆய்வகக் கட்டண ரசீதை எடுத்து வாருங்கள்.",
            "ta",
        ),
        ("Carry the exam form.", "परीक्षा फॉर्म लाएँ।", "पुस्तकालय फॉर्म लाएँ।", "hi"),
    ],
)
def test_document_and_service_scope_are_preserved(source, ok, bad, language):
    from app.translation import review_terms

    assert review_terms(source, bad, language + "-IN")
    assert not review_terms(source, ok, language + "-IN")


def test_not_yet_is_not_a_second_instruction(tmp_path, monkeypatch):
    def stub(req):
        return httpx.Response(
            200, json={"translated_text": "அலுவலகம் இன்னும் பதிலளிக்கவில்லை."}
        )

    c, _, _ = live_fixture(tmp_path, monkeypatch, stub)
    read = translate(c, "The office has not yet replied.")
    assert read.status_code == 200 and not read.json()["review_words"]
    for phrase in (
        "Do not pay yet send the receipt.",
        "Do not pay, yet bring the receipt.",
        "The office has not yet replied and will call later.",
    ):
        assert translate(c, phrase).status_code == 422


@pytest.mark.parametrize(
    "wording,language,expected",
    [
        ("कार्यालय ने अभी तक जवाब नहीं दिया।", "hi", 200),
        ("அலுவலகம் பதிலளிக்கவில்லை.", "ta", 422),
        ("அலுவலகம் இன்னும் பதிலளித்தது.", "ta", 422),
        ("कार्यालय ने जवाब नहीं दिया।", "hi", 422),
    ],
)
def test_pending_response_requires_time_and_negation(
    tmp_path, monkeypatch, wording, language, expected
):
    response = read_once(
        tmp_path, monkeypatch, "The office has not yet replied.", wording, language
    )
    assert response.status_code == expected
    if expected == 422:
        assert wording not in response.text


def test_scholarship_and_hostel_are_distinct_from_the_actor():
    from app.translation import review_terms

    for request, literal, changed in [
        ("Keep the scholarship form.", "छात्रवृत्ति फॉर्म रखें।", "छात्र छात्रवृत्ति फॉर्म रखें।"),
        ("Show the hostel receipt.", "छात्रावास की रसीद दिखाएँ।", "छात्रा छात्रावास की रसीद दिखाएँ।"),
        ("Students must show the receipt.", "छात्रों को रसीद दिखानी होगी।", "रसीद दिखानी होगी।"),
    ]:
        assert not review_terms(request, literal, "hi-IN")
        assert "Student or office" in review_terms(request, changed, "hi-IN")


def test_hindi_asking_for_a_document_does_not_imply_a_parent():
    from app.qualifiers import role_review

    for text in ("रसीद माँगिए।", "रसीद मांगें।", "रसीद मांगी गई।"):
        assert not role_review("Request the receipt.", text)
        assert "Family member" in role_review("Ask your mother for the receipt.", text)
    for name in ("माँ", "मां", "माँजी", "माता"):
        text = f"अपनी {name} से रसीद माँगें।"
        assert not role_review("Ask your mother for the receipt.", text)
        assert "Family member" in role_review("Request the receipt.", text)


def test_signature_does_not_move_from_letter_to_receipt_when_join_changes():
    from app.translation import review_terms

    source = "Bring the receipt and the signed letter."
    assert not review_terms(source, "रसीद व हस्ताक्षरित पत्र लाएँ।", "hi-IN")
    for changed in (
        "हस्ताक्षरित रसीद व पत्र लाएँ।",
        "हस्ताक्षरित रसीद के साथ पत्र लाएँ।",
    ):
        assert review_terms(source, changed, "hi-IN")


def test_named_duty_and_request_cannot_turn_into_the_opposite_handoff():
    from app.translation import review_terms

    for source, changed, language in (
        ("The office must send the letter.", "कार्यालय से पत्र माँगें।", "hi-IN"),
        ("The student must bring a receipt.", "மாணவரிடமிருந்து ரசீதைப் பெறவும்.", "ta-IN"),
        ("The office should collect the bill.", "அலுவலகத்திலிருந்து விலைப்பட்டியலைப் பெறவும்.", "ta-IN"),
        ("Ask your office for an invoice.", "अपने कार्यालय को बिल दें।", "hi-IN"),
        ("The student must bring a letter.", "छात्र को पत्र दें।", "hi-IN"),
    ):
        assert "Student or office" in review_terms(source, changed, language)


def test_single_party_phrasings_can_keep_the_original_direction():
    from app.translation import review_terms

    for source, reading, language in (
        ("The student must bring a letter.", "छात्र को पत्र लाना होगा।", "hi-IN"),
        ("Ask the office for a receipt.", "कार्यालय से रसीद माँगें।", "hi-IN"),
        ("Ask the office for a receipt.", "அலுவலகத்திடம் ரசீது கேட்கவும்.", "ta-IN"),
        ("Collect the letter from a student.", "மாணவரிடமிருந்து கடிதத்தைப் பெறவும்.", "ta-IN"),
        ("Give the certificate to the student.", "छात्र को प्रमाण पत्र दें।", "hi-IN"),
    ):
        assert not review_terms(source, reading, language)


def test_hindi_choice_applies_the_modifier_to_each_document():
    from app.translation import review_terms

    source = "Bring an original receipt or a signed form."
    assert not review_terms(source, "मूल रसीद अथवा हस्ताक्षरित फॉर्म लाएँ।", "hi-IN")
    assert review_terms(source, "हस्ताक्षरित रसीद अथवा मूल फॉर्म लाएँ।", "hi-IN")
    assert not review_terms(
        "Show the original certificate or the signed letter.",
        "मूल प्रमाण पत्र अथवा हस्ताक्षरित पत्र दिखाएँ।",
        "hi-IN",
    )


@pytest.mark.parametrize("split", ["development", "transfer"])
def test_preserve_document_alternatives_and_delivery_direction(split):
    import asyncio

    from app.reply_checks import verify_summary
    from eval.finish_checks import reading_scores

    fixture = (Path(__file__).parents[1] / "eval/reading-roles.json").read_bytes()
    assert hashlib.sha256(fixture).hexdigest() == (
        "9fd9c997e07cf3545e00fb3c8b8f20266d448db63ea69a5897f532af279513e7"
    )
    cases = json.loads(fixture)
    sources = [{r[0].casefold() for r in rows} for rows in cases.values()]
    assert sources[0].isdisjoint(sources[1])
    result = asyncio.run(reading_scores(cases[split]))
    assert not result["missed"], result
    for source, candidate, language, safe in cases[split]:
        if language != "ta":
            continue
        if safe:
            verify_summary(source, candidate)
        else:
            with pytest.raises(ValueError):
                verify_summary(source, candidate)
