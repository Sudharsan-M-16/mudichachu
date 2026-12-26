"""Dictate drafts an outgoing reply. It never interprets somebody else's note."""

import json
import re

from .domain import require

MODEL = "dictate-v1-2026-11-04"
LANGUAGES = frozenset(("en-IN", "ta-IN", "hi-IN"))
UNSAFE = re.compile(r"[\x00-\x09\x0b-\x1f\x7f\u200b\u202a-\u202e\u2066-\u2069]")


def options(language):
    require(language in LANGUAGES)
    return {
        "model": MODEL,
        "language_code": language,
        "mode": "codemix",
        "style": json.dumps(
            {
                "preset": "light",
                "rules": "Preserve all spoken words, names, numbers and conditions. "
                "Use one complete sentence per line. No bullets or headings.",
            }
        ),
    }


def words(text):
    # Allow sentence stops and spacing at word boundaries. Keep currency,
    # decimals, case-sensitive identifiers, question marks and negatives.
    return re.sub(r"[.।](?=\s|$)", "", text).split()


def compare(result, language):
    require(result.get("model") == MODEL and result.get("language_code") == language)
    usage = result.get("usage")
    if usage is not None:
        require(isinstance(usage, dict))
        seconds = usage.get("audio_duration_s")
        require(type(seconds) in (int, float) and 0 < seconds <= 20.1)
    raw, formatted = result["transcript"], result["text"]
    for passage in [raw, formatted]:
        require(
            type(passage) is str
            and passage.strip()
            and len(passage) <= 1200
            and not UNSAFE.search(passage)
        )
    candidate = ""
    if (
        "degraded" in result
        and result["degraded"] is None
        and result.get("corrections") == []
    ):
        heard, clean = words(raw), words(formatted)
        if (
            len(heard) == len(clean)
            and len(formatted.splitlines()) <= 12
            and all(
                a == b
                or a.isascii()
                and a.islower()
                and b == a.capitalize()
                and a.isalpha()
                for a, b in zip(heard, clean, strict=True)
            )
        ):
            candidate = formatted
    return {"engine": "Dictate", "transcript": raw, "candidate": candidate}
