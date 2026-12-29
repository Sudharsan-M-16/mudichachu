"""Mayura translation contract with strict placeholder masking and Hindi support."""

import re
import unicodedata
from typing import Any

from .domain import VALUE, explicit_value, frames, require
from .qualifiers import NEGATIONS, document_cues, role_review, time_cues
from .reply_checks import (
    AFTER,
    APPROVAL,
    BEFORE,
    CONDITION,
    IN_REVIEW,
    MAY_DATE,
    REJECTION,
    RESTRICTION,
    UNCERTAIN,
    named_months,
    wording_values,
)

SUPPORTED_LANGS = (
    "ta-IN",
    "hi-IN",
    "en-IN",
    "bn-IN",
    "gu-IN",
    "kn-IN",
    "ml-IN",
    "mr-IN",
    "od-IN",
    "pa-IN",
    "te-IN",
)
MODES = ("formal", "modern-colloquial", "classic-colloquial", "code-mixed")

TOKEN_PATTERN = re.compile(r"__M(\d+)__")
COUNT_WORD = (
    r"(?:zero|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|"
    r"thirteen|fourteen|fifteen|sixteen|seventeen|eighteen|nineteen|twenty|thirty|"
    r"forty|fifty|sixty|seventy|eighty|ninety|hundred|thousand|lakh|crore|dozen)"
)
COUNT_PATTERN = rf"\b{COUNT_WORD}(?:[ -]{COUNT_WORD})*\b"
PROTECTED_SPAN = re.compile(
    r"(?:₹\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|"
    r"\b(?:INR|Rs\.?)\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|"
    r"\b\d{4}-\d{2}-\d{2}\b|"
    r"\b\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b|"
    r"\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b|"
    r"\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|"
    r"\d+(?:[.,:/-]\d+)*|" + COUNT_PATTERN + ")",
    re.IGNORECASE,
)

HINDI_SCAN = re.compile(
    r"[०-९]|रुपये|रुपया|कल|आज|परसों|सोमवार|मंगलवार|बुधवार|गुरुवार|शुक्रवार|शनिवार|रविवार|"
    r"जनवरी|फ़रवरी|फरवरी|मार्च|अप्रैल|मई|जून|जुलाई|अगस्त|सितंबर|अक्टूबर|नवंबर|दिसंबर|"
    r"एक|दो|तीन|चार|पाँच|पांच|छह|सात|आठ|नौ|दस|सौ|हज़ार|हजार|लाख|करोड़"
)

SCRIPT_RANGES = {
    "ta-IN": re.compile(r"[\u0B80-\u0BFF]"),
    "hi-IN": re.compile(r"[\u0900-\u097F]"),
    "en-IN": re.compile(r"[A-Za-z]"),
    "bn-IN": re.compile(r"[\u0980-\u09ff]"),
    "gu-IN": re.compile(r"[\u0a80-\u0aff]"),
    "kn-IN": re.compile(r"[\u0c80-\u0cff]"),
    "ml-IN": re.compile(r"[\u0d00-\u0d7f]"),
    "mr-IN": re.compile(r"[\u0900-\u097f]"),
    "od-IN": re.compile(r"[\u0b00-\u0b7f]"),
    "pa-IN": re.compile(r"[\u0a00-\u0a7f]"),
    "te-IN": re.compile(r"[\u0c00-\u0c7f]"),
}


NEGATIVE_SOURCE = re.compile(
    r"\b(?:not|never|no|without|cannot)\b|n['’]t\b", re.IGNORECASE
)
CONDITIONS = re.compile(
    r"\b(?:if|unless|except|provided that|subject to|only|otherwise|once|until|"
    r"as long as|in case|on receipt|pending approval|depending on)\b",
    re.IGNORECASE,
)
RELATIVE_DAY = re.compile(
    r"\b(?:today|tomorrow|yesterday|next week|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b|"
    r"நாளை|இன்று|நேற்று|கிழமை|(?:^|\s)(?:आज|कल|परसों|सोमवार|मंगलवार|बुधवार|"
    r"गुरुवार|शुक्रवार|शनिवार|रविवार)(?=$|[।.,!?\s])",
    re.IGNORECASE,
)


def check_meaning(masked, output, language):
    """Compare visible prose only. Kept names and locked dates are not status evidence."""
    if language not in NEGATIONS:
        return
    require(
        not RELATIVE_DAY.search(output)
        and named_months(masked) == named_months(output),
        "date",
        "translated_text",
    )
    require(
        not CONDITION.search(output) and not RESTRICTION.search(output),
        "condition",
        "translated_text",
    )
    for cue in (BEFORE, AFTER):
        require(
            bool(cue.search(masked)) == bool(cue.search(output)),
            "time",
            "translated_text",
        )
    for cue in (APPROVAL, REJECTION, IN_REVIEW, UNCERTAIN):
        require(
            bool(cue.search(MAY_DATE.sub("", masked))) == bool(cue.search(output)),
            "decision",
            "translated_text",
        )


# A polarity comparison on the whole text cannot locate a negation inside it.
# Withhold multi-clause negatives before dispatch instead of returning one
# translated instruction which might have the right words in the wrong order.
CLAUSE_BREAK = re.compile(
    r"[\n\r;:!?।]|[.,](?!\d)|\b(?:or|and|but|then|however|instead|yet)\b", re.IGNORECASE
)
INVISIBLE = re.compile(
    r"[\x00-\x09\x0b-\x1f\x7f\u200b\u200e\u200f\u2028-\u202e\u2060-\u2069\ufeff]"
)
COUNT_WORDS = {
    "hi-IN": {
        "शून्य",
        "दो",
        "तीन",
        "चार",
        "पाँच",
        "पांच",
        "छह",
        "छः",
        "सात",
        "आठ",
        "नौ",
        "दस",
        "सौ",
        "हज़ार",
        "हजार",
        "लाख",
        "करोड़",
    },
    "ta-IN": {
        "பூஜ்யம்",
        "இரண்டு",
        "மூன்று",
        "நான்கு",
        "ஐந்து",
        "ஆறு",
        "ஏழு",
        "எட்டு",
        "ஒன்பது",
        "பத்து",
        "நூறு",
        "ஆயிரம்",
        "லட்சம்",
        "கோடி",
    },
}


def single_negative(text):
    # "Not yet" can describe a pending action. A standalone conjunction
    # ("do not pay, yet ...") still separates instructions.
    clause = re.sub(r"\bnot yet\b", "not", text, flags=re.IGNORECASE)
    return (
        not CLAUSE_BREAK.search(clause.strip().rstrip(".!?।"))
        and len(NEGATIVE_SOURCE.findall(text)) == 1
    )


def check_polarity(source, translation, language):
    """Withhold risky translations. A script or polarity check cannot prove meaning."""
    negative = bool(NEGATIVE_SOURCE.search(source))
    require(not CONDITIONS.search(source), "condition", "input")
    if language in NEGATIONS:
        require(
            negative == bool(re.search(NEGATIONS[language], translation)),
            "polarity",
            "translated_text",
        )
        if negative:
            body = translation.strip().rstrip(".!?।")
            pending = r"இன்னும்|இதுவரை" if language == "ta-IN" else r"अभी तक|अब तक"
            if re.search(r"\bnot yet\b", source, re.IGNORECASE):
                require(re.search(pending, body), "time", "translated_text")
            require(
                not CLAUSE_BREAK.search(body)
                and not re.search(
                    r"ஆனால்|மற்றும்|அல்லது|लेकिन|परंतु|अथवा|(?:^|\s)(?:और|या)\s", body
                ),
                "polarity",
                "translated_text",
            )
    else:
        require(not negative, "polarity", "input")


def scan_multilingual(text: str) -> bool:
    """Detect unprotected Hindi date, month, weekday or currency cues."""
    return bool(HINDI_SCAN.search(text or ""))


# A model may remove a marker. Avoid placing movable tokens in the first
# place when the source has a complete, role-labelled line or terminal time.
LABELLED = re.compile(
    r"(?:internship (?:application )?deadline|deadline|application fee|fee|claim amount|request date)\s*:\s*(.+)",
    re.IGNORECASE,
)
CLOCK = re.compile(r"\b(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b", re.IGNORECASE)


def locked_sentence(line):
    """Keep server-rendered sentences together so a date cannot acquire a new role."""
    for role, (pattern, _) in frames.items():
        left, right = pattern.split("{}")
        if line.startswith(left) and line.endswith(right):
            raw = line[len(left) : len(line) - len(right)]
            return bool(VALUE.fullmatch(raw)) and (
                isinstance(explicit_value(raw), int) == (role == "amount")
            )
    return False


# These cues are for the reader. Presence of vocabulary is never proof of meaning.
REVIEW_WORDS = (
    ("Original", r"originals?", r"அசல்|ஒரிஜினல்|மூலப்", r"असली|मूल(?!्य)|ओरिजिनल"),
    (
        "Copy",
        r"(?:photo)?cop(?:y|ies)|xerox",
        r"நகல|ஜெராக்ஸ்",
        r"कॉपी|प्रतिलिपि|छायाप्रति|प्रति(?=\s|।|[.,]|$)",
    ),
    (
        "ID",
        r"(?:student )?(?:ID|identity)(?: card)?",
        r"அடையாள|ஐடி|ஐ\.டி|\bID\b",
        r"पहचान|आईडी|आइडी|\bID\b",
    ),
    (
        "Signature",
        r"sign(?:ed|ing|atures?)?",
        r"கையெழுத்|கையொப்ப|சைன்",
        r"हस्ताक्षर|साइन|दस्तख",
    ),
    (
        "Form",
        r"forms?|applications?(?!\s+forms?\b)",
        r"படிவ|விண்ணப்ப|ஃபார்ம்",
        r"फॉर्म|फ़ॉर्म|फार्म|प्रपत्र|आवेदन",
    ),
    ("Receipt", r"receipts?", r"ரசீ|இரசீ", r"रसीद"),
    ("Certificate", r"certificates?", r"சான்றி|சர்டி", r"प्रमाण|सर्टिफि"),
    ("Letter", r"letters?", r"கடித", r"(?<!\S)पत्र(?:ों)?(?=\s|।|[.,]|$)"),
    ("Photo", r"photo(?:graph)?s?", r"புகைப்பட|போட்டோ", r"फ़?ोटो(?!\s*कॉपी)|तस्वीर"),
    ("Invoice", r"invoices?|bills?", r"விலைப்பட்டிய|பில்|இன்வாய்ஸ்", r"बिल|चालान|इनवॉइस"),
    (
        "Payment",
        r"fees?|payments?|pay|paid|charges?",
        r"கட்டண|செலுத்த|பணம்",
        r"शुल्क|भुगतान|फ़?ीस",
    ),
)


def review_terms(source, translated, target):
    if target not in ("hi-IN", "ta-IN"):
        return []
    fields = role_review(source, translated)
    # In these compounds, पत्र is part of the document name, not an
    # additional letter. Leave the actual candidate unchanged for comparison.
    wording = re.sub(r"(पहचान|प्रमाण|आवेदन)[\s-]+पत्र", r"\1पत्र", translated)
    for label, term, tamil, hindi in REVIEW_WORDS:
        english = re.compile(r"\b(?:" + term + r")\b", re.IGNORECASE)
        found = english.search(source)
        localized = re.search(
            tamil if target == "ta-IN" else hindi, wording, re.IGNORECASE
        )
        if found and not localized:
            fields.append(found[0])
        elif not found and (localized or english.search(wording)):
            fields.append(label)
    if not fields and document_cues(source) != document_cues(translated):
        fields.append("Original, copy or signature")
    if not fields and len(TOKEN_PATTERN.findall(source)) > 1:
        # Intact marker order alone cannot protect "one original, two copies"
        # when both numbers have been moved before the first document.
        def groups(value):
            return [document_cues(part) for part in TOKEN_PATTERN.split(value)[::2]]

        if groups(source) != groups(translated):
            fields.append("Numbers and documents")
    if time_cues(source) != time_cues(translated):
        fields.append("Time of day")
    return fields


def translation_parts(source):
    require(
        not TOKEN_PATTERN.search(source) and not re.search(r"\d/\d", source),
        "ambiguous",
        "input",
    )
    for match in VALUE.finditer(source):
        explicit_value(match[0])
    for t in CLOCK.finditer(source):
        require(1 <= int(t[1]) <= 12 and int(t[2] or 0) < 60, "time", "input")
    locked, prose = [], []
    for line in source.splitlines():
        label = LABELLED.fullmatch(line.strip())
        if (label and VALUE.fullmatch(label[1])) or locked_sentence(line.strip()):
            locked.append(line.strip())
        else:
            prose.append(line)
    text = "\n".join(prose).strip()
    require(text, "missing_prose", "input")
    tail = re.search(r"\s((?:by|before|until|on) (.+?))\.?$", text, re.IGNORECASE)
    if tail:
        parts = re.split(r" on ", tail[2], maxsplit=1, flags=re.IGNORECASE)
        if (len(parts) == 1 or CLOCK.fullmatch(parts[0])) and (
            CLOCK.fullmatch(parts[-1])
            or (
                VALUE.fullmatch(parts[-1])
                and isinstance(explicit_value(parts[-1]), str)
            )
        ):
            locked.append(tail[1])
            text = text[: tail.start()].rstrip(" .") + "."
    return text, locked


def mask_protected(text: str, keep=None) -> tuple[str, list[str]]:
    """Replace explicit names and numerical spans in source order. Fail on partial selections."""
    require(not TOKEN_PATTERN.search(text), "reserved_marker", "input")
    spans = [m.span() for m in PROTECTED_SPAN.finditer(text)]
    if keep is not None:
        require(isinstance(keep, list) and len(keep) <= 4, "names", "keep")
        for name in keep:
            require(
                isinstance(name, str)
                and 2 <= len(name) <= 80
                and name == name.strip()
                and name[0].isalpha()
                and not NEGATIVE_SOURCE.search(name)
                and all(
                    unicodedata.category(c)[0] in "LM" or c in " .’-'" for c in name
                ),
                "names",
                "keep",
            )
            matches = list(re.finditer(re.escape(name), text, re.IGNORECASE))
            require(matches, "names", "keep")
            for match in matches:
                start, end = match.span()
                require(
                    (not start or not text[start - 1].isalnum())
                    and (end == len(text) or not text[end].isalnum()),
                    "names",
                    "keep",
                )
                spans.append((start, end))
    parts, values = [], []
    cursor = 0
    for start, end in sorted(spans):
        require(start >= cursor, "overlap", "keep")
        parts.extend((text[cursor:start], f"__M{len(values)}__"))
        values.append(text[start:end])
        cursor = end
    parts.append(text[cursor:])
    return "".join(parts), values


def unmask_and_verify(translated: str, values: list[str], target_lang: str) -> str:
    """Restore markers only when every marker appears exactly once with no invented digits."""
    require(
        isinstance(translated, str) and translated.strip(),
        "malformed",
        "translated_text",
    )
    require(target_lang in SUPPORTED_LANGS, "schema", "target_language_code")
    found = TOKEN_PATTERN.findall(translated)
    expected = [str(i) for i in range(len(values))]
    require(
        found == expected,
        "placeholder_mismatch",
        "translated_text",
    )
    residual = TOKEN_PATTERN.sub("", translated)
    require(
        not INVISIBLE.search(residual)
        and not re.search(r"\d|₹|\b(?:INR|Rs)\b|__\s*m", residual, re.IGNORECASE)
        and not re.search(COUNT_PATTERN, residual, re.IGNORECASE)
        and not any(c.isnumeric() for c in residual)
        and not any(kind == "quantity" for kind, _ in wording_values(residual))
        and not COUNT_WORDS.get(target_lang, set()).intersection(
            re.split(r"[\s,;:!?।.()]+", residual)
        ),
        "invented_quantity",
        "translated_text",
    )
    require(
        any(c.isalpha() and SCRIPT_RANGES[target_lang].fullmatch(c) for c in residual),
        "wrong_script",
        "translated_text",
    )
    output = translated
    for idx, val in enumerate(values):
        output = output.replace(f"__M{idx}__", val)
    return output


def confirmed_facts_only(facts: list[dict[str, Any]], lang: str = "ta-IN") -> str:
    """Deterministic facts-only fallback when explanation or translation fails."""
    lines = []
    for f in facts:
        shown = f.get("shown") or str(f.get("value", ""))
        role = f.get("role", "other")
        if lang == "hi-IN":
            template = {
                "request_date": f"{shown} को बोनाफाइड सर्टिफिकेट के लिए अनुरोध किया गया।",
                "application_deadline": f"इंटर्नशिप आवेदन की अंतिम तिथि {shown} है।",
                "amount": f"{shown} का रीइंबर्समेंट दावा जमा किया गया।",
            }.get(role, f"{f.get('label', 'विवरण')}: {shown}.")
        elif lang == "en-IN":
            template = f.get("line") or f"{f.get('label', 'Detail')}: {shown}."
        else:
            template = f.get("ta") or f"{f.get('label', 'விவரம்')}: {shown}."
        lines.append(template)
    return "\n".join(lines)


class Mayura:
    """Adapter for Sarvam Mayura (/translate, model mayura:v1)."""

    def __init__(self, sender):
        self.sender = sender

    async def translate(
        self,
        text: str,
        *,
        keep: list[str] | None = None,
        source_lang: str = "en-IN",
        target_lang: str = "ta-IN",
        mode: str = "modern-colloquial",
    ) -> dict[str, Any]:
        require(
            source_lang in (*SUPPORTED_LANGS, "auto"), "schema", "source_language_code"
        )
        require(
            target_lang in SUPPORTED_LANGS and source_lang != target_lang,
            "schema",
            "target_language_code",
        )
        require(mode in MODES, "schema", "mode")
        require(
            isinstance(text, str) and 0 < len(text.strip()) <= 1000, "size", "input"
        )

        require(not INVISIBLE.search(text), "control", "input")
        require(not CONDITIONS.search(text), "condition", "input")
        require(
            not NEGATIVE_SOURCE.search(text)
            or (target_lang in NEGATIONS and single_negative(text)),
            "polarity",
            "input",
        )
        prose, locked = translation_parts(text.strip())
        masked, values = mask_protected(prose, keep)
        # The application calls this route with an English source contract.
        # Permit explicitly masked names, never relabel visible Indic prose as English.
        if source_lang == "en-IN":
            require(not RELATIVE_DAY.search(masked), "date", "input")
            letters = [c for c in TOKEN_PATTERN.sub("", masked) if c.isalpha()]
            require(
                letters
                and all(unicodedata.name(c, "").startswith("LATIN ") for c in letters),
                "source_language",
                "input",
            )
        require(len(masked) <= 1000, "size", "input")

        payload = {
            "input": masked,
            "source_language_code": source_lang,
            "target_language_code": target_lang,
            "model": "mayura:v1",
            "mode": mode,
            "numerals_format": "international",
        }
        if mode in ("modern-colloquial", "classic-colloquial") and target_lang in (
            "ta-IN",
            "hi-IN",
        ):
            payload["output_script"] = "spoken-form-in-native"

        raw = await self.sender.send(
            "translate",
            "/translate",
            operation="mayura_translate",
            json=payload,
        )
        require(
            isinstance(raw, dict) and isinstance(raw.get("translated_text"), str),
            "schema",
            "translated_text",
        )
        require(
            raw.get("source_language_code", source_lang) == source_lang
            or source_lang == "auto",
            "schema",
            "source_language_code",
        )
        require(len(raw["translated_text"]) <= 2500, "size", "translated_text")
        verified = unmask_and_verify(raw["translated_text"], values, target_lang)
        if source_lang == "en-IN":
            check_polarity(masked, raw["translated_text"], target_lang)
            check_meaning(masked, raw["translated_text"], target_lang)
        return {
            "request_id": str(raw.get("request_id", ""))[:80],
            "source_language_code": str(raw.get("source_language_code", source_lang))[
                :16
            ],
            "target_language_code": target_lang,
            "mode": mode,
            "text": verified,
            "locked": locked,
            "review_words": review_terms(masked, raw["translated_text"], target_lang),
            "protected_count": len(values) + len(locked),
        }
