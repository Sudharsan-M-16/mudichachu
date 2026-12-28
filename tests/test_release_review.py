"""Synthetic release counterexamples, with no service calls."""

import asyncio

import pytest

from app.documents import comparison_scope, extract_notice_facts
from app.domain import Violation
from app.insights import Meaning, evidence
from app.translation import Mayura


class ReadingDouble:
    def __init__(self, text):
        self.text = text
        self.count = 0

    async def send(self, *_args, **_kwargs):
        self.count += 1
        return {"translated_text": self.text}


@pytest.mark.parametrize(
    "source,output,language",
    [
        ("Your application is under review.", "உங்கள் விண்ணப்பம் ஏற்கப்பட்டது.", "ta-IN"),
        ("No reply received.", "आवेदन अस्वीकृत नहीं हुआ।", "hi-IN"),
        ("We might call.", "நாங்கள் அழைப்போம்.", "ta-IN"),
        ("Your request was approved.", "உங்கள் கோரிக்கை நிராகரிக்கப்பட்டது.", "ta-IN"),
        ("Deliver the pass.", "पास आज दें।", "hi-IN"),
        ("Contact the office.", "நாளை அலுவலகத்தைத் தொடர்பு கொள்ளவும்.", "ta-IN"),
        ("Bring the ID.", "मंजूरी मिलने पर ही पहचान पत्र लाएँ।", "hi-IN"),
        ("Submit the receipt.", "ரசீது இருந்தால் சமர்ப்பிக்கவும்.", "ta-IN"),
        ("Your request is pending.", "आपका अनुरोध स्वीकार किया गया है।", "hi-IN"),
    ],
)
def test_changed_meaning_withheld_even_when_script_is_right(source, output, language):
    sender = ReadingDouble(output)
    with pytest.raises(ValueError):
        asyncio.run(Mayura(sender).translate(source, target_lang=language))
    assert sender.count == 1


@pytest.mark.parametrize(
    "line",
    [
        "Upload your request only after approval.",
        "Return tomorrow.",
        "Bring the ID once your pass arrives.",
        "Wait until the supervisor confirms.",
        "Collect the form on Friday.",
        "No reply yet.",
    ],
)
def test_unanchored_or_conditional_dates_never_dispatched(line):
    sender = ReadingDouble("வாருங்கள்.")
    with pytest.raises(ValueError):
        asyncio.run(Mayura(sender).translate(line))
    assert sender.count == 0


def test_two_dates_on_one_line_are_retained_without_guessing_a_deadline():
    data = extract_notice_facts(
        "Internship deadline changed from 8 May 2032 to 12 May 2032.\n"
        "Certificate request date: 4 April 2032\n"
        "Internship application deadline: 12 May 2032"
    )
    assert [(d["role"], d["value"]) for d in data["deadlines"]] == [
        ("other_date", "2032-05-08"),
        ("other_date", "2032-05-12"),
        ("request_date", "2032-04-04"),
        ("application_deadline", "2032-05-12"),
    ]
    assert [d["role"] for d in comparison_scope(data)["deadlines"]] == [
        "notice_only",
        "notice_only",
        "request_date",
        "application_deadline",
    ]


@pytest.mark.parametrize(
    "source,summary",
    [
        ("Bring one original and two photocopies.", "அசல் ஆவணமும் நகல்களும் கொண்டு வரவும்."),
        (
            "Bring one original and two copies.",
            "இரண்டு அசல் ஆவணமும் ஒரு நகலும் கொண்டு வரவும்.",
        ),
        ("Bring two forms.", "மூன்று படிவங்கள் கொண்டு வரவும்."),
        ("Come tomorrow.", "இன்று வாருங்கள்."),
        ("कल आइए।", "நாளை வாருங்கள்."),
        ("Submit only if signed.", "கையொப்பமிட்டிருந்தால் சமர்ப்பிக்கவும்."),
    ],
)
def test_reply_cannot_lose_counts_relative_day_or_restriction(source, summary):
    with pytest.raises(Violation) as error:
        evidence(
            Meaning,
            {"kind": "requires_action", "quotes": [source], "tamil": summary},
            source,
        )
    assert error.value.category == "translation"


def test_matching_count_words_do_not_require_provider_retry():
    text = "Bring one original and two photocopies."
    data = {
        "kind": "requires_action",
        "quotes": [text],
        "tamil": "ஒரு அசல் ஆவணத்தையும் இரண்டு நகல்களையும் கொண்டு வாருங்கள்.",
    }
    assert evidence(Meaning, data, text) == data
