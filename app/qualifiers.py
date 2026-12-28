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


def time_cues(text):
    return tuple(
        m.lastgroup
        for m in _PERIOD.finditer(text)
        if not m[0].isascii() or _TIME_PREFIX.search(text[: m.start()])
    )
