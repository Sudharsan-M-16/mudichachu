"""Additional checks for changes in commitment strength, dates and scope."""

import pytest

from app.domain import Violation
from app.insights import Meaning, evidence


@pytest.mark.parametrize(
    "source,quote",
    [
        ("Show the ID. We might call.", "Show the ID."),
        ("This is provisional. We will call.", "We will call."),
        ("We will reply. A signature is optional.", "We will reply."),
        ("लिफाफा लाएँ। शायद हम संपर्क करेंगे।", "लिफाफा लाएँ।"),
        ("படிவம் கொடுங்கள். நாங்கள் அழைப்போம்.", "படிவம் கொடுங்கள்."),
        ("We will respond when Finance clears the hold.", "We will respond"),
        ("Return the folder. Contact the manager.", "Return the folder."),
    ],
)
def test_qualifications_and_unanswered_promises_cannot_disappear(source, quote):
    with pytest.raises(Violation) as exc:
        evidence(
            Meaning,
            {"quotes": [quote], "kind": "requires_action", "tamil": "சரிபார்க்கவும்."},
            source,
        )
    assert exc.value.category == "evidence"


@pytest.mark.parametrize(
    "source,tamil",
    [
        ("We may call on 14 June 2031.", "14 ஜூன் 2031 அன்று நாங்கள் அழைப்போம்."),
        ("We will reply by 1 August 2033.", "1 ஏப்ரல் 2033 க்குள் பதில் தருவோம்."),
        ("We will reply on 9 May 2031.", "9 அன்று 2031 பதில் தருவோம்."),
        ("Bring ID.", "அடையாள அட்டையை கொண்டு வர வேண்டாம்."),
        ("If the dates change, contact HR.", "மனிதவளத் துறையைத் தொடர்புகொள்ளவும்."),
        ("यदि पता बदलता है तो बताइए।", "சொல்லுங்கள்."),
        ("Please request a receipt.", "உங்கள் விண்ணப்பம் ஏற்கப்பட்டது."),
        ("We will reply before 12 March 2032.", "12 மார்ச் 2032க்குப் பிறகு பதில் தருவோம்."),
        ("Bring the letter.", "ஜூலை மாதத்தில் கடிதத்தை கொண்டு வாருங்கள்."),
        ("Bring a receipt for ₹240.", "240 டாலர் ரசீது கொண்டு வாருங்கள்."),
    ],
)
def test_verified_source_remains_but_contradictory_summary_fails(source, tamil):
    with pytest.raises(Violation) as exc:
        evidence(
            Meaning,
            {"quotes": [source], "kind": "requires_action", "tamil": tamil},
            source,
        )
    assert exc.value.category == "translation"


@pytest.mark.parametrize(
    "source,tamil",
    [
        ("We will reply by the 18th of March, 2033.", "18 மார்ச் 2033 க்குள் பதில் தருவோம்."),
        ("If you move, tell us.", "இடம் மாறினால் எங்களிடம் சொல்லுங்கள்."),
        ("The fee is ₹300.", "கட்டணம் 300 ரூபாய்."),
        ("The office may call.", "அலுவலகம் அழைக்கலாம்."),
        ("We will reply on 2 May 2033.", "2 மே 2033 அன்று பதில் தருவோம்."),
    ],
)
def test_supported_wording_can_still_be_reviewed(source, tamil):
    data = {"quotes": [source], "kind": "requires_action", "tamil": tamil}
    assert evidence(Meaning, data, source) == data
