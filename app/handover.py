"""Read-only view of shared tickets. Never emit free text, identifiers or personal checklists."""

import re
from datetime import date, datetime
from zoneinfo import ZoneInfo

from . import announcements
from .domain import explicit_value, require

# Only complete supported office messages can supply duties. Mixed, conditional
# or unknown prose is referred back to the source, never partly interpreted.
ACTIONS = {
    "bring your original student id": ("bring_original_student_id", None),
    "please bring the original student id": ("bring_original_student_id", None),
    "bring a photocopy of your student id": ("bring_student_id_copy", None),
    "bring the original receipt": ("bring_original_receipt", None),
    "if collecting for someone else, bring a signed collection slip": (
        "bring_signed_slip",
        "if_collecting_for_another",
    ),
    "if collecting for someone else, bring a signed authorization letter": (
        "bring_signed_authorization_letter",
        "if_collecting_for_another",
    ),
    "please provide a signed copy of the application": ("provide_signed_copy", None),
    "please send the signed leave form": ("send_signed_leave_form", None),
    "if your dates have changed, please attach the updated schedule": (
        "attach_updated_schedule",
        "if_leave_dates_changed",
    ),
    "please confirm your first and last day of leave": ("confirm_leave_dates", None),
    "please provide the name of your handover contact": (
        "provide_handover_contact",
        None,
    ),
    "please attach the original receipt": ("attach_original_receipt", None),
    "please sign and resubmit the claim form": ("sign_and_resubmit_claim_form", None),
}
PROMISE = re.compile(
    r"(?:we|i|our office|the office|our team|finance|hr) will "
    r"(?:respond|reply|call|update you|confirm|contact you|send an update) "
    r"(?:on|by) (?:the )?([0-9]{1,2}(?:st|nd|rd|th)?(?: of)? [a-z]+,? 20[0-9]{2}|20[0-9]{2}-[0-9]{2}-[0-9]{2})\.?",
    re.IGNORECASE | re.ASCII,
)
STATUS = {"received", "seen", "needs information", "resolved", "rejected"}


def today_ist():
    return datetime.now(ZoneInfo("Asia/Kolkata")).date().isoformat()


def _reply(text, ref):
    duties, promises, slots = [], [], []
    lines = text.splitlines()
    require(0 < len(lines) <= 12)
    for n, raw in enumerate(lines, 1):
        line = raw.strip()
        source = f"{ref}/L{n}"
        key = line.removesuffix(".").lower()
        if not line:
            continue
        if key in ACTIONS:
            action, condition = ACTIONS[key]
            duties.append(
                {
                    "action": action,
                    "condition": condition,
                    "source": source,
                    "owner": "requester",
                }
            )
        elif match := PROMISE.fullmatch(line):
            value = explicit_value(match[1].lower().replace(" of ", " "))
            promises.append({"date": value, "source": source})
        elif slot := announcements.SLOT.fullmatch(line):
            slots.append({**announcements.pickup_details(slot), "source": source})
        elif key not in {
            "your certificate is ready",
            "your claim was returned because the receipt is missing",
        }:
            raise ValueError("Review the complete reply")
    return duties, promises, slots


def distinct_requirements(lines):
    # Repeated wording is additional evidence, not a second physical item.
    unique = {}
    for item in lines:
        key = (item["owner"], item["action"], item["condition"])
        if key in unique:
            unique[key].setdefault("also_at", []).append(item["source"])
        else:
            unique[key] = item.copy()
    return list(unique.values())


def project(ticket, ref):
    events = ticket["events"]
    require(0 < len(events) <= 20 and ticket["status"] in STATUS)
    deadline = ticket["deadline"] or ""
    if deadline:
        require(date.fromisoformat(deadline).isoformat() == deadline)
    latest = len(events) - 1
    while latest >= 0 and events[latest]["status"] == "pickup update":
        latest -= 1
    require(latest >= 0)
    event = events[latest]
    source = f"{ref}/E{latest + 1}"
    duties, promises, slots = [], [], []
    review = False
    if event["status"] in {"resolved", "needs information"}:
        try:
            duties, promises, slots = _reply(event["text"], source)
        except ValueError:
            review = True
    duties = distinct_requirements(duties)
    dates = sorted({p["date"] for p in promises})
    conflicts = ["office_response"] if len(dates) > 1 else []
    if len({s["window"] for s in slots}) > 1:
        conflicts.append("pickup_window")
    if len({s["day"] for s in slots}) > 1:
        conflicts.append("pickup_date")
    if len({(s["opens_ist"], s["closes_ist"]) for s in slots if "opens_ist" in s}) > 1:
        conflicts.append("pickup_hours")
    changes = []
    window = slots[0]["window"] if len(slots) == 1 else None
    for i, change in enumerate(events[latest + 1 :], latest + 2):
        move = announcements.MOVE.fullmatch(announcements._numbered(change["text"]))
        if (
            not move
            or move[1].lower() != f"window {window}"
            or move[1].lower() == move[2].lower()
        ):
            review = True
            changes.clear()
            break
        target = int(move[2].split()[1])
        changes.append({"from": window, "to": target, "source": f"{ref}/E{i}"})
        window = target
    revised = bool(changes)
    pickup = {
        "state": "review_change" if revised else "preparation_not_shared",
        "changes": changes,
        "instructions": slots,
    }
    if len(slots) == 1:
        pickup.update(original_window=slots[0]["window"], source=slots[0]["source"])
    if review or conflicts:
        pickup["state"] = "review_source"
        owner, action = "office", "review_source"
    elif revised:
        owner, action = "requester", "review_pickup_update"
    elif promises:
        owner, action = "office", "check_promised_reply"
    elif ticket["status"] in {"received", "seen"}:
        owner, action = "office", "review_inbox"
    elif ticket["awaiting_review"]:
        owner, action = "requester", "review_reply"
    elif ticket["status"] == "needs information":
        owner, action = "requester", "review_requested_details"
    else:
        owner, action = "office", "decision_recorded"
    return {
        "ref": ref,
        "revision": ticket["version"],
        "office_status": ticket["status"],
        "student_completion": "not_shared",
        "source": source,
        "owner": owner,
        "next_action": action,
        "application_deadline": deadline,
        "deadline_source": f"{ref}/E1" if deadline else None,
        "requirements": duties,
        "promise_dates": dates,
        "promise_sources": promises,
        "conflicts": conflicts,
        "pickup": pickup,
    }


def report(tickets, today=None):
    """One request per ticket. Counts cover explicit instructions in the current shared turn."""
    day = today or today_ist()
    rows = [project(t, f"R{i}") for i, t in enumerate(tickets, 1)]
    requirements = [item for row in rows for item in row["requirements"]]
    conditional = sum(item["condition"] is not None for item in requirements)
    return {
        "as_of": day,
        "request_count": len(rows),
        "requirement_count": len(requirements),
        "unconditional_count": len(requirements) - conditional,
        "conditional_count": conditional,
        "outstanding_count": None,
        "office_review": [
            r["ref"]
            for r in rows
            if r["owner"] == "office" and r["next_action"] != "decision_recorded"
        ],
        "due_today": [x["ref"] for x in rows if x["application_deadline"] == day],
        "past_promises": [
            x["ref"]
            for x in rows
            if len(x["promise_dates"]) == 1 and x["promise_dates"][0] < day
        ],
        "revised": [x["ref"] for x in rows if x["pickup"]["state"] == "review_change"],
        "requests": rows,
        "scope": "Selected requests and their latest shared instructions. Conditional duties may not apply. Exact outstanding work is unknown because student completion is private. Check older obligations and past promises in the inbox.",
        "execution": "Read only. No task changed, message sent or work scheduled.",
    }
