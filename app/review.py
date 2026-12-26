import re
from datetime import date, datetime

from .domain import (
    Caption,
    Fact,
    amount,
    check,
    clean_date,
    decorate,
    diagnostic,
    fill,
    quoted_amount,
    require,
    verify,
)
from .fixtures import example_wording
from .provider import Unavailable

INVALID = (ValueError, TypeError, IndexError, KeyError, RecursionError)


def parsed(old, quote):
    if old["kind"] == "amount":
        return (
            quoted_amount(quote) if old["role"] == "amount" else amount(quote)
        ), False
    quote = clean_date(quote)
    year = date.fromisoformat(old["value"]).year
    for fmt in ("%Y-%m-%d", "%B %d, %Y", "%B %d %Y", "%d %B %Y", "%B %d", "%d %B"):
        retained = "%Y" not in fmt
        try:
            d = datetime.strptime(
                quote + (" " + str(year) if retained else ""),
                fmt + (" %Y" if retained else ""),
            )
            return d.date().isoformat(), retained
        except ValueError:
            continue
    raise ValueError()


ROLES = {
    "application_deadline": r"(?:(?:internship )?(?:application )?deadline|கடைசி தேதி)",
    "request_date": r"(?:(?:certificate )?request date|கேட்ட தேதி)",
    "amount": r"(?:(?:claim )?amount|thogai|thokai|தொகை)",
}


def spoken_value(text):
    """Require a whole affirmative instruction. parsed() checks the entire value."""
    for role, cue in ROLES.items():
        match = re.fullmatch(
            rf"(?:(?:please )?(?:change|move|update) (?:the )?{cue} to (.+?)|"
            rf"{cue}(?:[- ](?:ah?|ஐ))? (.+?)(?:[- ](?:ku|க்கு)| nu| ஆக)? (?:maathunga|mathunga|மாற்றவும்|மாத்துங்க|please))[.]?",
            text.strip(),
            re.IGNORECASE,
        )
        if match:
            quote = match[1] or match[2]
            if re.search(
                r"\b(?:not|or|and|never|instead|vendam)\b|வேண்டாம்|அல்லது",
                quote,
                re.IGNORECASE,
            ):
                return None
            return role, quote
    return None


def propose(fs, src, b, workflow):
    spoken = src["kind"] == "spoken"
    if spoken:
        result = spoken_value(src["text"])
        if not result:
            return None
        role, quote = result
        matches = [f for f in fs if f["role"] == role]
        if len(matches) != 1:
            return None
        key = matches[0]["id"]
    else:
        key, quote = b["fact_id"], src["text"]
        matches = [f for f in fs if f["id"] == key]
        require(len(matches) == 1, "semantic", "changes.fact_id")
    old = matches[0]
    value, retained = parsed(old, quote)
    require(value != old["value"])
    f = Fact(
        role=old["role"],
        kind=old["kind"],
        label=old["label"],
        quote=quote,
        value=value,
        source_id=src["id"],
    )
    if not retained:
        verify(f, src["text"], workflow)
    return {"new": decorate(f, key), "old": old, "retained": retained, "spoken": spoken}


async def explain(s, fs, provider):
    require(not s["issues"] and not s["warning"] and s["attempts"] < 2)
    if s["caption"]:
        return
    masked = check(s["subject"], s["body"], fs)[2]
    try:
        if provider.live:
            o = await provider.chat(
                "explain",
                {
                    "subject": s["subject"],
                    "body": masked,
                    "required_lines": [
                        line for line in masked.splitlines() if line.startswith("{{")
                    ],
                },
            )
        else:
            subject, ask, ta = example_wording(s)
            require(
                s["subject"] == subject and s["body"] == s["original"] and ask in masked
            )
            o = {"text": "\n".join([ta] + [f["token"] for f in fs])}
        text = Caption.model_validate(o).text
        require(re.search("[஀-௿]", text))
        caption = fill(text, fs, "ta")
        require(len(caption) <= 400)
    except INVALID as error:
        s["diagnostic"] = diagnostic("explain", error, "text")
        s["diagnostic"]["field"] = "text"
        s["attempts"] += 1
        s["notice"] = "Explanation unavailable. Retry once or review in English."
        if s["attempts"] == 2:
            s["notice"] = "Confirmed facts only. Full Tamil explanation unavailable."
            s["caption"] = "\n".join(f["ta"] for f in fs)
        return
    s.update(
        caption=caption,
        notice="AI explanation · check meaning against English"
        if provider.live
        else "Offline example · text only",
    )


async def listen(s, provider):
    require(
        provider.live
        and s["caption"]
        and s["attempts"] < 2
        and not s.get("synthesized")
    )
    s["synthesized"] = True
    try:
        s.update(
            audio=await provider.speak(s["caption"]),
            notice="AI explanation · check meaning against English",
        )
    except (*INVALID, Unavailable) as error:
        s["diagnostic"] = {
            "stage": "tts",
            "category": "provider" if isinstance(error, Unavailable) else "malformed",
            "field": "audios",
        }
        s["notice"] = "Tamil text only. Audio unavailable."
