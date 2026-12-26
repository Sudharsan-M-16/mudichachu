"""Review complete lines against a saved request without rewriting the approval."""

import re
import secrets
import time

from .documents import compare_with_facts, comparison_scope, extract_notice_facts
from .domain import require

CHANNELS = {
    "pasted-notice": "Pasted notice",
    "uploaded-text-notice": "Text file",
    "document-ai-page-1": "Document AI · page 1",
}
CONTROL = re.compile(r"[\x00-\x08\x0b-\x1f\x7f\u200b\u2028-\u202e\u2066-\u2069]")


def remember(visitor, notice, origin, source):
    lines = notice["source_lines"]
    if (
        not lines
        or notice["prompt_injection_warnings"]
        or notice["invalid_dates"]
        or notice["missing_years"]
    ):
        return
    if any(CONTROL.search(q) or len(q) > 400 for q in lines):
        return
    if len(set(lines)) != len(lines):
        return
    ref = secrets.token_urlsafe(24)
    visitor.notice_steps = (
        ref,
        visitor.state["nonce"],
        notice,
        CHANNELS[origin],
        source,
    )
    return ref


def current(visitor, ref):
    stored = getattr(visitor, "notice_steps", None)
    return stored and stored[0] == ref and stored[1] == visitor.state["nonce"]


def blocked(task):
    return any(step.get("conflict") for step in task.get("carry", []))


def labelled(lines):
    """Scope each complete line before any display limit or date deduplication."""
    rows = {"amounts": [], "deadlines": []}
    for line in lines:
        if len(line) >= 200:
            continue
        scoped = comparison_scope(extract_notice_facts(line))
        for key, entries in rows.items():
            entries.extend(r for r in scoped[key] if r["role"] != "notice_only")
    return rows


def active(task):
    # The requester may have left a line as context only, or since superseded it.
    return labelled(
        q
        for q, row in zip(
            task.get("outstanding", []), task.get("carry", []), strict=False
        )
        if row.get("channel") in CHANNELS.values()
    )


def needs_review(task, facts):
    return blocked(task) or bool(compare_with_facts(active(task), facts)["conflicts"])


def propose(visitor, task, cmd):
    ref, _, notice, channel, source = visitor.notice_steps
    require(
        not cmd.text
        and not cmd.ai
        and not task.get("ticket", {}).get("pending")
        and not task.get("external")
        and not task.get("link")
    )
    prior = task.get("notices", [])
    require(
        len(prior) < 8 and all(row["quotes"] != notice["source_lines"] for row in prior)
    )
    scoped = labelled(notice["source_lines"])
    previous = active(task)
    different = compare_with_facts(scoped, task.get("facts", []))["conflicts"]
    conflicts = [
        {
            "current": row["request_value"],
            "line": row["notice_line"],
            "role": row["role"],
            "from": row["request_quote"],
        }
        for row in different
    ]
    # Two applicable lines can contradict each other even before an approval.
    for role in ("request_date", "application_deadline", "amount"):
        lines = [
            x for x in scoped["deadlines"] + scoped["amounts"] if x["role"] == role
        ]
        earlier = [
            x for x in previous["deadlines"] + previous["amounts"] if x["role"] == role
        ]
        for entry in lines:
            different_line = next(
                (x["line"] for x in earlier if x["value"] != entry["value"]), None
            )
            if different_line and not any(
                c["line"] == entry["line"] for c in conflicts
            ):
                conflicts.append(
                    {
                        "current": None,
                        "line": entry["line"],
                        "role": role,
                        "from": different_line,
                    }
                )
        if len({x["value"] for x in lines}) > 1:
            for entry in lines:
                if not any(c["line"] == entry["line"] for c in conflicts):
                    conflicts.append(
                        {
                            "current": None,
                            "line": entry["line"],
                            "role": role,
                            "from": "Another line in the same notice",
                        }
                    )
    return {
        "purpose": "notice",
        "ref": ref,
        "index": cmd.index,
        "preview": secrets.token_urlsafe(20),
        "source": source,
        "quotes": notice["source_lines"],
        "already_open": [
            q for q in notice["source_lines"] if q in task.get("outstanding", [])
        ],
        "channel": channel,
        "conflicts": conflicts,
    }


def apply(task, proposal, cmd, kinds):
    lines = proposal["quotes"]
    require(cmd.roles and len(cmd.roles) == len(lines) and not cmd.choices)
    conflicts = {c["line"] for c in proposal["conflicts"]}
    require(cmd.decision == ("verify" if conflicts else ""))
    carry = task.setdefault(
        "carry", [{"role": "action", "source": q} for q in task.get("outstanding", [])]
    )
    backlog = task.setdefault("outstanding", [])
    old_count = len(backlog)
    matched = set()
    for q, role in zip(lines, cmd.roles, strict=True):
        if q in conflicts:
            require(role == "clarify")
            matched.add(q)
        if role == "skip":
            continue
        require(role in kinds and q not in backlog)
        backlog.append(q)
        carry.append(
            {
                "role": role,
                "source": proposal["source"],
                "channel": proposal["channel"],
                "conflict": q in conflicts,
            }
        )
    require(
        matched == conflicts
        and old_count < len(backlog) <= 36
        and len(carry) == len(backlog)
    )
    task.setdefault("notices", []).append(
        {k: proposal[k] for k in ("source", "quotes", "channel", "conflicts")}
        | {"roles": cmd.roles, "time": int(time.time())}
    )
    # A saved task can still need its first approved draft. Leave that path open.
    if task.get("body") or task.get("reply"):
        task["stage"] = "Action required"
