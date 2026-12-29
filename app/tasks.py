"""Opt-in loopback task storage. Draft authority always stays in the visitor."""

import hashlib
import json
import re
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from datetime import date, timedelta
from pathlib import Path
from typing import Literal

from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import Field

from . import announcements, notice_steps, postgres, reply_links, source_search
from .domain import Strict, require
from .insights import infer
from .provider import Unavailable, strict
from .visitors import SessionEnded, require_current
from .workflows import workflow_catalog

TTL = 30 * 86400
COOKIE = "desk_owner"
SCHEMA_VERSION = 1
CATEGORIES = frozenset(
    {"academic", "hr", "finance", "operations", "customer", "project"}
)


class Packing(Strict):
    """Personal observations only. Never store a computed travel decision."""

    packed: list[int] = Field(max_length=48)
    person: Literal["unknown", "self", "proxy"]
    current: bool


class Command(Strict):
    op: str
    version: int = Field(ge=0)
    index: int | None = Field(default=None, ge=0)
    text: str = Field(default="", max_length=1200)
    ai: bool = False
    digest: str = ""
    preview: str = ""
    revision: int | None = None
    part: int | None = Field(default=None, ge=0)
    category: str = Field(default="", max_length=24)
    priority: bool | None = None
    decision: str = Field(default="", max_length=20)
    roles: list[str] | None = Field(default=None, max_length=12)
    choices: list[str | None] | None = Field(default=None, max_length=12)
    packing: Packing | None = None


def ensure_schema(db):
    current = db.execute("PRAGMA user_version").fetchone()[0]
    if current > SCHEMA_VERSION:
        raise sqlite3.DatabaseError("Unsupported task database schema version")
    db.execute(
        "CREATE TABLE IF NOT EXISTS desks(owner TEXT PRIMARY KEY,version INTEGER,items TEXT,expires INTEGER)"
    )
    if current < SCHEMA_VERSION:
        db.execute(f"PRAGMA user_version = {SCHEMA_VERSION}")


@contextmanager
def desk_database(path, account, writing):
    if isinstance(path,postgres.Postgres):
        if not account:
            raise SessionEnded
        with path.transaction(write=writing,actor=account) as db:
            yield db
        return
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.touch(mode=0o600, exist_ok=True)
    with closing(sqlite3.connect(path, timeout=1)) as db, db:
        db.execute("PRAGMA secure_delete=ON")
        ensure_schema(db)
        db.execute("DELETE FROM desks WHERE expires<=?", (time.time(),))
        reply_links.drop_orphans(db)
        yield db


def store(path, owner, version=None, items=None, *, account=None):
    path=postgres.target(path)
    if version is None and isinstance(path,Path) and not path.exists():
        return 0, []
    with desk_database(path,account,version is not None) as db:
        # The preceding DELETE holds the SQLite writer lock. A key cannot be
        # rotated between this final authorization check and commit.
        if account and (
            account.owner != owner
            or account.role != "student"
            or not account.active(db)
        ):
            raise SessionEnded
        row = db.execute(
            "SELECT version,items FROM desks WHERE owner=? AND expires>?", (owner,time.time())
        ).fetchone()
        current = row[0] if row else 0
        if version is None:
            parsed = json.loads(row[1]) if row else []
            if not isinstance(parsed, list):
                raise sqlite3.DatabaseError("Corrupt task payload")
            return current, parsed
        if version != current:
            raise Conflict()
        if account:
            reply_links.drop_orphans(db, owner, items or [])
        if items is None:
            db.execute("DELETE FROM desks WHERE owner=?", (owner,))
            return 0, []
        require(len(items) <= 40)
        db.execute(
            """INSERT INTO desks VALUES (?,?,?,?) ON CONFLICT(owner) DO UPDATE
               SET version=excluded.version,items=excluded.items,expires=excluded.expires""",
            (
                owner,
                current + 1,
                json.dumps(items, ensure_ascii=False),
                time.time() + TTL,
            ),
        )
        return current + 1, items


def export_desk(items):
    """Return a clean, versioned snapshot without credentials or owner hashes."""
    return {
        "schema_version": SCHEMA_VERSION,
        "exported_at": int(time.time()),
        "count": len(items),
        "items": [reply_links.present(t) for t in items],
    }


def unanswered(task, today):
    """A private cue for one in-thread question, never an automatic transfer."""
    ticket = task.get("ticket", {})
    if ticket.get("status") not in ("received", "seen"):
        return None
    events = [e for e in ticket["events"] if e["status"] != "seen"]
    if not events or ticket["version"] >= 18 or notice_steps.blocked(task):
        return {
            "state": "paused",
            "suppressed": True,
            "reason": "Check the existing thread",
        }
    last = events[-1]
    asked = last["status"] == "question"
    age = time.time() - last["time"]
    if asked and age < 86400:
        return {
            "state": "recently_sent",
            "suppressed": True,
            "reason": "Allow a day for a response",
        }
    due = task.get("due")
    # A deliberately chosen future reminder always wins over the elapsed-time cue.
    if due and due > today:
        return None
    near = (date.fromisoformat(today) + timedelta(days=1)).isoformat()
    bound = task.get("deadline") or ticket.get("deadline")
    if due:
        reason = "Follow-up date reached"
    elif bound and bound <= near and (task.get("deadline") or age >= 86400):
        reason = "The request deadline is close or past"
    elif age >= 3 * 86400:
        reason = "Three days without an office reply"
    else:
        return None
    return {
        "state": "due_now",
        "suppressed": False,
        "reason": reason,
        "offer": "contact" if asked else "status",
        "clears_due": bool(due),
    }


def follow_up_status(task, today=None):
    """Deterministic follow-up state without sending or scheduling externally."""
    today = today or date.today().isoformat()
    stage = task.get("stage", "Open")
    due = task.get("due", "")
    deadline = task.get("deadline", "")
    if (
        stage == "Cancelled"
        or task.get("ticket", {}).get("pending")
        or task.get("external")
    ):
        return {"state": "paused", "suppressed": True, "reason": "Review task first"}
    if stage == "Completed":
        return {"state": "completed", "suppressed": True, "reason": "Task completed"}
    if stage == "Archived":
        return {"state": "archived", "suppressed": True, "reason": "Task archived"}
    if task.get("outstanding") or any(not c for c in task.get("checked", [])):
        return {
            "state": "action_required",
            "suppressed": True,
            "reason": "Resolve checklist items before sending another follow-up",
        }
    waiting = unanswered(task, today)
    if waiting:
        return waiting
    if deadline and deadline < today:
        return {
            "state": "deadline_passed",
            "suppressed": False,
            "reason": "Deadline passed",
        }
    if due and due <= today:
        return {
            "state": "due_now",
            "suppressed": False,
            "reason": "Follow-up date reached",
        }
    if due:
        return {
            "state": "scheduled",
            "suppressed": True,
            "reason": f"Next check on {due}",
        }
    if stage == "Waiting":
        recent = [e for e in task.get("history", []) if e.get("event") == "waiting"]
        if recent and time.time() - recent[-1].get("time", 0) < 86400:
            return {
                "state": "recently_sent",
                "suppressed": True,
                "reason": "You marked this as sent within the last 24 hours",
            }
    return {
        "state": "ready",
        "suppressed": False,
        "reason": "Ready to schedule or follow up",
    }


class Conflict(Exception):
    pass


def visit_time():
    """India-time packing and the associated response must use the same clock."""
    return int(time.time())


def item(text, category="academic", priority=False):
    require(text.strip())
    cat = category if category in CATEGORIES else "academic"
    return {
        "text": text.strip(),
        "stage": "Open",
        "due": "",
        "deadline": "",
        "category": cat,
        "priority": bool(priority),
        "archived": False,
        "reply": None,
        "history": [{"event": "Captured task", "time": int(time.time())}],
    }


CLOSED = {"Completed", "Cancelled"}


# Keep known credential requests and direction overrides out of the office channel.
# This limited screen supplements, and cannot replace, the sender's review.
RESTRICTED_REPLY = re.compile(
    r"\b(?:password|passcode|OTP|one[ -]time (?:code|password)|UPI PIN|CVV|API key)\b"
    r"|கடவுச்சொல்|पासवर्ड|ओटीपी"
    r"|[\x00-\x09\x0b-\x1f\x7f\u0085\u200b\u2028-\u202e\u2066-\u2069]",
    re.IGNORECASE,
)


def office(task, command):
    """One visitor plays both sides. Only a saved approval can open a ticket."""
    task.pop("packing", None)
    ticket = task.get("ticket")
    if command.op == "announce":
        require(ticket and ticket["version"] < 20)
        announcements.record(task, command, RESTRICTED_REPLY, staff=True)
        ticket["version"] += 1
        ticket["events"].append({
            "status": "pickup update", "time": int(time.time()), "text": command.text,
            "caption": getattr(command, "caption", ""),
        })
        return
    if command.op == "submit_ticket":
        require(
            not ticket
            and task.get("body")
            and task.get("digest")
            and command.digest == task["digest"]
        )
        ticket = task["ticket"] = {
            "subject": task["text"],
            "body": task["body"],
            "digest": task["digest"],
            "pending": "",
            "events": [],
            "version": 0,
        }
        status = "received"
    else:
        require(ticket and not ticket["pending"])
        if command.op == "seen":
            require(ticket["status"] == "received")
            status = "seen"
        else:
            require(ticket["status"] in ("seen", "needs information"))
            status = command.decision
            require(status in ("needs information", "resolved", "rejected"))
            reply = command.text.strip()
            require(reply and len(reply.splitlines()) <= 12)
            require(not RESTRICTED_REPLY.search(reply))
            ticket["pending"] = reply
    require(ticket["version"] < 20)
    ticket["version"] += 1
    ticket["status"] = status
    ticket["events"].append(
        {
            "status": status,
            "time": int(time.time()),
            "text": ticket["pending"],
        }
    )


def chosen_tasks(proposal, choices):
    quotes = proposal["quotes"]
    if choices is None:
        choices = quotes
    require(len(choices) == len(quotes))
    selected = []
    for pos, (title, quote) in enumerate(zip(choices, quotes, strict=True)):
        if title is not None:
            require(0 < len(title.strip()) <= 1200)
            row = {**item(title), "evidence": quote, "plan_source": proposal["source"]}
            if proposal.get("guidance"):
                guide = proposal["guidance"][pos]
                after = guide["after"]
                row["context"] = {
                    "depends_on": quotes[after] if after is not None else "",
                    "values": guide["values"],
                    "clarify": guide["clarify"],
                }
                if guide["clarify"] or (after is not None and choices[after] is None):
                    row["stage"] = "Clarify"
            selected.append(row)
    require(selected and len({t["text"].casefold() for t in selected}) == len(selected))
    return selected


def student_ticket(task, b, account):
    ticket = task.get("ticket")
    if b.op == "submit_ticket":
        office(task, b)
        ticket = task["ticket"]
        deadline = next(
            (f["value"] for f in task["facts"] if f["role"] == "application_deadline"),
            "",
        )
        ticket.update(
            id=secrets.token_urlsafe(20), unit=account.unit, deadline=deadline
        )
        ticket["events"][-1]["actor"] = account.handle
        return
    require(
        ticket
        and ticket["unit"] == account.unit
        and not ticket["pending"]
        and ticket["version"] < 20
    )
    event = {"time": int(time.time()), "actor": account.handle, "text": ""}
    if b.op == "share_response":
        messages = task.get("messages", [])
        require(
            ticket["status"] == "needs information"
            and messages
            and messages[-1]["digest"] == b.digest
            and not messages[-1].get("shared")
            and messages[-1].get("in_reply_to") == ticket["version"]
        )
        event.update(text=messages[-1]["body"], status="student response")
        messages[-1]["shared"] = True
    else:
        require(
            b.op == "reopen_ticket" and ticket["status"] in ("resolved", "rejected")
        )
        event["status"] = "reopened"
    ticket.update(status="received", version=ticket["version"] + 1)
    ticket["events"].append(event)


def save_first(items, task, state):
    """Promote a capture in place. Keep its evidence, planning details and history private."""
    require(not task.get("body") and not task.get("reply") and not task.get("ticket"))
    require(not any(i.get("digest") == state["digest"] for i in items))
    task.pop("packing", None)
    task.update(
        text=state["subject"],
        body=state["body"],
        stage="Open",
        recipient=state["recipient"],
        workflow=state["workflow"],
        digest=state["digest"],
        facts=[
            {k: f[k] for k in ("role", "value", "line", "quote", "kind", "label")}
            for f in state["items"]
            if f.get("role")
        ],
        history=(
            task["history"]
            + [{"event": "Saved approved request", "time": int(time.time())}]
        )[-30:],
    )


def set_reminder(task, when):
    """Calendar downloads of a saved reminder share an opaque iCalendar UID."""
    if not when:
        task.pop("reminder", None)
    elif "reminder" not in task:
        task["reminder"] = {"uid": secrets.token_hex(16), "sequence": 0}
    elif task["due"] != when:
        task["reminder"]["sequence"] += 1
    task["due"] = when


STEP_TYPES = {
    "action",
    "document",
    "promise",
    "estimate",
    "condition",
    "clarify",
    "status",
}


def link_evidence(reply):
    """Retain the source boundary even after old reply records roll off."""
    if reply.get("channel") != "Unverified reply link":
        return {}
    return {
        key: reply[key]
        for key in ("channel", "original", "transcribed", "received")
        if key in reply
    }


def recover_channel(task, row):
    # Earlier versions carried full text but lost the channel. Never guess
    # from a matching date, partial quote or a newer, unrelated reply.
    if "channel" in row:
        return
    for reply in task.get("prior", []):
        if reply.get("source") == row["source"] and (evidence := link_evidence(reply)):
            row.update(evidence)
            return


def preserve_steps(task):
    # Old databases only have the list of outstanding text. Preserve those too.
    carry = task.setdefault(
        "carry", [{"role": "action", "source": q} for q in task.get("outstanding", [])]
    )
    for row in carry:
        recover_channel(task, row)
    old = task["reply"]
    roles = old.get("roles", ["action"] * len(old["quotes"]))
    backlog = task.setdefault("outstanding", [])
    for q, done, role in zip(old["quotes"], task["checked"], roles, strict=True):
        if not done and q not in backlog:
            backlog.append(q)
            carry.append(
                {
                    "role": role,
                    "source": old["source"],
                    **{k: old[k] for k in ("recorded", "ticket_version", "move") if k in old},
                    **link_evidence(old),
                }
            )
    require(len(backlog) <= 36 and len(carry) == len(backlog))
    task["prior"] = (task.get("prior", []) + [old])[-4:]


def can_ask(task, account):
    ticket = task.get("ticket")
    require(
        task["stage"] not in CLOSED
        and ticket
        and not ticket["pending"]
        and (
            ticket["status"] in ("needs information", "rejected", "resolved")
            or follow_up_status(task).get("offer")
        )
        and not notice_steps.blocked(task)
        and ticket["version"] < 18
        and (not account or account.unit == ticket["unit"])
    )
    return ticket


def update(items, b, state, proposal, account=None):
    reply_token = None
    if b.op == "add":
        items.append(item(b.text, b.category or "academic", bool(b.priority)))
    elif b.op == "save":
        require(state["approved"] and b.digest and b.digest == state["digest"])
        if "linked" in state:
            link = state["linked"]
            if link["version"] != b.version or link["index"] >= len(items):
                raise Conflict()
            task = items[link["index"]]
            require(task["stage"] not in CLOSED)
            if link.get("first"):
                task["captured_title"] = task["text"]
                save_first(items, task, state)
                return
            messages = task.setdefault("messages", [])
            require(
                len(messages) < 10
                and not any(m["digest"] == b.digest for m in messages)
            )
            messages.append({k: state[k] for k in ("subject", "body", "digest")})
            if account and "ticket" in task:
                messages[-1]["in_reply_to"] = task["ticket"]["version"]
            task["history"] = (
                task["history"]
                + [{"event": "saved approved response", "time": int(time.time())}]
            )[-30:]
            return
        # Label exact template requests only. A linked task keeps its chosen category.
        sources = state.get("sources", [])
        source = sources[0]["text"] if len(sources) == 1 else ""
        default = "finance" if state.get("workflow") == "reimbursement" else "academic"
        category = next(
            (
                t["category"]
                for t in workflow_catalog()
                if t["sample_request"] == source
            ),
            default,
        )
        fresh = item(state["subject"], category)
        fresh["history"] = []
        save_first(items, fresh, state)
        items.append(fresh)
    elif b.op == "accept" and not proposal:
        raise Conflict()
    elif b.op == "accept" and proposal["index"] is None:
        items.extend(chosen_tasks(proposal, b.choices))
    else:
        index = proposal["index"] if b.op == "accept" else b.index
        require(index is not None and index < len(items))
        task = items[index]
        if b.op == "delete":
            items.pop(index)
            return
        if b.op == "archive":
            require(task["stage"] in CLOSED or task.get("archived"))
            task["archived"] = not task.get("archived", False)
            task["history"] = (
                task["history"] + [{"event": "archive", "time": int(time.time())}]
            )[-30:]
            return
        event = b.op
        detail = {}
        if b.op in ("issue_link", "submit_ticket", "share_response"):
            require(not notice_steps.blocked(task))
        pending = task.get("ticket", {}).get("pending")
        external = task.get("external")
        if external:
            require(
                b.op
                in (
                    "accept",
                    "reject_reply",
                    "cancel",
                    "priority",
                    "schedule",
                    "deadline",
                    "category",
                )
            )
        if b.op in ("complete", "submit_ticket"):
            require(not reply_links.active(task, account))
            task.pop("link", None)
        if account and task.get("ticket") and b.op in ("cancel", "reopen"):
            # Changing visibility invalidates any decision an officer has open.
            task["ticket"]["version"] += 1
        if b.op == "reopen":
            require(task["stage"] in CLOSED)
            task.update(stage=task.pop("previous_stage", "Open"), archived=False)
        else:
            require(task["stage"] not in CLOSED)
        # Check indices are private references into carry + the current reply.
        # Invalidate them when either source or the delivery context changes.
        if b.op not in ("packing", "check", "priority", "schedule"):
            task.pop("packing", None)
        if b.op in ("check", "packing", "waiting", "complete"):
            require(not announcements.pending(task))
        if b.op == "record_update":
            announcements.record(task, b, RESTRICTED_REPLY)
            event = "Added pickup transcript"
        elif b.op == "decide_update":
            announcements.decide(task, b)
            event = "Confirmed counter change" if b.decision == "apply" else "Set aside pickup update"
        elif b.op == "packing":
            bag = b.packing
            count = len(task.get("outstanding", [])) + len(
                (task.get("reply") or {}).get("quotes", [])
            )
            require(
                bag
                and count
                and not pending
                and not external
                and len(set(bag.packed)) == len(bag.packed)
                and all(0 <= i < count for i in bag.packed)
            )
            task["packing"] = dict(bag.model_dump(), time=visit_time())
            event = "Saved personal pickup check"
        elif b.op == "issue_link":
            reply_token = reply_links.issue(task, b, account)
            event = "Created private reply link"
        elif b.op == "revoke_link":
            require(account and task.get("link"))
            del task["link"]
            event = "Revoked private reply link"
        elif b.op == "reject_reply":
            require(account and external)
            del task["external"]
            event = "Discarded unverified reply"
        elif b.op == "ask":
            ticket = can_ask(task, account)
            require(ticket["version"] == proposal["ticket_version"])
            offer = follow_up_status(task)
            require(
                offer.get("offer") == proposal.get("offer")
                and bool(offer.get("clears_due")) == proposal.get("clears_due", False)
            )
            if offer.get("clears_due"):
                set_reminder(task, "")
            ticket["version"] += 1
            ticket["status"] = "received"
            ticket["events"].append(
                {
                    "time": int(time.time()),
                    "status": "question",
                    "text": proposal["source"],
                    "actor": account.handle if account else "Student (example)",
                }
            )
            event = (
                "Question shared with office"
                if account
                else "Office simulation · question"
            )
            if offer.get("offer"):
                event = (
                    "Follow-up shared with office"
                    if account
                    else "Office simulation · follow-up"
                )
        elif account and b.op in ("submit_ticket", "share_response", "reopen_ticket"):
            student_ticket(task, b, account)
            event = "Office · " + task["ticket"]["events"][-1]["status"]
        elif b.op in ("submit_ticket", "seen", "respond", "announce"):
            require(not account)
            office(task, b)
            event = "Office simulation · " + task["ticket"]["status"]
        elif b.op == "cancel":
            task.pop("link", None)
            task.pop("external", None)
            task.update(previous_stage=task["stage"], stage="Cancelled")
            set_reminder(task, "")
        elif b.op == "reopen":
            pass
        elif b.op == "priority":
            task["priority"] = not task.get("priority", False)
        elif b.op == "category":
            require(b.category in CATEGORIES)
            task["category"] = b.category
        elif b.op in ("schedule", "deadline"):
            require(not b.text or date.fromisoformat(b.text).isoformat() == b.text)
            if b.op == "schedule":
                set_reminder(task, b.text)
            else:
                task["deadline"] = b.text
            require(
                not (task["due"] and task.get("deadline"))
                or task["due"] <= task["deadline"]
            )
        elif b.op == "resolve":
            require(b.part is not None and b.part < len(task.get("outstanding", [])))
            require(b.decision in ("", "resolved", "superseded"))
            event = b.decision or "resolve"
            detail["evidence"] = task["outstanding"].pop(b.part)
            if task.get("carry"):
                prior = task["carry"].pop(b.part)
                recover_channel(task, prior)
                if prior.get("channel"):
                    detail["channel"] = prior["channel"]
        elif b.op == "waiting":
            require(
                task["stage"] != "Waiting"
                and not pending
                and not task.get("outstanding")
                and all(task.get("checked", []))
            )
            task["stage"] = "Waiting"
        elif b.op == "check":
            require(
                b.part is not None
                and b.part < len(task.get("checked", []))
                and task["stage"] != "Waiting"
            )
            task["checked"][b.part] = not task["checked"][b.part]
            detail.update(
                evidence=task["reply"]["quotes"][b.part], done=task["checked"][b.part]
            )
            if task["reply"].get("channel"):
                detail["channel"] = task["reply"]["channel"]
        elif b.op == "complete":
            require(task.get("ticket", {}).get("status") not in ("received", "seen"))
            if account and "ticket" in task:
                require(task["ticket"]["status"] in ("resolved", "rejected"))
            require(
                not pending
                and not task.get("outstanding")
                and all(task.get("checked", []))
            )
            task.update(stage="Completed")
            set_reminder(task, "")
        elif b.op == "accept" and proposal.get("purpose") == "notice":
            notice_steps.apply(task, proposal, b, STEP_TYPES)
            event = "Added notice requirements"
        elif b.op == "accept":
            if external:
                require(account and proposal.get("channel") == "Unverified reply link")
                del task["external"]
                event = "Reviewed unverified reply"
            if pending and proposal["source"] == pending:
                task["ticket"]["pending"] = ""
                proposal["ticket_version"] = task["ticket"]["version"]
            stage = "Clarify" if proposal["kind"] == "unclear" else "Action required"
            proposal["recorded"] = int(time.time())
            proposal.pop("preview")
            if b.roles is not None:
                require(
                    len(b.roles) == len(proposal["quotes"])
                    and set(b.roles) <= STEP_TYPES
                )
                proposal["roles"] = b.roles
            if task["reply"]:
                preserve_steps(task)
            set_reminder(task, "")
            task.update(
                stage=stage,
                reply=proposal,
                checked=[False] * len(proposal["quotes"]),
            )
        else:
            raise ValueError()
        task["history"] = (
            task["history"] + [{"event": event, "time": int(time.time()), **detail}]
        )[-30:]

    return reply_token


def identity(token):
    return hashlib.sha256(token.encode()).hexdigest()


def linked_task(request, path, link):
    """Return only the task bound to the current session and unchanged desk."""
    try:
        visitor = request.state.visitor
        key = request.cookies.get(COOKIE, "")
        owner = (
            visitor.account.owner if visitor.account else identity(key) if key else None
        )
        if not owner or owner != visitor.desk_binding:
            return None
        version, items = store(path, owner, account=visitor.account)
        if version == link["version"] and 0 <= link["index"] < len(items):
            return items[link["index"]]
    except (AttributeError, sqlite3.Error, OSError, ValueError, KeyError, TypeError):
        return None
    return None


def linked_current(request, path, link):
    return linked_task(request, path, link) is not None


def register(app, provider, path, clock, prepare, search_provider, *, allow_links=True):
    path = postgres.target(path)

    @app.post("/api/tasks")
    async def tasks(request: Request):
        v = request.state.visitor
        if v.busy:
            return JSONResponse({"error": "Wait for the active request."}, 429)
        v.busy = True
        diag = {}
        try:
            b = Command.model_validate(strict(await request.body()))
            if not allow_links and b.op in ("issue_link", "revoke_link"):
                return JSONResponse({"error": "Only the assigned office is available."}, 403)
            require((b.packing is not None) == (b.op == "packing"))
            require_current()
            previous = getattr(v, "proposal", None)
            account = v.account
            if account:
                if account.role != "student" or b.op in ("seen", "respond", "announce"):
                    return JSONResponse({"error": "Access denied."}, 403)
                owner = account.owner
                version, items = store(path, owner, account=account)
            else:
                raw = request.cookies.get(COOKIE)
                raw = raw if raw and re.fullmatch(r"[a-zA-Z0-9_-]{43}", raw) else None
                version, items = store(path, identity(raw)) if raw else (0, [])
                if not version and not (
                    raw and previous and previous[0] == identity(raw)
                ):
                    raw = None
                token = raw or secrets.token_urlsafe(32)
                owner = identity(token)
            proposal = None
            reply_token = None
            if b.op in ("find_preview", "find_source"):
                if b.version != version:
                    raise Conflict()
                require(b.index is not None and b.index < len(items))
                task = items[b.index]
                require(task["stage"] not in CLOSED)
                if task.get("link") and not reply_links.active(task, account):
                    task.pop("link", None)
                result = await source_search.lookup(v, search_provider, task, owner, b, clock)
                require_current()
                if store(path, owner, account=account)[0] != version:
                    raise Conflict()
                return JSONResponse(result)
            v.search_consent = None
            if b.op == "discard":
                v.proposal = None
            elif b.op == "export":
                return JSONResponse(export_desk(items))
            elif b.op != "list":
                if b.version != version:
                    raise Conflict()
                v.proposal = None
                if b.op in ("prepare", "begin"):
                    if b.revision != v.state["revision"]:
                        raise Conflict()
                    require(b.index is not None and b.index < len(items))
                    task = items[b.index]
                    require(task["stage"] not in CLOSED)
                    link = {"version": version, "index": b.index}
                    if b.op == "begin":
                        require(
                            task["stage"] in ("Open", "Clarify")
                            and not task.get("body")
                            and not task.get("ticket")
                            and not task.get("reply")
                            and not task.get("messages")
                        )
                        link["first"] = True
                    v.state = prepare(v.state, task, link)
                    v.notice_preview = None
                    v.desk_binding = owner
                elif b.op == "notice_steps":
                    if not notice_steps.current(v, b.preview):
                        raise Conflict()
                    require(
                        b.index is not None
                        and b.index < len(items)
                        and items[b.index]["stage"] not in CLOSED
                    )
                    selected = items[b.index]
                    if not reply_links.active(selected, account):
                        selected.pop("link", None)
                    proposal = notice_steps.propose(v, items[b.index], b)
                    v.proposal = (owner, version, proposal)
                elif b.op == "question":
                    require(
                        b.index is not None
                        and b.index < len(items)
                        and 0 < len(b.text.strip()) <= 500
                    )
                    require(
                        not re.search(
                            r"[\x00-\x1f\x7f\u202a-\u202e\u2066-\u2069]", b.text
                        )
                    )
                    ticket = can_ask(items[b.index], account)
                    offer = follow_up_status(items[b.index])
                    proposal = {
                        "purpose": "question",
                        "offer": offer.get("offer"),
                        "clears_due": bool(offer.get("clears_due")),
                        "index": b.index,
                        "source": b.text.strip(),
                        "preview": secrets.token_urlsafe(20),
                        "ticket_version": ticket["version"],
                    }
                    v.proposal = (owner, version, proposal)
                elif b.op in ("plan", "suggest", "lines"):
                    require(b.text.strip())
                    if b.op == "suggest":
                        require(
                            b.index is not None
                            and b.index < len(items)
                            and items[b.index]["stage"] not in CLOSED
                        )
                        received = items[b.index].get("external")
                        if received:
                            require(account and b.decision == "link" and not b.ai)
                            original = received["text"]
                            if received.get("voice_until"):
                                # An attached manual transcript may add lines, never rewrite the respondent's text.
                                require(
                                    not original
                                    or b.text == original
                                    or b.text.startswith(original + "\n")
                                )
                            else:
                                require(b.text == original)
                        else:
                            require(b.decision != "link")
                    else:
                        require(b.index is None and b.ai == (b.op == "plan"))
                    if b.ai:
                        require(provider.live)
                        data = await infer(provider, b.op, b.text, diag)
                        require_current()
                    else:
                        data = {
                            "kind": "manual review",
                            "quotes": [
                                line.strip()
                                for line in b.text.splitlines()
                                if line.strip()
                            ],
                            "tamil": "",
                        }
                    require(1 <= len(data["quotes"]) <= 12)
                    if b.op == "suggest" and received:
                        data.update(
                            channel="Unverified reply link",
                            transcribed=b.text != received["text"],
                            original=received["text"],
                            received=received["received"],
                        )
                    if b.op == "lines":
                        data = {"quotes": data["quotes"]}
                    if clock() >= v.expires or v.state["nonce"] != request.headers.get(
                        "x-nonce"
                    ):
                        raise Conflict()
                    proposal = dict(
                        data,
                        index=b.index,
                        source=b.text,
                        preview=secrets.token_urlsafe(20),
                    )
                    v.proposal = (owner, version, proposal)
                else:
                    if b.op in ("accept", "ask") and (
                        not previous
                        or previous[:2] != (owner, version)
                        or b.preview != previous[2]["preview"]
                        or (
                            previous[2].get("purpose") == "notice"
                            and not notice_steps.current(v, previous[2]["ref"])
                        )
                        or (
                            (b.op == "ask")
                            != (previous[2].get("purpose") == "question")
                        )
                        or (
                            b.op == "ask"
                            and (
                                b.text != previous[2]["source"]
                                or b.index != previous[2]["index"]
                            )
                        )
                    ):
                        raise Conflict()
                    if b.op == "erase":
                        items = [] if account else None
                    else:
                        if (
                            b.op == "save"
                            and "linked" in v.state
                            and getattr(v, "desk_binding", None) != owner
                        ):
                            raise Conflict()
                        reply_token = update(
                            items,
                            b,
                            v.state,
                            previous[2] if previous else None,
                            account,
                        )
                    version, items = store(path, owner, version, items, account=account)
                    if b.op == "erase":
                        v.notice_steps = None
                    if b.op == "save" and "linked" in v.state:
                        v.state["linked"].update(version=version, saved=b.digest)
            decorated = [
                {
                    **reply_links.present(entry, account),
                    "follow_up": follow_up_status(entry),
                }
                if isinstance(entry, dict)
                else entry
                for entry in items
            ]
            response = JSONResponse(
                {
                    "items": decorated,
                    **({"reply_token": reply_token} if reply_token else {}),
                    "version": version,
                    "proposal": proposal,
                    "diagnostic": diag or None,
                    "schema_version": SCHEMA_VERSION,
                }
            )
            response.headers["X-Desk-Time"] = str(visit_time())
            if not account and b.op == "erase":
                response.delete_cookie(COOKIE)
            elif not account and b.op not in ("list", "discard"):
                response.set_cookie(
                    COOKIE, token, httponly=True, samesite="strict", max_age=TTL
                )
            return response
        except Conflict:
            return JSONResponse(
                {"error": "Task changed. Refresh the desk and review again."}, 409
            )
        except Unavailable as e:
            return JSONResponse({"error": str(e), "diagnostic": diag or None}, 503)
        except (ValueError, RecursionError, TypeError, KeyError):
            return JSONResponse(
                {
                    "diagnostic": diag or None,
                    "error": "Check the input or use manual review. No changes saved.",
                },
                422,
            )
        except (OSError, sqlite3.Error):
            return JSONResponse(
                {"error": "Local storage unavailable. Check disk access."}, 503
            )
        finally:
            v.busy = False
