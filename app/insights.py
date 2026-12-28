"""Evidence alignment and per-request, content-free inference diagnostics."""

import re
import time
from contextvars import ContextVar
from typing import Literal

from pydantic import Field, ValidationError

from .documents import PARTIAL_DATE, detect_prompt_injection
from .domain import VALUE, Strict, Violation, explicit_value
from .qualifiers import document_cues, time_cues
from .reply_checks import (
    NEGATIVE,
    REJECTION,
    RESPONSE,
    arrival_from_source,
    unsupported_decision,
    verify_summary,
    wording_values,
)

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

# These are review cues. They never set a due date or trigger an action.
VAGUE = re.compile(
    r"\b(?:send|submit|bring|provide|forward)\s+(?:it|that|them|those|this)\b|"
    r"\b(?:soon|asap|later|tdy|tmrw)\b|விரைவில்|जल्द",
    re.IGNORECASE,
)
RELATIVE = re.compile(
    r"\b(?:this|next|today|tomorrow|(?:mon|tues|wednes|thurs|fri|satur|sun)day)\b|"
    r"\d{1,2}/\d{1,2}|நாளை|இன்று|कल|आज|நாளைக்கு",
    re.IGNORECASE,
)
ACTION = re.compile(
    r"\b(?:send|bring|collect|submit|forward|provide|return|attach|sign|pay|upload|"
    r"original|form|receipt|proof|certificate|id|must|required|mandatory|declined|rejected)\b|"
    r"கட்டாயம்|சமர்ப்பி|வேண்டும்|எடுத்து|சான்று|भेज|लाएँ|जमा|चाहिए",
    re.IGNORECASE,
)


def align_spans(raw, source):
    """Recover whitespace and sentence case only. Return authentic, unique source slices."""
    Plan.model_validate(raw)
    recovered = []
    end = 0
    for quote in raw["quotes"]:
        if not quote.strip() or len(quote) > 400:
            raise Violation("evidence", "out_of_order")
        # Only the initial ASCII letter may differ. Never casefold codes or names inside.
        words = [re.escape(x) for x in quote.split()]
        if quote.strip()[0].isascii() and quote.strip()[0].isalpha():
            words[0] = "(?i:" + words[0][0] + ")" + words[0][1:]
        matches = list(re.finditer(r"\s+".join(words), source[end:]))
        if len(matches) != 1:
            raise Violation("evidence", "out_of_order")
        recovered.append(matches[0][0])
        end += matches[0].end()
    return {"quotes": recovered}


def guidance(quotes, source):
    """Describe uncertainty beside a proposal, without inferring a date or a dependency."""
    result, end = [], 0
    for i, quote in enumerate(quotes):
        at = source.index(quote, end)
        gap = source[end:at]
        end = at + len(quote)
        after = (
            i - 1
            if i
            and re.search(r"\bthen\b|பிறகு|फिर", gap + " " + quote[:8], re.IGNORECASE)
            else None
        )
        rest = VALUE.sub("", quote)
        unclear = bool(
            VAGUE.search(rest)
            or RELATIVE.search(rest)
            or PARTIAL_DATE.search(rest)
            or NEGATIVE.search(rest)
            or re.search(r"\b(?:if|unless|both|either|same)\b", rest, re.IGNORECASE)
        )
        result.append(
            {"after": after, "clarify": unclear, "values": VALUE.findall(quote)}
        )
    return result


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
    gaps.append(source[end:])
    for candidate in VALUE.finditer(source):
        try:
            explicit_value(candidate[0])
        except ValueError:
            raise Violation("evidence", "invalid_value") from None
    if model is Plan:
        if detect_prompt_injection(source):
            raise Violation("evidence", "untrusted_instruction")
        if not all(CONNECTOR.fullmatch(gap) for gap in gaps):
            raise Violation("evidence", "incomplete_plan")
        if any(DEPENDENT.match(q.strip()) for q in data.quotes[1:]):
            raise Violation("evidence", "detached_condition")
    if model is Meaning:
        if any(
            ACTION.search(gap)
            or RESPONSE.search(gap)
            or NEGATIVE.search(gap)
            or REJECTION.search(gap)
            or document_cues(gap)
            or time_cues(gap)
            or any(wording_values(gap))
            for gap in gaps
        ):
            raise Violation("evidence", "omitted_requirement")
        if data.kind == "accepted" and (
            NEGATIVE.search(source)
            or re.search(
                r"\b(?:reject(?:ed)?|denied|declined|pending)\b", source, re.IGNORECASE
            )
        ):
            raise Violation("evidence", "contradiction")
        if unsupported_decision(data.kind, source):
            return {
                **data.model_dump(),
                "kind": "unclear",
                "needs_clarification": True,
                "tamil": "",
            }
        if data.kind == "requires_action" and data.quotes == [source]:
            fixed = arrival_from_source(source, data.tamil)
            if fixed:
                verify_summary(source, fixed)
                return {**data.model_dump(), "tamil": fixed, "source_clock": True}
        verify_summary(source, data.tamil)
    return data.model_dump()


async def infer(provider, op, text, diag):
    start = time.perf_counter()
    diag.update(operation=op, outcome="transport")
    token = _active.set(diag)
    try:
        if detect_prompt_injection(text):
            raise Violation("evidence", "untrusted_instruction")
        raw = await provider.chat(op, {"source": text})
        diag["outcome"] = "schema"
        model = Plan if op == "plan" else Meaning
        try:
            try:
                data = evidence(model, raw, text)
            except Violation as exc:
                if exc.field != "out_of_order":
                    raise
                aligned = align_spans({"quotes": raw["quotes"]}, text)
                raw = {**raw, **aligned}
                data = evidence(model, raw, text)
                diag["recovery"] = "source_alignment"
        except Violation as exc:
            # Translation is checked last, after every source and status guard.
            # A bad rendition cannot erase the user's original checklist.
            if model is not Meaning or exc.category != "translation":
                raise
            data = {**raw, "tamil": "", "translation_failed": True}
            diag.update(recovery="original_only", detail=exc.field)
        if data.get("source_clock"):
            diag.update(recovery="source_clock", detail="missing_period")
        if op == "plan":
            data["guidance"] = guidance(data["quotes"], text)
        elif data.get("needs_clarification") or (
            VAGUE.search(text) and data["kind"] != "unclear"
        ):
            diag["recovery"] = "clarification"
            data.update(kind="unclear", tamil="", needs_clarification=True)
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
