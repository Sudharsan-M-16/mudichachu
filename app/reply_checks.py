"""Conservative checks on an optional summary. Only the source can supply steps."""

import re

from .domain import months, require
from .qualifiers import NEGATIONS, document_cues, role_review, time_cues

NEGATIVE = re.compile(
    r"\b(?:never|not|no|cannot|without)\b|n['’]t\b|"
    + "|".join(NEGATIONS.values())
    + r"|இல்ல|தேவையற்ற|செய்யாத|அனுப்பாத",
    re.IGNORECASE,
)
RESPONSE = re.compile(
    r"\b(?:will|may|might|could|expect\w*|probably|provisional\w*|tentative\w*|"
    r"should|conditional|optional|until|once|when|promise\w*|contact|notify|tell|"
    r"call|respond|reply|inform|confirm|clarify|show|collect|guarantee\w*|"
    r"approve[ds]?|deny|denied|pending|subject to)\b|['’]ll\b|"
    r"ப்போம்|வேண்ட|அழை|என்றால்|மாறினால்|மட்டும்|எதிர்பார்க்|"
    r"करेंगे|भेजेंगे|देंगे|शायद|उम्मीद|अगर|यदि|बाद|शर्त",
    re.IGNORECASE,
)
# Avoid reading the modal verb in “we may call” as a calendar month.
MAY_DATE = re.compile(
    r"\bMay\b(?=[ ,]+\d)|(?<=\d )May\b|(?<=of )May\b|(?<=th )May\b|(?<=[snr]d )May\b|(?<=st )May\b",
    re.IGNORECASE,
)
MONTHS = {
    word.casefold(): i
    for names in (
        months,
        [
            "ஜனவரி",
            "பிப்ரவரி",
            "மார்ச்",
            "ஏப்ரல்",
            "மே",
            "ஜூன்",
            "ஜூலை",
            "ஆகஸ்ட்",
            "செப்டம்பர்",
            "அக்டோபர்",
            "நவம்பர்",
            "டிசம்பர்",
        ],
        [
            "जनवरी",
            "फरवरी",
            "मार्च",
            "अप्रैल",
            "मई",
            "जून",
            "जुलाई",
            "अगस्त",
            "सितंबर",
            "अक्टूबर",
            "नवंबर",
            "दिसंबर",
        ],
    )
    for i, word in enumerate(names, 1)
}
TOKENS = re.compile(r"[A-Za-z]+|[\u0900-\u0963]+|[\u0b80-\u0bff]+")
# Compare common written counts separately from digits. "कल" can refer to either
# side of today, so a Tamil summary may not choose a direction on its own.
_COUNT_WORDS = {
    word: n
    for vocabulary in (
        "zero one two three four five six seven eight nine ten",
        "பூஜ்யம் ஒன்று இரண்டு மூன்று நான்கு ஐந்து ஆறு ஏழு எட்டு ஒன்பது பத்து",
        "शून्य एक दो तीन चार पाँच छह सात आठ नौ दस",
    )
    for n, word in enumerate(vocabulary.split())
}
_COUNT_WORDS.update({"ஒரு": 1, "ஓர்": 1, "ஒரே": 1, "இரு": 2, "पांच": 5})
_DAYS = {
    "today": 0,
    "இன்று": 0,
    "आज": 0,
    "tomorrow": 1,
    "நாளை": 1,
    "நாளைக்கு": 1,
    "yesterday": -1,
    "நேற்று": -1,
    "कल": None,
}
RESTRICTION = re.compile(
    r"\bonly\b|மட்டும்|மட்டுமே|மாத்திரம்|தான்|केवल|सिर्फ|तभी|(?:^|\s)ही(?=\s|।|$)",
    re.IGNORECASE,
)


def wording_values(text):
    for token in TOKENS.findall(text.casefold()):
        if token in _COUNT_WORDS:
            yield "quantity", _COUNT_WORDS[token]
        elif token in _DAYS:
            yield "relative day", _DAYS[token]


def _counted_documents(text):
    # Two quantities in order can still drift to the same noun. Compare the
    # documents between successive quantities, including written numerals.
    boundaries = [m.end() for m in TOKENS.finditer(text) if m[0].casefold() in _COUNT_WORDS]
    boundaries.extend(m.end() for m in re.finditer(r"\d+", text))
    if len(boundaries) < 2:
        return ()
    groups = []
    start = 0
    for end in sorted(boundaries):
        groups.append(document_cues(text[start:end]))
        start = end
    groups.append(document_cues(text[start:]))
    return tuple(groups)


CURRENCY = re.compile(r"₹|\b(?:inr|rs|rupees?)\b|ரூபா|ரூ\.|रुप[यए]", re.IGNORECASE)
APPROVAL = re.compile(
    r"\b(?:approved|accepted|granted|sanctioned)\b|அங்கீகரி|ஏற்கப்பட்|ஏற்றுக்கொள்ளப்பட்|அனுமதிக்கப்பட்|ஒப்புதல் அளி|(?<!ना)मंजूर|(?<!अ)स्वीकृत|(?<!अ)स्वीकार किया",
    re.IGNORECASE,
)
REJECTION = re.compile(
    r"\b(?:rejected|denied|declined)\b|நிராகரி|மறுக்கப்பட்|अस्वीकृत|नामंजूर",
    re.IGNORECASE,
)
IN_REVIEW = re.compile(
    r"\b(?:under review|being reviewed|awaiting review|pending)\b|பரிசீலனையில்|"
    r"நிலுவையில்|விசாரணையில்|ஆய்வில்|विचाराधीन|समीक्षाधीन|समीक्षा में|लंबित",
    re.IGNORECASE,
)
# A categorical decision should be an explicit statement about this request.
# Receipts, examples and conditional promises must stay open for clarification.
_SUBJECT = (
    r"(?:(?:(?:your|the) )?(?:leave request|leave|application|claim|request|"
    r"reimbursement|refund)(?: has been| is| was)? )?"
)
_DECISIONS = {
    "accepted": re.compile(
        _SUBJECT + r"(?:approved|accepted|granted|sanctioned)|"
        r"(?:(?:உங்கள் )?(?:கோரிக்கை|விண்ணப்பம்) )?(?:ஏற்கப்பட்டது|அங்கீகரிக்கப்பட்டது)|"
        r"(?:(?:आपका )?(?:आवेदन|अनुरोध) )?(?:स्वीकृत|मंजूर)(?: है| हुआ है)?",
        re.IGNORECASE,
    ),
    "rejected": re.compile(
        _SUBJECT + r"(?:rejected|denied|declined)|"
        r"(?:(?:உங்கள் )?(?:கோரிக்கை|விண்ணப்பம்) )?நிராகரிக்கப்பட்டது|"
        r"(?:(?:आपका )?(?:आवेदन|अनुरोध) )?(?:अस्वीकृत|नामंजूर)(?: है| हुआ है)?",
        re.IGNORECASE,
    ),
}


def unsupported_decision(kind, source):
    pattern = _DECISIONS.get(kind)
    return bool(pattern and not pattern.fullmatch(source.strip().rstrip(".!।")))


CONDITION = re.compile(
    r"\b(?:if|unless|only when|provided that|subject to|in case)\b|ஆனால்|எனில்|என்றால்|ினால்|த்தால்|ட்டால்|ந்தால்|பட்சத்தில்|यदि|अगर|शर्त",
    re.IGNORECASE,
)
UNCERTAIN = re.compile(
    r"\b(?:may|might|perhaps|estimate[d]?|tentative\w*|probably|likely|hope|expect\w*)\b|லாம்|வாய்ப்ப|எதிர்பார்|சாத்திய|தோராய|शायद|उम्मीद|संभव",
    re.IGNORECASE,
)
BEFORE = re.compile(r"\bbefore\b|முன்|पहले", re.IGNORECASE)
AFTER = re.compile(r"\bafter\b|பிறகு|பின்|बाद", re.IGNORECASE)


def named_months(text):
    names = []
    for m in TOKENS.finditer(text):
        word = m[0].casefold()
        if word == "may" and not MAY_DATE.match(text, m.start()):
            continue
        if word in MONTHS:
            names.append(MONTHS[word])
    return names


def arrival_from_source(source, tamil):
    """A complete, standalone arrival directive with a missing day period only.

    Generate the whole reading aid deterministically. Never patch a fragment in
    a longer summary or infer whether an unqualified number means AM or PM.
    """
    arrival = re.fullmatch(
        r"(?:please )?(?:come|arrive|be here) at "
        r"((0?[1-9]|1[0-2])(?::([0-5][0-9]))? ?[ap]m)\.?",
        source.strip(),
        re.IGNORECASE | re.ASCII,
    )
    short = re.fullmatch(
        r"([0-9]{1,2}(?::[0-9]{2})?) மணிக்கு (?:வரவும்|வாங்க|வாருங்கள்)\.?",
        tamil.strip(),
    )
    if arrival and short and short[1] == arrival[1][:-2].strip():
        return f"{arrival[1]} மணிக்கு வரவும்."
    return None


def verify_summary(source, tamil):
    """Fail closed on detectable omissions. Checks do not prove semantic equivalence."""

    def check(test, field):
        require(test, "translation", field)

    check(re.search(r"[\u0b80-\u0bff]", tamil), "tamil")
    check(
        not re.search(
            r"[\x00-\x09\x0b-\x1f\x7f\u200b\u202a-\u202e\u2066-\u2069]", tamil
        ),
        "format",
    )
    numbers = r"\d+(?:[.,:/-]\d+)*"
    check(re.findall(numbers, source) == re.findall(numbers, tamil), "missing_number")
    check(
        list(wording_values(source)) == list(wording_values(tamil)), "check_word_values"
    )
    documents = document_cues(source)
    check(documents == document_cues(tamil), "check_document")
    if len(documents) > 1:
        check(_counted_documents(source) == _counted_documents(tamil), "check_quantities")
    check(not role_review(source, tamil), "check_actor_or_location")
    check(time_cues(source) == time_cues(tamil), "check_clock")
    check(named_months(source) == named_months(tamil), "check_month")
    # These cues have to survive in the explanation, even for a one-line reply.
    for field, pattern in [
        ("negation", NEGATIVE),
        ("currency", CURRENCY),
        ("condition", CONDITION),
        ("restriction", RESTRICTION),
        ("approval", APPROVAL),
        ("rejection", REJECTION),
        ("review", IN_REVIEW),
        ("before", BEFORE),
        ("after", AFTER),
    ]:
        check(
            bool(pattern.search(source)) == bool(pattern.search(tamil)),
            "check_" + field,
        )
    check(
        bool(UNCERTAIN.search(MAY_DATE.sub("", source)))
        == bool(UNCERTAIN.search(MAY_DATE.sub("", tamil))),
        "check_estimate",
    )
