"""Conservative checks on an optional summary. Only the source can supply steps."""

import re

from .domain import months, require
from .translation import NEGATIONS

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
CURRENCY = re.compile(r"₹|\b(?:inr|rs|rupees?)\b|ரூபா|ரூ\.|रुप[यए]", re.IGNORECASE)
APPROVAL = re.compile(
    r"\b(?:approved|accepted|granted|sanctioned)\b|அங்கீகரி|ஏற்கப்பட்|அனுமதிக்கப்பட்|ஒப்புதல் அளி|मंजूर|स्वीकृत",
    re.IGNORECASE,
)
CONDITION = re.compile(
    r"\b(?:if|unless|only when|provided that|subject to|in case)\b|ஆனால்|எனில்|என்றால்|ினால்|த்தால்|ட்டால்|பட்சத்தில்|यदि|अगर|शर्त",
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
    check(named_months(source) == named_months(tamil), "check_month")
    # These cues have to survive in the explanation, even for a one-line reply.
    for field, pattern in [
        ("negation", NEGATIVE),
        ("currency", CURRENCY),
        ("condition", CONDITION),
        ("approval", APPROVAL),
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
