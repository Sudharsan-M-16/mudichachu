"""False confidence must not survive the service boundary."""

import json
from pathlib import Path

import pytest
from test_tasks import connect, post

from app.domain import Violation
from app.insights import Meaning, evidence
from app.reply_checks import verify_summary
from app.translation import review_terms


def test_readings_preserve_quantity_bindings_people_and_review_status():
    data = json.loads((Path(__file__).parents[1] / "eval/office-precision.json").read_bytes())
    for source, candidate, expected in data["development"]["readings"]:
        if expected:
            verify_summary(source, candidate)
        else:
            with pytest.raises(Violation):
                verify_summary(source, candidate)


def test_actor_direction_survives_natural_tamil_order_and_hindi_case_markers():
    source = "The student sends the form to the office."
    verify_summary(source, "அலுவலகத்திற்கு மாணவர் படிவத்தை அனுப்புகிறார்.")
    with pytest.raises(Violation):
        verify_summary(source, "மாணவருக்கு அலுவலகம் படிவத்தை அனுப்புகிறது.")
    assert review_terms(source, "छात्र को कार्यालय फॉर्म भेजता है।", "hi-IN")
    assert not review_terms(source, "कार्यालय को छात्र फॉर्म भेजता है।", "hi-IN")
    assert review_terms("A brother must sign.", "बहन को हस्ताक्षर करना होगा।", "hi-IN")


def test_receipt_or_future_review_cannot_become_a_decision(tmp_path):
    class Incorrect:
        live = True

        async def chat(self, _op, data):
            return {
                "kind": "accepted",
                "quotes": [data["source"]],
                "tamil": "பரிசீலிப்போம்.",
            }

    c = connect(tmp_path / "desk", Incorrect())
    post(c, "add", text="Reimbursement")
    for text in (
        "Your claim was received.",
        "We will review your claim.",
        "We will approve after submission.",
        "Approved?",
        "Approved claims are paid monthly.",
        "If approved, we will write to you.",
        "The original request was approved. This one is still under review.",
        "நாளை பதில் சொல்வோம்.",
    ):
        r = post(c, "suggest", 1, ai=True, text=text, index=0)
        p = r["proposal"]
        assert p["kind"] == "unclear" and not p["tamil"] and p["quotes"] == [text]
        assert r["diagnostic"]["recovery"] == "clarification"
    assert post(c, "accept", 1)["items"][0]["stage"] == "Clarify"


def test_missing_signature_and_copy_from_source_span_fail_even_before_translation():
    for omitted in [
        "A photocopy is enough.",
        "Signed copies only.",
        "கையொப்பம் அவசியம்.",
        "मूल प्रति लाएँ।",
    ]:
        source = "Collect at the office.\n" + omitted
        with pytest.raises(Violation) as error:
            evidence(
                Meaning,
                {
                    "quotes": [source.splitlines()[0]],
                    "kind": "requires_action",
                    "tamil": "வாருங்கள்.",
                },
                source,
            )
        assert error.value.category == "evidence"


def test_different_copy_time_and_decision_cues_withhold_only_the_summary():
    for source, tamil in [
        ("Bring your ID at 8 AM.", "இரவு 8 மணிக்கு அடையாள அட்டையுடன் வரவும்."),
        ("Arrive between 9 AM and 3 PM.", "மாலை 9 முதல் காலை 3 வரை வரவும்."),
        ("Keep the copy.", "அசலை வைத்துக்கொள்ளவும்."),
        ("Bring the original and a copy.", "அசலைக் கொண்டு வாருங்கள்."),
        ("Send a receipt.", "ரசீதைக் கொடுங்கள். விண்ணப்பம் நிராகரிக்கப்பட்டது."),
    ]:
        with pytest.raises(Violation) as error:
            verify_summary(source, tamil)
        assert error.value.category == "translation"
    verify_summary("Come at 5 PM.", "மாலை 5 மணிக்கு வரவும்.")
    verify_summary("I am here.", "நான் இங்கே இருக்கிறேன்.")


def test_actor_and_counter_direction_must_survive_even_with_identical_numbers():
    for source, tamil in [
        ("The office signs the form.", "மாணவர் படிவத்தில் கையொப்பமிடுகிறார்."),
        ("Go to Window 7.", "அறை 7 க்குச் செல்லவும்."),
        ("Bring an authorization letter.", "கடிதத்தை எடுத்து வாருங்கள்."),
        ("Move from Counter 4 to Counter 6.", "சாளரம் 4-க்கு சாளரம் 6-இலிருந்து செல்லவும்."),
        ("Move from Window 4 to Window 6.", "சாளரம் 4 மற்றும் சாளரம் 6."),
    ]:
        with pytest.raises(Violation):
            verify_summary(source, tamil)
    verify_summary(
        "Move from Counter 4 to Counter 6.",
        "சாளரம் 4-இலிருந்து சாளரம் 6-க்கு செல்லவும்.",
    )


def test_unexpected_and_displaced_document_forms_also_need_comparison():
    assert review_terms(
        "Bring the original ID.", "असली पहचान पत्र की छायाप्रति लाएँ।", "hi-IN"
    )
    assert review_terms(
        "Bring the original ID and a copy of the form.",
        "அடையாள அட்டையின் நகலையும் படிவத்தின் அசலையும் கொண்டு வாருங்கள்.",
        "ta-IN",
    )
    assert review_terms("Bring the ID.", "அசல் அடையாள அட்டையைக் கொண்டு வாருங்கள்.", "ta-IN")
    assert not review_terms(
        "Bring a copy of your ID.", "पहचान पत्र की कॉपी लाएँ।", "hi-IN"
    )


def test_arrival_only_summary_can_use_a_labelled_source_clock(tmp_path):
    class LostPeriod:
        live = True

        async def chat(self, _op, data):
            return {
                "kind": "requires_action",
                "quotes": [data["source"]],
                "tamil": "9:45 மணிக்கு வரவும்.",
            }

    c = connect(tmp_path / "desk", LostPeriod())
    post(c, "add", text="Pick up registration")
    line = "Please arrive at 9:45 AM."
    res = post(c, "suggest", 1, ai=True, text=line, index=0)
    assert res["diagnostic"]["recovery"] == "source_clock"
    p = res["proposal"]
    assert p["source_clock"] and p["tamil"] == "9:45 AM மணிக்கு வரவும்."
    assert p["quotes"] == [line] and p["source"] == line
    assert post(c, "accept", 1)["items"][0]["reply"]["source_clock"]


def test_no_clock_recovery_from_ambiguous_or_conflicting_content():
    for source, summary in [
        ("Come at 11 AM.", "மாலை 11 மணிக்கு வரவும்."),
        ("Come at 4 PM.", "5 மணிக்கு வரவும்."),
        ("Come at 4 PM.", "4 மணிக்கு வர வேண்டாம்."),
        ("Come at 4 PM if approved.", "4 மணிக்கு வரவும்."),
        ("Come at 4 PM.\nBring your ID.", "4 மணிக்கு வரவும்."),
        ("We will reply at 4 PM.", "4 மணிக்கு வரவும்."),
        ("Arrive at 13 PM.", "13 மணிக்கு வரவும்."),
        ("Arrive at 8:61 AM.", "8:61 மணிக்கு வரவும்."),
    ]:
        with pytest.raises(Violation):
            evidence(
                Meaning,
                {"kind": "requires_action", "quotes": [source], "tamil": summary},
                source,
            )
