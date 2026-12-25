"""Local recovery offers a request for explicit review, never a model retry."""

import re

from .domain import Draft, claim_risk, require, validate_slots


def suggestion(workflow, points):
    text = " ".join(points).lower()
    if re.search(r"\b(?:no|not|never|without|except|exclude|avoid|instead)\b", text):
        return ""
    if workflow == "certificate" and re.search(
        r"\b(status|progress|update|follow.up)\b", text
    ):
        return "Could you please update me on the status of my bonafide certificate request?"
    if workflow == "reimbursement" and re.search(
        r"\b(status|processed|processing|update|follow.up)\b", text
    ):
        topic = next(
            (
                t + " "
                for t in (
                    "travel",
                    "lab supplies",
                    "book",
                    "bus fare",
                    "conference",
                    "field trip",
                )
                if t in text
            ),
            "",
        )
        return f"Could you please update me on the processing status of my {topic}reimbursement claim?"
    return ""


def basic(workflow, request, slots):
    require(type(request) is str and 10 <= len(request.strip()) <= 500)
    request = request.strip()
    require(len(request.splitlines()) == 1 and not claim_risk("", request))
    validate_slots(request, [], "request")
    subject = {
        "certificate": "Bonafide certificate enquiry",
        "reimbursement": "Reimbursement enquiry",
        "general": "Academic enquiry",
    }[workflow]
    return Draft(
        subject=subject, body="\n".join([slot["token"] for slot in slots] + [request])
    )
