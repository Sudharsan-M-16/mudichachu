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
    r"\d+(?:[.,:/-]\d+)*|₹|\b(?:INR|Rs|am|pm|not|never|no|don't|unless|except|without|only|before|after|by|until|if)\b|இல்லை|வேண்டாம்|नहीं|मत|रुपये|n't\b",
    re.IGNORECASE,
)


# A plan may omit connectors, never an obligation or the rest of a condition.
CONNECTOR = re.compile(
    r"(?:[\s,.;:!?&+।]|\b(?:and|also|then|please)\b|மற்றும்|और)*", re.IGNORECASE
)
DEPENDENT = re.compile(
    r"^(?:if|unless|only|before|by|until|after|except|tomorrow|today|on|with|without)\b|^\d",
    re.IGNORECASE,
)
NEGATIVE = re.compile(
    r"\b(?:never|not|no|cannot)\b|n['’]t\b|नहीं|मत\b|வேண்டாம்|இல்லை|கூடாது", re.IGNORECASE
)
TAMIL_NEGATIVE = re.compile(r"வேண்டா|இல்லை|கூடா|இல்ல|முடியா|தேவையற்ற|மாட்ட|செய்யாத|அனுப்பாத")


def evidence(model, raw, source):
    if isinstance(raw, dict) and raw.get("quotes") == []:
        raise Violation("empty", "quotes")
    data = model.model_validate(raw)
    if len(set(data.quotes)) != len(data.quotes):
        raise Violation("evidence", "duplicate_quote")
    end = 0
    gaps = []
    for q in data.quotes:
        at = source.find(q, end)
        if at < 0 or not q.strip() or len(q) > 400:
            raise Violation("evidence", "out_of_order")
        gaps.append(source[end:at])
        end = at + len(q)
        if (at and source[at - 1].isalnum() and q[0].isalnum()) or (
            end < len(source) and source[end].isalnum() and q[-1].isalnum()
        ):
            raise Violation("evidence", "word_boundary")
    if PROTECTED.findall(source) != PROTECTED.findall(" ".join(data.quotes)):
        raise Violation("evidence", "missing_protected")
    if model is Plan:
        gaps.append(source[end:])
        if not all(CONNECTOR.fullmatch(gap) for gap in gaps):
            raise Violation("evidence", "incomplete_plan")
        if any(DEPENDENT.match(q.strip()) for q in data.quotes[1:]):
            raise Violation("evidence", "detached_condition")
    if model is Meaning:
        if NEGATIVE.search(source) and not TAMIL_NEGATIVE.search(data.tamil):
            raise Violation("translation", "check_negation")
        require(re.search("[\u0b80-\u0bff]", data.tamil), "translation", "tamil")
        numbers = r"\d+(?:[.,:/-]\d+)*"
        if re.findall(numbers, source) != re.findall(numbers, data.tamil):
            raise Violation("translation", "missing_number")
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
        diag["detail"] = e.field
        raise
    finally:
        diag["elapsed_ms"] = round(1000 * (time.perf_counter() - start))
        _active.reset(token)
