"""Operation-specific 105B contracts. Application checks still apply after parsing."""

import re

from pydantic import Field

from .domain import (
    VALUE,
    Extraction,
    Patch,
    Strict,
    explicit_value,
    require,
    scan,
    validate_slots,
)


class Prose(Strict):
    subject: str = Field(min_length=1, max_length=140)
    request: str = Field(min_length=1, max_length=900)


INSTRUCTIONS = {
    "extract": """Extract an academic request to an office or professor. Only use supplied evidence.
Use certificate for bonafide, reimbursement for a submitted claim, general for other academic requests.
For a complete request return ready, recipient, workflow, question null and at least one concise point covering the purpose and context.
For every point and fact copy an exact unique source quote and source_id.
For each explicit INR claim use kind amount, role amount, integer paise (rupees times 100), quote just the currency and number.
For certificate dates use role request_date or application_deadline (internship), kind date, ISO value, quote just the date including year.
Use short labels without numbers. Never infer dates, year, money, names, approvals or promises.
Clarify only missing essentials with one question. Out of scope is unsupported.""",
    "draft": """Write a concise English email subject and one polite request paragraph using the confirmed points.
The server separately supplies greeting, complete fact sentences, and closing. Name the specific topic and requested action.
No placeholders, braces, dates, numbers, currency or time expressions. Never add praise, commitments, attachments, names or outcomes.
Do not repeat the protected sentences or paraphrase their dates or amounts.
Never write 'the confirmed request date', 'the confirmed application deadline',
or 'the confirmed amount'. Those are internal context markers, not email wording.
Focus on the actual requested action and relevant non-numeric context.
Use natural, professional English, preferably one or two short sentences.
Avoid redundant phrases such as 'I am writing to politely inquire'.
Preserve the user's exclusions and actual intent.
Return only subject and request.""",
    "correct": """Return one minimal change only for an explicit, unambiguous replacement of a named role.
Copy the matching fact_id and the new source_id. Quote only the exact replacement date or currency amount from the new source.
Use ISO date with the same confirmed year if omitted, or integer paise for explicit INR. Set point_change and question null.
For negation, cancellation, unclear role, multiple changes or conflicting values return empty changes and one clarifying question. Never guess.""",
}


def output_schema(task):
    model = {"draft": Prose, "extract": Extraction, "correct": Patch}[task]
    return {
        "type": "json_schema",
        "json_schema": {
            "name": task,
            "strict": True,
            "schema": model.model_json_schema(),
        },
    }


def assemble(raw, slots):
    prose = Prose.model_validate(raw)
    require(prose.request.strip(), "semantic", "request")
    validate_slots(prose.subject, [], "subject")
    validate_slots(prose.request, [], "request")
    # Elide only redundant role references already rendered by the server.
    # Never rewrite user edits or strip unvalidated quantities.
    request = prose.request
    roles = {s.get("role") for s in slots}
    if {"request_date", "application_deadline"} <= roles:
        request = request.replace(
            "certificate submitted on the confirmed request date.", "certificate."
        )
        request = request.replace(
            "With the internship application deadline approaching on the confirmed application deadline, I would appreciate ",
            "I would appreciate ",
        )
    if slots:
        require(
            not re.search(
                r"(?i:\bthe confirmed\b)|, (?:Could|Would|Please)\b",
                prose.subject + "\n" + request,
            ),
            "semantic",
            "request",
        )
    return {
        "subject": prose.subject,
        "body": "\n".join([s["token"] for s in slots] + [request]),
    }


def masked_points(points, facts):
    """Withhold known values from prose generation while keeping evidence intact."""
    labels = {
        "request_date": "the confirmed request date",
        "application_deadline": "the confirmed application deadline",
        "amount": "the confirmed amount",
    }
    by_value = {}
    for fact in facts:
        by_value.setdefault(fact["value"], []).append(fact)

    def replace(match):
        matches = by_value.get(explicit_value(match[0]), [])
        require(len(matches) == 1, "semantic", "points")
        fact = matches[0]
        return (
            labels[fact["role"]]
            if fact["role"] in labels
            else "the confirmed " + fact["label"]
        )

    result = [VALUE.sub(replace, point) for point in points]
    require(not any(map(scan, result)), "unprotected_quantity", "points")
    return result
