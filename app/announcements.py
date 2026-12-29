"""Reviewed pickup corrections. Never use a translation to decide where to go."""

import re
import time
import unicodedata
from datetime import datetime

from .domain import explicit_value, require

# Compare a narrow set of spoken counter labels without rewriting the source.
_NUMBERS = {
    word: str(n)
    for n, word in enumerate(
        [
            "one",
            "two",
            "three",
            "four",
            "five",
            "six",
            "seven",
            "eight",
            "nine",
            "ten",
            "eleven",
            "twelve",
        ],
        1,
    )
}
_WINDOW_WORD = re.compile(
    r"\bWindow (" + "|".join(_NUMBERS) + r")\b", re.IGNORECASE | re.ASCII
)


def _numbered(text):
    return _WINDOW_WORD.sub(lambda m: "Window " + _NUMBERS[m[1].lower()], text)


MOVE = re.compile(
    r"Certificate (?:pickup|collection) has moved from (Window [1-9][0-9]{0,3}) "
    r"to (Window [1-9][0-9]{0,3})\.?",
    re.IGNORECASE | re.ASCII,
)
# Permit a short direction label or an affirmative move. A matching pair of
# numbers cannot by itself distinguish a change from a denial or a range.
_COUNTER = r"(?:சாளரம்|கவுண்டர்|கவுன்டர்|விண்டோ) ?([1-9][0-9]{0,3})"
_TA_MOVE = re.compile(
    r"(?:சான்றிதழ் (?:வழங்கும்|பெறும்|வாங்கும்) இடம் )?"
    + _COUNTER
    + r"(?: ?[-–]? ?(?:இலிருந்து|லிருந்து|இருந்து) | ?→ ?)"
    + _COUNTER
    + r"(?: ?[-–]? ?(?:க்கு|ற்கு|இற்கு))?"
    r"(?: (?:மாறியுள்ளது|மாறியது|மாறிவிட்டது|மாற்றப்பட்டது|மாற்றப்பட்டுள்ளது|"
    r"மாற்றப்பட்டிருக்கிறது|மாறியிருக்கிறது))?\.?"
)


def valid_caption(text, caption):
    """Only the original can change the checklist. A fluent review is still required."""
    if not caption or caption != caption.strip() or len(caption) > 640:
        return False
    move = MOVE.fullmatch(_numbered(text))
    if not move or move[1].lower() == move[2].lower():
        return False
    line = re.sub(r"[ \r\n]+", " ", unicodedata.normalize("NFC", caption))
    tamil = _TA_MOVE.fullmatch(line)
    return bool(tamil and tamil.groups() == tuple(s.split()[1] for s in move.groups()))


SLOT = re.compile(
    r"(?:Please )?(?:Collect|Pick up) (?:your |the )?(?:bonafide |bonafide student )?"
    r"certificate (?:at|from) (?:the )?(Window [1-9][0-9]{0,3}) on "
    r"([0-9]{1,2} [a-z]+ 20[0-9]{2}|20[0-9]{2}-[0-9]{2}-[0-9]{2})"
    r"(?: from ([0-9]{1,2}(?::[0-9]{2})? ?[ap]m) to ([0-9]{1,2}(?::[0-9]{2})? ?[ap]m)(?: IST)?)?\.?",
    re.IGNORECASE | re.ASCII,
)


def pickup_details(slot):
    """One dated, same-day window. Missing hours stay unknown."""
    require(slot)
    details = {"window": int(slot[1].split()[1]), "day": explicit_value(slot[2])}
    if slot[3]:

        def clock(value):
            fmt = "%I:%M%p" if ":" in value else "%I%p"
            return datetime.strptime(value.replace(" ", ""), fmt).strftime("%H:%M")

        start, end = clock(slot[3]), clock(slot[4])
        require(start < end)
        details.update(opens_ist=start, closes_ist=end)
    return details


def pending(task):
    return next((c for c in task.get("changes", []) if c["state"] == "pending"), None)


def record(task, command, restricted, *, staff=False):
    ticket = task.get("ticket", {})
    text = command.text
    caption = getattr(command, "caption", "")
    require(
        command.decision == "reviewed"
        and text == text.strip()
        and 0 < len(text) <= 480
        and not restricted.search(text)
        and not ticket.get("pending")
    )
    if staff:
        require(
            ticket.get("status") == "resolved"
            and any(
                e["status"] == "resolved"
                and re.search(r"\bcertificate\b", e["text"], re.IGNORECASE)
                for e in ticket["events"]
            )
        )
        origin = "Assigned office" if ticket.get("unit") else "Office simulation"
    else:
        require(task.get("reply") and not pending(task))
        origin = "Personal transcript"
    if caption:
        require(
            staff
            and command.fluent
            and not restricted.search(caption)
            and valid_caption(text, caption)
        )
    changes = task.setdefault("changes", [])
    require(len(changes) < 8)
    require(
        not any(
            c["state"] == "pending" and c["text"] == text and c["origin"] == origin
            for c in changes
        )
    )
    task.pop("packing", None)
    changes.append(
        {
            "origin": origin,
            "text": text,
            "caption": caption,
            "time": int(time.time()),
            "state": "pending",
        }
    )


def decide(task, command):
    change = pending(task)
    require(change and not task.get("ticket", {}).get("pending"))
    if command.decision == "unrelated":
        require(not command.text)
        change.update(state="unrelated", reviewed=int(time.time()))
        return
    # Only one dated checklist line and a complete, unqualified statement.
    # Bind the override to that source so it cannot change a subsequent reply.
    move = MOVE.fullmatch(_numbered(change["text"]))
    require(command.decision == "apply" and move and move[1].lower() != move[2].lower())
    reply = task.get("reply") or {}
    rows = [
        (q, task["carry"][i], None)
        for i, q in enumerate(task.get("outstanding", []))
        if i < len(task.get("carry", []))
    ]
    rows.extend((q, reply, i) for i, q in enumerate(reply.get("quotes", [])))
    slots = [(q, r, i) for q, r, i in rows if SLOT.fullmatch(q)]
    require(len(slots) == 1)
    line, source, position = slots[0]
    require(
        line == command.text
        and source.get("channel") != "Unverified reply link"
        and not source.get("conflict")
        and line in source["source"].splitlines()
    )
    slot = SLOT.fullmatch(line)
    pickup_details(slot)
    previous = source.get("move", {})
    old = previous["to"] if previous.get("slot") == line else slot[1]
    require(old.lower() == move[1].lower())
    place = move[2].title()
    source["move"] = {"slot": line, "to": place}
    if position is not None:
        task["checked"][position] = False
    if task["stage"] == "Waiting":
        task["stage"] = "Action required"
    change.update(state="applied", slot=line, to=place, reviewed=int(time.time()))
