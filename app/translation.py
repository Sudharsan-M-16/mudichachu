"""Mayura translation contract with strict placeholder masking and Hindi support."""

import re
from typing import Any

from .domain import VALUE, explicit_value, require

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
PROTECTED_SPAN = re.compile(
    r"(?:₹\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|"
    r"\b(?:INR|Rs\.?)\s*(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{1,2})?|"
    r"\b\d{4}-\d{2}-\d{2}\b|"
    r"\b\d{1,2}(?:st|nd|rd|th)?\s+(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{4}\b|"
    r"\b(?:January|February|March|April|May|June|July|August|September|October|November|December)\s+\d{1,2}(?:st|nd|rd|th)?,?\s+\d{4}\b|"
    r"\b\d{1,2}(?::\d{2})?\s*(?:am|pm)\b|"
    r"\d+(?:[.,:/-]\d+)*)",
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


NEGATIONS = {
    "ta-IN": r"வேண்டா|இல்லை|கூடா|முடியா|மாட்ட|தேவையில்லை|ாதீ|ாமல்|க்காத|யாத",
    "hi-IN": r"नहीं|मत|नही|न करें|ना करें|बिना",
}
NEGATIVE_SOURCE = re.compile(
    r"\b(?:not|never|no|without|cannot)\b|n['’]t\b", re.IGNORECASE
)
CONDITIONS = re.compile(r"\b(?:unless|except|only if|provided that)\b", re.IGNORECASE)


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
        if label and VALUE.fullmatch(label[1]):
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


def mask_protected(text: str) -> tuple[str, list[str]]:
    """Replace dates, times, amounts and digits with opaque round-trip markers."""
    require(not TOKEN_PATTERN.search(text), "reserved_marker", "input")
    values: list[str] = []

    def repl(match: re.Match[str]) -> str:
        idx = len(values)
        values.append(match.group(0))
        return f"__M{idx}__"

    return PROTECTED_SPAN.sub(repl, text), values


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
        not re.search(
            r"\d|₹|\b(?:INR|Rs)\b|[\x00-\x09\x0b-\x1f\u202a-\u202e\u2066-\u2069]",
            residual,
        ),
        "invented_quantity",
        "translated_text",
    )
    require(
        bool(SCRIPT_RANGES[target_lang].search(residual)),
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

        require(not CONDITIONS.search(text), "condition", "input")
        require(
            not NEGATIVE_SOURCE.search(text) or target_lang in NEGATIONS,
            "polarity",
            "input",
        )
        prose, locked = translation_parts(text.strip())
        masked, values = mask_protected(prose)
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
            check_polarity(text, verified, target_lang)
        return {
            "request_id": str(raw.get("request_id", ""))[:80],
            "source_language_code": str(raw.get("source_language_code", source_lang))[
                :16
            ],
            "target_language_code": target_lang,
            "mode": mode,
            "text": verified,
            "locked": locked,
            "protected_count": len(values) + len(locked),
        }
