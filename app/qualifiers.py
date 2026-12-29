"""Conservative comparisons of explicit source cues, never a translation score."""

import re

NEGATIONS = {
    "ta-IN": r"வேண்டா|இல்லை|கூடா|முடியா|மாட்ட|தேவையில்லை|ாதீ|ாமல்|க்காத|யாத",
    "hi-IN": r"नहीं|नही|बिना|(?:^|\s)(?:मत|न|ना)(?:\s|$)",
}

# Keep each family in order. The time may move before the noun in Tamil, but a
# photocopy must not replace an original, or a morning window become evening.
_DOCUMENT = re.compile(
    r"(?P<original>\boriginals?\b|அசல்|அசல[ைுா]|ஒரிஜினல்|மூலப்|असली|मूल(?!्य)|ओरिजिनल)"
    r"|(?P<copy>\b(?:photo)?cop(?:y|ies)\b|\bxerox\b|நகல்|நகல[ைுாி]|ஜெராக்ஸ்|"
    r"(?:छाया|प्रति)लिपि|छायाप्रति|फोटो\s*कॉपी|कॉपी|प्रति(?=\s|।|[.,]|$))"
    r"|(?P<signature>\bsign(?:ed|atures?)?\b|கையெழுத்|கையொப்ப|சைன்|हस्ताक्षर|साइन|दस्तख)",
    re.IGNORECASE,
)
_PERIOD = re.compile(
    r"(?P<morning>(?<![a-z])a\.?m\b|காலை|முற்பகல்|முன்பகல்|सुबह|पूर्वाह्न)"
    r"|(?P<evening>(?<![a-z])p\.?m\b|மாலை|மதியம்|பிற்பகல்|இரவு|दोपहर|शाम|रात|अपराह्न)",
    re.IGNORECASE,
)
# Ignore ordinary English "I am" and abbreviations without a clock value.
_TIME_PREFIX = re.compile(r"\d\s*$")


def document_cues(text):
    return tuple(m.lastgroup for m in _DOCUMENT.finditer(text))


# Compare the actors that are actually named. "Student ID" describes a
# document and can translate to "identity card" with no actor in the line.
_ACTORS = re.compile(
    r"(?P<student>\bstudents?\b(?! (?:id|identity)\b)|மாணவ(?!ர்? அடையாள)|"
    r"छात्र(?! पहचान)|विद्यार्थी(?! पहचान))"
    r"|(?P<office>\boffice\b|அலுவலக|कार्यालय|दफ़्तर|दफ्तर)",
    re.IGNORECASE,
)
_AUTHORIZATION = re.compile(
    r"\bauthori[sz]ation\b|அனுமதி|அங்கீகார|அதிகாரமளி|अनुमति|प्राधिकरण|अधिकार पत्र",
    re.IGNORECASE,
)
_NUMBER = r"(?:__M\d+__|\d+)"
_PLACE = re.compile(
    rf"(?:(?P<window>\b(?:counter|window)\b|சாளரம்|கவுண்டர்|கவுன்டர்|काउंटर|खिड़की)"
    rf"|(?P<room>\broom\b|அறை|कमरा|कक्ष))\s*(?P<number>{_NUMBER})",
    re.IGNORECASE,
)
_MOVE = re.compile(
    rf"\bfrom (?:window|counter) ({_NUMBER}) to (?:window|counter) ({_NUMBER})",
    re.IGNORECASE,
)
_FROM = re.compile(r"^\s*[-–]?\s*(?:இலிருந்து|லிருந்து|இருந்து|से(?=\s|$))")
_TO = re.compile(r"^\s*[-–]?\s*(?:க்கு|ற்கு|இற்கு|(?:पर|को|में)(?=\s|।|[.,]|$))")


def role_review(source, reading):
    """Visible cues only. Surviving digits alone do not preserve direction."""
    issues = []
    if [m.lastgroup for m in _ACTORS.finditer(source)] != [
        m.lastgroup for m in _ACTORS.finditer(reading)
    ]:
        issues.append("Student or office")
    if bool(_AUTHORIZATION.search(source)) != bool(_AUTHORIZATION.search(reading)):
        issues.append("Authorization")

    def places(text):
        return [(bool(m["window"]), m["number"]) for m in _PLACE.finditer(text)]

    if places(source) != places(reading):
        issues.append("Counter or room")
    # A recognized English transfer requires explicit, adjacent from/to
    # markers on the same numbers. Unfamiliar constructions go to review.
    for move in _MOVE.finditer(source):
        stops = [m for m in _PLACE.finditer(reading) if m["window"]]
        if (
            [m["number"] for m in stops] != [move[1], move[2]]
            or not _FROM.match(reading[stops[0].end():])
            or not _TO.match(reading[stops[1].end():])
        ):
            issues.append("Direction of counter change")
            break
    return issues


def time_cues(text):
    return tuple(
        m.lastgroup
        for m in _PERIOD.finditer(text)
        if not m[0].isascii() or _TIME_PREFIX.search(text[: m.start()])
    )
