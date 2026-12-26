import re
from datetime import datetime

from .domain import amount
from .workflows import workflow_catalog

example = "I requested a bonafide certificate on December 12, 2026. My internship application deadline is January 10, 2027. Please ask the office for an update."
refund = "Please follow up with the office about my submitted reimbursement claim for ₹2,450."
general = "Ask my professor for a recommendation letter."
leave = next(
    x["sample_request"] for x in workflow_catalog("hr") if x["id"] == "hr-leave-policy"
)
leave_example = (
    "Planned leave documents",
    "Could you clarify whether I need a medical certificate for planned leave?",
    "திட்டமிட்ட விடுப்புக்கு மருத்துவச் சான்றிதழ் தேவையா என்று கேட்கிறீர்கள்.",
)
requests = {
    "certificate": (
        "Bonafide certificate follow-up",
        "Could you please update me on the status of my bonafide certificate request?",
        "நீங்க கேட்ட bonafide certificate என்ன ஆச்சுன்னு ஆபீஸ்ல கேக்குறீங்க.",
    ),
    "reimbursement": (
        "Reimbursement status",
        "Could you please let me know the status of my reimbursement claim?",
        "உங்கள் reimbursement கோரிக்கையின் நிலையை அலுவலகத்திடம் கேட்கிறீர்கள்.",
    ),
    "general": (
        "Request for a recommendation letter",
        "Would you be willing to write a letter of recommendation for me?",
        "பரிந்துரைக் கடிதம் எழுத முடியுமா என்று பேராசிரியரிடம் கேட்கிறீர்கள்.",
    ),
}


def example_wording(data):
    if data["workflow"] == "general" and data["recipient"] == "office":
        return leave_example
    return requests[data["workflow"]]


def extract(source):
    text = source["text"]
    result = {
        "state": "ready",
        "recipient": "office",
        "question": None,
        "points": [],
        "facts": [],
    }

    def fact(role, q):
        money = role == "amount"
        v = amount(q) if money else datetime.strptime(q, "%B %d, %Y").date().isoformat()
        result["facts"].append(
            {
                "kind": "amount" if money else "date",
                "role": role,
                "label": role.replace("_", " ").capitalize(),
                "value": v,
                "quote": q,
                "source_id": source["id"],
            }
        )

    m = re.fullmatch(
        r"I requested a bonafide certificate on (.+?)\. My internship application deadline is (.+?)\. Please ask the office for an update\.",
        text,
    )
    if m:
        result["workflow"] = "certificate"
        fact("request_date", m[1])
        fact("application_deadline", m[2])
        point = "Please ask the office for an update."
    elif text.startswith(refund.split("₹")[0]) and text.endswith("."):
        result["workflow"] = "reimbursement"
        fact("amount", text[len(refund.split("₹")[0]) : -1])
        point = text.split(" for ₹")[0]
    elif text == leave:
        result.update(workflow="general", recipient="office")
        point = text
    elif text == general:
        result.update(workflow="general", recipient="professor")
        point = text
    elif text == "Ask my professor.":
        return result | {
            "state": "clarify",
            "workflow": "general",
            "question": "What should you ask for? Try “a recommendation letter”.",
        }
    else:
        return result | {"state": "unsupported", "workflow": "unsupported"}
    result["points"] = [{"source_id": source["id"], "quote": point, "text": point}]
    return result


class Offline:
    live = False

    async def chat(self, task, data):
        if task == "extract":
            return extract(data["sources"][-1])
        if task == "draft":
            subject, ask, _ = example_wording(data)
            return {
                "subject": subject,
                "body": "\n".join([x["token"] for x in data["slots"]] + [ask]),
            }
        raise ValueError()
