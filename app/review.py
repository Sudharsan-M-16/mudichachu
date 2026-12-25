import re
from datetime import date, datetime

from .domain import (
    Caption,
    Fact,
    Patch,
    amount,
    check,
    clean_date,
    decorate,
    diagnostic,
    fill,
    paise,
    quoted_amount,
    require,
    scan,
    verify,
)
from .fixtures import requests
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


async def propose(fs, src, b, provider, workflow):
    spoken = src["kind"] == "spoken"
    if spoken:
        patch = Patch.model_validate(
            await provider.chat("correct", {"facts": fs, "sources": [src]})
        )
        if patch.question or not patch.changes:
            return None
        c = patch.changes[0]
        require(c.source_id == src["id"], "evidence", "changes.source_id")
        require(src["text"].count(c.quote) == 1, "evidence", "changes.quote")
        key, quote = c.fact_id, c.quote
    else:
        key, quote = b["fact_id"], src["text"]
    matches = [f for f in fs if f["id"] == key]
    require(len(matches) == 1, "semantic", "changes.fact_id")
    old = matches[0]
    if spoken:
        cues = {
            "request_date": "requested|request date|கேட்ட",
            "application_deadline": "deadline|கடைசி",
            "amount": r"\b(?:amount|claim|thogai|thokai)\b|தொகை",
        }
        found = [
            r
            for r, pattern in cues.items()
            if re.search(pattern, src["text"], re.IGNORECASE)
        ]
        remainder = src["text"].replace(quote, "")
        if (
            found != [old["role"]]
            or scan(remainder)
            or re.search(
                r"\b(?:not|never|don['’]?t|cancel|vendam|vendaam|illa|illai|instead|or)\b|வேண்டாம்|இல்லை|அல்லது|அடுத்த",
                remainder,
                re.IGNORECASE,
            )
        ):
            return None
    value, retained = parsed(old, quote)
    require(value != old["value"])
    if spoken:
        proposed = paise(c.value) if old["kind"] == "amount" else c.value
        require(proposed == value, "evidence", "changes.value")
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


async def explain(s, fs, provider, current):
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
            subject, ask, ta = requests[s["workflow"]]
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
    s.update(caption=caption, notice="Offline example · text only")
    if provider.live and current():
        try:
            s.update(
                audio=await provider.speak(caption),
                notice="AI explanation · check meaning against English",
            )
        except (*INVALID, Unavailable) as error:
            s["diagnostic"] = {
                "stage": "tts",
                "category": "provider"
                if isinstance(error, Unavailable)
                else "malformed",
                "field": "audios",
            }
            s["notice"] = "Tamil text only. Audio unavailable."
