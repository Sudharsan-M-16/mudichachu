"""Evidence alignment and per-request, content-free inference diagnostics."""

import re
import time
from contextvars import ContextVar
from typing import Literal

from pydantic import Field, ValidationError

from .domain import Strict, Violation, require

_active = ContextVar("task_diagnostic", default=None)


def observe_http(status):
    if (d := _active.get()) is not None:
        d["http"] = status


def observe_chat(response):
    d = _active.get()
    if d is None:
        return
    usage = response.get("usage")
    if isinstance(usage, dict):
        for name in ("prompt_tokens", "completion_tokens", "total_tokens"):
            n = usage.get(name)
            if type(n) is int and 0 <= n < 10**8:
                d[name] = n
    choices = response.get("choices")
    if isinstance(choices, list) and choices and isinstance(choices[0], dict):
        reason = choices[0].get("finish_reason")
        d["finish"] = (
            reason
            if reason in ("stop", "length", "content_filter", "tool_calls")
            else "unknown"
        )


class Plan(Strict):
    quotes: list[str] = Field(min_length=1, max_length=5)


class Meaning(Plan):
    kind: Literal["accepted", "rejected", "delayed", "requires_action", "unclear"]
    tamil: str = Field(min_length=1, max_length=450)


# Detect clipping and lost qualifications without silently repairing model spans.
PROTECTED = re.compile(
    r"\d+(?:[.,:/-]\d+)*|₹|\b(?:INR|Rs|am|pm|not|never|no|don't|unless|except|without|only|before|after|by|until|if)\b|இல்லை|வேண்டாம்|n't\b",
    re.IGNORECASE,
)


def evidence(model, raw, source):
    if isinstance(raw, dict) and raw.get("quotes") == []:
        raise Violation("empty", "quotes")
    data = model.model_validate(raw)
    require(len(set(data.quotes)) == len(data.quotes), "evidence", "quotes")
    end = 0
    for q in data.quotes:
        at = source.find(q, end)
        require(at >= 0 and q.strip() and len(q) <= 400, "evidence", "quotes")
        end = at + len(q)
        require(
            not (at and source[at - 1].isalnum() and q[0].isalnum()),
            "evidence",
            "quotes",
        )
        require(
            not (end < len(source) and source[end].isalnum() and q[-1].isalnum()),
            "evidence",
            "quotes",
        )
    require(
        PROTECTED.findall(source) == PROTECTED.findall(" ".join(data.quotes)),
        "evidence",
        "quotes",
    )
    if model is Meaning:
        require(re.search("[஀-௿]", data.tamil), "translation", "tamil")
        numbers = r"\d+(?:[.,:/-]\d+)*"
        require(
            re.findall(numbers, source) == re.findall(numbers, data.tamil),
            "translation",
            "tamil",
        )
    return data.model_dump()


async def infer(provider, op, text, diag):
    start = time.perf_counter()
    diag.update(operation=op, outcome="transport")
    token = _active.set(diag)
    try:
        raw = await provider.chat(op, {"source": text})
        diag["outcome"] = "schema"
        data = evidence(Plan if op == "plan" else Meaning, raw, text)
        diag.update(outcome="validated", spans=len(data["quotes"]))
        return data
    except ValidationError:
        diag["outcome"] = "schema"
        raise
    except Violation as e:
        diag["outcome"] = (
            e.category
            if e.category in ("malformed", "finish", "evidence", "translation", "empty")
            else "invalid"
        )
        raise
    finally:
        diag["elapsed_ms"] = round(1000 * (time.perf_counter() - start))
        _active.reset(token)
