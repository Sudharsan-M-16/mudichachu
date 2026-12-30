import asyncio
import copy
import hashlib
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager, suppress

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import accounts as identity
from . import (
    desk_audio,
    dubbing,
    extensions,
    fixtures,
    notice_steps,
    postgres,
    reply_links,
    tasks,
    voice_agent,
)
from .composition import basic, suggestion
from .domain import (
    Draft,
    Extraction,
    Fact,
    check,
    claim_risk,
    decorate,
    diagnostic,
    explicit_value,
    fill,
    require,
    safe_question,
    validate_slots,
    verify,
)
from .provider import IncompleteExtraction, Unavailable, configured, strict
from .review import INVALID, explain, listen, propose
from .structured import masked_points
from .verification import Prism
from .visitors import TTL, SessionEnded, Visitors, authority, require_current

FIELDS = {
    "interpret": {"text"},
    "compare": {"text"},
    "attach": {"preview", "review"},
    "dismiss": {"preview", "review"},
    "prism": {"consent", "digest"},
    "resolve": {"choice"},
    "confirm": {"include"},
    "draft": set(),
    "recover": {"request"},
    "edit": {"subject", "body"},
    "speak": {"digest"},
    "listen": {"digest"},
    "copy": {"digest"},
    "nudge": {"digest"},
    "approve": {"review", "digest", "ack"},
    "correct": {"text", "spoken", "fact_id"},
    "reset": set(),
    "accept": set(),
    "cancel": set(),
    "hear": {"file", "purpose", "consent", "language", "raw"},
}


# Only fixed route names may enter restricted-host diagnostics. Never log paths,
# parameters, account handles, request content or reply capabilities.
LOG_OPERATIONS = frozenset(FIELDS) | {
    "state", "account/login", "account/logout", "office", "office/handover", "tasks", "desk/voice",
    "capabilities", "workflows", "translate", "notice/analyze", "verify/advisory",
    "reply/open", "reply/answer", "reply/audio",
}


def local_origin():
    value = os.environ.get("MUDICHACHU_ORIGIN", "http://127.0.0.1:8000")
    if re.fullmatch(
        r"https://(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}", value
    ):
        return value
    if value not in ("http://127.0.0.1:8000", "http://127.0.0.1:8001"):
        raise ValueError("Expected a loopback origin or exact HTTPS origin")
    return value


ORIGIN = local_origin()


def initial():
    return {
        "nonce": secrets.token_hex(24),
        "revision": 0,
        "example": fixtures.example,
        "examples": [
            fixtures.example,
            fixtures.refund,
            fixtures.general,
            fixtures.leave,
        ],
        "items": [],
        "sources": [],
        "stage": "input",
        "subject": "",
        "body": "",
        "digest": "",
        "approved": False,
        "issues": [],
        "warning": False,
        "caption": "",
        "audio": "",
        "notice": "",
        "question": "",
        "workflow": "",
        "recipient": "",
        "pending": None,
        "comparison": None,
        "conflict": False,
        "decision": "",
        "attempts": 0,
        "questions": 0,
        "serial": 0,
        "diagnostic": None,
        "draft_errors": 0,
        "composition": "",
        "suggestion": "",
        "needs_request": False,
    }


def failure(code, message, status=422, **details):
    return JSONResponse(
        {"error": {"code": code, "message": message, "retryable": False, **details}},
        status,
    )


def invalidate(s):
    s.update(
        approved=False,
        caption="",
        audio="",
        synthesized=False,
        attempts=0,
        notice="",
        digest="",
    )
    s.pop("copy", None)
    s.pop("advisory", None)


def source(s, text, kind):
    require(
        type(text) == str
        and text.strip()
        and len(text) <= 2000
        and len(s["sources"]) < 60
    )
    record = {"id": "s" + str(len(s["sources"]) + 1), "text": text, "kind": kind}
    s["sources"].append(record)
    return record


def install(s, subject, body):
    Draft(subject=subject, body=body)
    require(
        subject.strip()
        and body.strip()
        and subject == subject.strip()
        and len(subject.splitlines()) == 1
        and not any(ord(c) < 32 and c != "\n" for c in subject + body)
        and not set("{}") & set(subject + body)
    )
    missing = s.get("neutral_body")
    s["needs_request"] = bool(
        missing and " ".join(body.split()) == " ".join(missing.split())
    )
    invalidate(s)
    issues, warning, _ = check(subject, body, facts(s))
    digest = hashlib.sha256(
        json.dumps([s["revision"], subject, body], ensure_ascii=False).encode()
    ).hexdigest()
    s.update(
        subject=subject,
        body=body,
        stage="review",
        digest=digest,
        issues=issues,
        warning=warning or claim_risk(subject, body),
    )


def facts(s):
    return [i for i in s["items"] if "role" in i]


async def apply(s, a, b, provider, current):
    stage = s["stage"]
    if a == "reset":
        new = initial()
        s.clear()
        s.update(new)
    elif a == "hear":
        purpose = b["purpose"]
        require(
            provider.live
            and b["consent"] == "yes"
            and purpose in ("source", "correction")
        )
        require(
            stage == "review"
            if purpose == "correction"
            else stage in ("input", "clarify", "unsupported")
        )
        text = await provider.hear(b["raw"], b["language"])
        src = source(s, text, "spoken" if purpose == "correction" else "transcript")
        s["heard"] = src
        if purpose == "correction":
            install(s, s["subject"], s["body"])
    elif a == "interpret":
        require(
            stage in ("input", "clarify", "unsupported", "ready")
            and not s["comparison"]
        )
        src = source(s, b["text"], "typed")
        if len(s["sources"]) > 1:
            src["supersedes"] = s["sources"][-2]["id"]
        response = await provider.chat(
            "extract", {"sources": [src], "clarification_count": s["questions"]}
        )
        e = Extraction.model_validate(response)
        invalidate(s)
        s.update(
            stage=e.state,
            workflow=e.workflow,
            recipient=e.recipient,
            question=e.question,
            items=[],
            pending=None,
            subject="",
            body="",
        )
        if e.state == "clarify":
            require(e.question and s["questions"] < 2, "semantic", "question")
            s["question"] = safe_question(e.question)
            s["questions"] += 1
        elif e.state == "ready":
            require(
                e.recipient
                and e.workflow != "unsupported"
                and e.points
                and not e.question
            )
            roles = set()
            for index, f in enumerate(e.facts):
                path = f"facts.{index}"
                require(f.source_id == src["id"], "evidence", path + ".source_id")
                verify(f, src["text"], e.workflow, path)
                role = f.role if f.role != "other" else f.label.lower()
                require(role not in roles, "semantic", path + ".role")
                roles.add(role)
                s["serial"] += 1
                s["items"].append(decorate(f, "fact_" + str(s["serial"])))
            for index, p in enumerate(e.points):
                path = f"points.{index}"
                require(p.source_id == src["id"], "evidence", path + ".source_id")
                require(
                    p.quote.strip() and src["text"].count(p.quote) == 1,
                    "evidence",
                    path + ".quote",
                )
                require(p.text.strip(), "semantic", path + ".text")
                s["serial"] += 1
                s["items"].append(p.model_dump() | {"id": "p" + str(s["serial"])})
    elif a == "dismiss":
        require(stage == "ready" and not s["comparison"] and b.get("review") is True)
        s["notice"] = "Kept your original details. The notice was set aside."
    elif a == "attach":
        require(stage == "ready" and not s["comparison"] and b.get("review") is True)
        row = b["bound"]
        src = source(s, row["line"], "notice")
        matches = [f for f in facts(s) if f["role"] == row["role"]]
        require(len(matches) == 1)
        old = matches[0]
        candidate = Fact(
            kind=old["kind"],
            role=old["role"],
            label=old["label"],
            value=row["value"],
            quote=row["quote"],
            source_id=src["id"],
        )
        verify(candidate, src["text"], s["workflow"])
        conflict = candidate.value != old["value"]
        s.update(
            comparison={
                "request": old,
                "notice": decorate(candidate, old["id"]),
                "line": row["line"],
            },
            conflict=conflict,
            decision="" if conflict else "match",
        )
    elif a == "compare":
        require(stage == "ready" and not s["comparison"])
        deadline = [item for item in facts(s) if item["role"] == "application_deadline"]
        require(len(deadline) == 1)
        old = deadline[0]
        src = source(s, b["text"], "notice")
        match = re.fullmatch(
            r"Internship (?:application )?deadline: ([^\r\n]+)",
            src["text"].strip(),
            re.IGNORECASE,
        )
        require(match)
        quote = match[1].strip().removesuffix(".")
        candidate = Fact(
            kind="date",
            role=old["role"],
            label=old["label"],
            source_id=src["id"],
            quote=quote,
            value=explicit_value(quote),
        )
        verify(candidate, src["text"], s["workflow"])
        conflict = candidate.value != old["value"]
        s.update(
            comparison={"request": old, "notice": decorate(candidate, old["id"])},
            conflict=conflict,
            decision="" if conflict else "match",
        )
    elif a == "resolve":
        require(
            stage == "ready" and s["conflict"] and b["choice"] in ("request", "notice")
        )
        chosen = s["comparison"][b["choice"]]
        s["items"] = [chosen if i["id"] == chosen["id"] else i for i in s["items"]]
        s.update(conflict=False, decision=b["choice"])
    elif a == "confirm":
        require(not s["conflict"])
        require(stage == "ready" and type(b["include"]) == list)
        items = [i for i in s["items"] if i["id"] in b["include"]]
        require(len(items) == len(b["include"]) and any("text" in i for i in items))
        s.update(items=items, stage="confirmed", draft_errors=0)
    elif a in ("draft", "recover"):
        require(stage == "confirmed")
        recover = a == "recover"
        require(bool(s["draft_errors"]) == recover)
        fs = facts(s)
        data = {
            "workflow": s["workflow"],
            "recipient": s["recipient"],
            "points": [i["text"] for i in s["items"] if "text" in i],
            "slots": [{k: i[k] for k in ("token", "role", "label")} for i in fs],
        }
        greeting = (
            "Dear Professor," if s["recipient"] == "professor" else "Dear Office Team,"
        )

        def render(d):
            validate_slots(d.subject, [], "subject")
            # Validate any legacy model tokens before discarding their placement.
            tokens = [f["token"] for f in fs]
            validate_slots(d.body, tokens)
            prose = [line for line in d.body.splitlines() if line not in tokens]
            request = "\n".join(prose).strip()
            opening = {
                "certificate": "I am following up on my certificate request.",
                "reimbursement": "I am following up on my reimbursement claim.",
            }.get(s["workflow"], "")
            if request.lower().startswith(
                ("i am following up", "i'm following up", "i am writing")
            ):
                first, separator, rest = request.partition(". ")
                opening, request = (first + ".", rest) if separator else (request, "")
            lines = fill("\n".join(tokens), fs, "line") if tokens else ""
            filled = (
                "\n\n".join(filter(None, (opening, lines, request)))
                if tokens
                else "\n".join(prose)
            )
            require(
                len(d.body.split()) < 100
                and any(
                    line.strip() and "{" not in line for line in d.body.splitlines()
                )
            )
            body = greeting + "\n\n" + filled + "\n\nThank you."
            issues, warning, _ = check(d.subject, body, fs)
            require(not issues and not warning)
            install(s, d.subject, body)

        if recover:
            render(basic(s["workflow"], b["request"], fs))
            source(s, b["request"], "manual")
            s.update(
                composition="basic",
                notice="Basic draft · check your request before approval.",
            )
        else:
            try:
                if "draft" in getattr(provider, "structured_tasks", ()) and fs:
                    context = [
                        s["comparison"]["request"]
                        if s["decision"] == "notice"
                        and f["role"] == "application_deadline"
                        else f
                        for f in fs
                    ]
                    data["points"] = masked_points(data["points"], context)
                render(Draft.model_validate(await provider.chat("draft", data)))
            except INVALID as error:
                s["diagnostic"] = diagnostic("draft", error, "body")
                s.update(
                    draft_errors=1,
                    suggestion=suggestion(s["workflow"], data["points"]),
                    notice="Draft rejected. Your details are safe. Check the request below to build a basic email locally.",
                )
                return
            s["composition"] = "ai" if provider.live else "fixture"
        s["original"] = s["body"]
        s["original_subject"] = s["subject"]
    elif a == "prism":
        require(
            stage == "review"
            and b.get("consent") is True
            and not s["approved"]
            and not s.get("advisory")
            and not s["issues"]
        )
        if not getattr(provider, "enabled", lambda k: False)("prism"):
            raise Unavailable("Prism is unavailable. Check the wording yourself.")
        context = "\n".join(i.get("line") or i["quote"] for i in s["items"])
        result = await Prism(provider).verify(
            confirmed_context=context, subject=s["subject"], body=s["body"]
        )
        s["advisory"] = result
        s["warning"] = s["warning"] or result["requires_ack"]
    elif a == "speak":
        require(stage == "review")
        await explain(s, facts(s), provider)
    elif a == "listen":
        require(stage == "review")
        await listen(s, provider)
    elif a == "correct":
        require(stage == "review" and not s["issues"])
        if b.get("spoken") is True:
            src = s.pop("heard")
            require(src["kind"] == "spoken" and b["text"] == src["text"])
        else:
            src = source(s, b["text"], "manual")
        pending = propose(facts(s), src, b, s["workflow"])
        install(s, s["subject"], s["body"])
        if pending:
            s.update(pending=pending, stage="pending")
        else:
            s["notice"] = "Ambiguous correction. Name the role and one new value."
    elif a in ("accept", "cancel"):
        require(stage == "pending")
        change = s.pop("pending")
        s["pending"] = None
        if a == "accept":
            old, new = change["old"], change["new"]
            s["items"][s["items"].index(old)] = new
            if (
                s["subject"] != s["original_subject"]
                or s["body"] != s["original"]
                or old["line"] not in s["body"].splitlines()
            ):
                invalidate(s)
                s.update(stage="confirmed", body="", subject="", draft_errors=0)
                return
            install(
                s,
                s["subject"],
                "\n".join(
                    new["line"] if line == old["line"] else line
                    for line in s["body"].splitlines()
                ),
            )
            s["original"] = s["body"]
        else:
            install(s, s["subject"], s["body"])
    elif a == "edit":
        s.pop("heard", None)
        require(stage == "review")
        install(s, b["subject"], b["body"])
    elif a in ("approve", "copy", "nudge"):
        require(
            stage == "review"
            and not s["needs_request"]
            and s["digest"]
            and not check(s["subject"], s["body"], facts(s))[0]
        )
        if a == "approve":
            require(
                b.get("review") is True and (not s["warning"] or b.get("ack") is True)
            )
            s["approved"] = True
        elif a == "nudge":
            require(
                s["approved"]
                and not s.get("nudge")
                and not s.get("linked", {}).get("first")
            )
            greeting = (
                "Dear Professor,"
                if s["recipient"] == "professor"
                else "Dear Office Team,"
            )
            lines = "\n".join(item["line"] for item in facts(s))
            body = "\n\n".join(
                filter(
                    None,
                    (
                        greeting,
                        "I wanted to check in about my request.",
                        lines,
                        "Could you let me know if there is an update?",
                        "Thank you.",
                    ),
                )
            )
            subject = (
                "Follow-up on " + s["subject"]
                if len(s["subject"]) <= 127
                else s["subject"]
            )
            install(s, subject, body)
            s.update(
                nudge=True,
                original=body,
                original_subject=subject,
                notice="Follow-up draft. Edit the wording and review it separately.",
            )
        else:
            require(s["approved"])
            s["copy"] = "Subject: " + s["subject"] + "\n\n" + s["body"]
    else:
        raise ValueError()


def prepare_task(old, task, link):
    """Reconstruct reviewable fact lines, never restore approval or readback."""
    s = initial()
    if link.get("first"):
        # The operator can revise this one span before interpretation. Never send
        # the whole plan (which can include other people or rejected tasks).
        s.update(
            nonce=old["nonce"],
            revision=old["revision"] + 1,
            linked=link,
            captured=task.get("evidence") or task["text"],
        )
        return s
    reply = task.get("reply")
    responding = bool(reply and task["stage"] != "Waiting")
    recipient = task.get("recipient")
    if recipient not in ("professor", "office", None):
        recipient = None
    s.update(
        nonce=old["nonce"],
        revision=old["revision"] + 1,
        linked=link,
        workflow=task.get("workflow", "general"),
        recipient=recipient,
        nudge=True,
        composition="local",
        context=task["text"] + ("\n" + reply["source"] if reply else ""),
    )
    for pos, f in enumerate(task.get("facts", []), 1):
        src = source(s, f["quote"], "snapshot")
        role = f["role"]
        require(role != "other" or "label" in f)
        fact = Fact(
            kind=f.get("kind", "amount" if role == "amount" else "date"),
            role=role,
            label=f.get("label", role),
            value=f["value"],
            source_id=src["id"],
            quote=f["quote"],
        )
        row = decorate(fact, "fact_" + str(pos))
        require(row["line"] == f["line"])
        s["items"].append(row)
    s["serial"] = len(s["items"])
    greeting = {"professor": "Dear Professor,", "office": "Dear Office Team,"}.get(
        recipient, "Hello,"
    )
    if responding:
        intro = "Thank you for your reply."
        ask = {
            "unclear": "Could you clarify what I need to provide and when?",
            "delayed": "When would be a good time to check back?",
            "accepted": "Could you confirm whether I need to do anything else?",
            "rejected": "Could you let me know whether I can revise my request?",
        }.get(
            reply["kind"],
            "Could you confirm how I should provide the requested information?",
        )
    else:
        intro = "I am following up on my earlier request."
        ask = "Could you please let me know its current status?"
    fallback_subject = (
        "Request for clarification" if responding else "Request for an update"
    )
    raw_title = " ".join(task["text"].splitlines()).strip()
    candidate = (
        (("Re: " if responding else "Follow-up on ") + raw_title)
        if task.get("body")
        else fallback_subject
    )
    safe_subject = (
        candidate
        if 0 < len(candidate) <= 140
        and not set("{}") & set(candidate)
        and not any(ord(c) < 32 for c in candidate)
        else fallback_subject
    )
    body = "\n\n".join(
        [greeting, intro, *[f["line"] for f in facts(s)], ask, "Thank you."]
    )
    install(s, safe_subject, body)
    s.update(
        original=s["body"],
        original_subject=s["subject"],
        notice="Local draft. Check the topic, recipient and wording before approval.",
    )
    return s


def create(
    provider=None,
    *,
    task_path=".local/tasks.sqlite3",
    clock=time.monotonic,
    accounts=False,
    dub_provider=None,
    voice_provider=None,
    rehearsal_origin=None,
    temporary_until=None,
):
    origin = rehearsal_origin or local_origin()
    provider = provider or fixtures.Offline()
    durable = isinstance(task_path, postgres.Postgres)
    if durable and (
        not accounts
        or provider.live
        or task_path.operator
        or voice_provider is not None
        or dub_provider is not None
        or temporary_until != task_path.hosted_until
        or rehearsal_origin != task_path.hosted_origin
    ):
        raise ValueError("PostgreSQL requires the restricted offline account service.")
    public = origin.startswith("https://")
    if voice_provider is not None and (public or not accounts or provider.live or dub_provider is not None):
        raise ValueError("Voice routing requires an isolated loopback student pilot")
    if dub_provider is not None and (public or not accounts or provider.live):
        raise ValueError("Dubbing requires an isolated loopback office pilot")
    if public and provider.live:
        raise ValueError("Hosted demo requires offline sample mode")
    if rehearsal_origin is not None or temporary_until is not None:
        from scripts.render_host import HOST

        require(public and accounts and type(temporary_until) is int)
        require(HOST.fullmatch(origin.removeprefix("https://")))
    # The search pilot has a separate, narrow grant. Keep every other
    # workflow on its offline adapter even when a search key is present.
    search_provider = provider
    if getattr(provider, "search_only", False):
        provider = fixtures.Offline()
    cookie = "__Host-mudichachu" if public else "mudichachu"
    visitors = Visitors(clock, initial, task_path if durable else None)

    async def reap():
        while True:
            if accounts and not durable:
                try:
                    await asyncio.to_thread(reply_links.purge_expired, task_path)
                except (sqlite3.Error, OSError):
                    # Read access already enforces expiry. Retry cleanup next
                    # sweep without disclosing database or clip identifiers.
                    print(
                        '{"operation":"clip_cleanup","status":"unavailable"}',
                        flush=True,
                    )
            await asyncio.sleep(15)
            visitors.expire()

    @asynccontextmanager
    async def lifespan(app):
        task = asyncio.create_task(reap())
        try:
            yield
        finally:
            task.cancel()
            with suppress(asyncio.CancelledError):
                await task
            if durable:
                task_path.close()

    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None, lifespan=lifespan)

    @app.middleware("http")
    async def guard(request, call_next):
        started = clock()
        try:
            response = await guarded(request, call_next)
        except sqlite3.Error:
            response = failure("STORAGE","Account storage unavailable.",503)
        except SessionEnded:
            response = failure(
                "SESSION", "Sign in again to resume your saved tasks.", 401
            )
        response.headers["Referrer-Policy"] = "no-referrer"
        response.headers.update(
            {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Permissions-Policy": (
                    "camera=(), geolocation=(), microphone=()"
                    if public
                    else "camera=(), geolocation=(), microphone=(self)"
                ),
                "Content-Security-Policy": "default-src 'self'; media-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
            }
        )
        if public:
            response.headers["Strict-Transport-Security"] = "max-age=31536000"
            path = request.url.path
            operation = path.removeprefix("/api/")
            if path.startswith("/api/"):
                print(
                    json.dumps(
                        {
                            "request_id": secrets.token_hex(8),
                            "operation": operation
                            if operation in LOG_OPERATIONS
                            else "unknown",
                            "status": response.status_code,
                            "latency_ms": round((clock() - started) * 1000),
                            "estimated_credits": 0,
                        }
                    ),
                    flush=True,
                )
        return response

    async def guarded(request, call_next):
        # Internal probes may carry a private host. No session or content here.
        if (
            public
            and request.method == "GET"
            and request.url.path == "/health"
            and "origin" not in request.headers
        ):
            return JSONResponse(health())
        if (
            len(request.headers.getlist("origin")) > 1
            or len(request.headers.getlist("host")) != 1
            or len(request.headers.getlist("x-nonce")) > 1
            or request.headers.get("host") != origin.split("://")[1]
            or request.headers.get("origin", origin) != origin
        ):
            return failure("ORIGIN", "Use the local workspace.", 403)
        issued = None
        guest = (
            accounts
            and request.method == "POST"
            and request.url.path in reply_links.GUEST
        )
        if guest and (
            request.url.query
            or len(request.headers.getlist("x-reply-key")) != 1
            or "x-nonce" in request.headers
            or "cookie" in request.headers
        ):
            return failure("SESSION", "Use a private reply link.", 403)
        if request.url.path.startswith("/api/") or request.method == "POST":
            peer = request.client.host if request.client else "unknown"
            # A shared bucket must never strand a signed-in user on a borrowed
            # device. Only the current holder can retire their own session.
            closing = False
            if (
                accounts
                and request.method == "POST"
                and request.url.path == "/api/account/logout"
                and request.headers.get("origin") == origin
            ):
                current, _ = visitors.find(request.cookies.get(cookie), False)
                closing = (
                    current is not None
                    and current.account is not None
                    and request.headers.get("x-nonce") == current.state["nonce"]
                )
            if (public or accounts) and not closing and (
                await asyncio.to_thread(task_path.limited, peer) if durable else visitors.limited(peer)
            ):
                return failure("RATE", "Please wait a minute.", 429)
            issue = request.method == "GET" and request.url.path == "/api/state"
            visitor, issued = (
                (None, None)
                if guest
                else visitors.find(request.cookies.get(cookie), issue)
            )
            if visitor is None and issue:
                return failure("FULL", "Sample busy. Please try later.", 503)
            request.state.visitor = visitor
        if request.method == "POST":
            size = request.headers.get("content-length", "")
            upload_path = request.url.path in (
                "/api/hear",
                "/api/desk/voice",
                "/api/desk/ask-voice",
                "/api/office/dub",
                "/api/notice/analyze",
            )
            max_bytes = (
                196608
                if request.url.path == "/api/desk/ask-voice"
                else 863000
                if guest and request.url.path == reply_links.ANSWER
                else 5_300_000
                if request.url.path == "/api/notice/analyze"
                else 1060000
                if upload_path
                else 32000
            )
            if (
                len(request.headers.getlist("content-length")) != 1
                or not size.isascii()
                or not size.isdecimal()
                or len(size) > 8
                or int(size) > max_bytes
                or "transfer-encoding" in request.headers
            ):
                return failure("SIZE", "Reduce the input size.", 413)
            if (
                request.headers.get("origin") != origin
                or not guest
                and (
                    visitor is None
                    or request.headers.get("x-nonce") != visitor.state["nonce"]
                )
            ):
                return failure(
                    "SESSION",
                    "Session expired or restarted. Reload to start again.",
                    403,
                )
            types = request.headers.getlist("content-type")
            media = types[0].split(";")[0].strip().lower() if len(types) == 1 else ""
            valid_media = (
                media in ("multipart/form-data", "application/json")
                if request.url.path == "/api/notice/analyze"
                else media == "multipart/form-data"
                if upload_path
                else media == "application/json"
            )
            if not valid_media:
                return failure("MEDIA", "Use the local form.", 415)
        if (
            accounts
            and not guest
            and (request.url.path.startswith("/api/") or request.method == "POST")
        ):
            if not visitor:
                return failure("SESSION", "Open the workspace first.", 403)
            try:
                gate = identity.access(task_path, visitors, request, visitor, issue)
            except (OSError, sqlite3.Error):
                return failure(
                    "STORAGE", "Account access is temporarily unavailable.", 503
                )
            if gate is not None:
                return gate
            if issue and visitor.expires <= clock():
                visitor, issued = visitors.find(None, True)
                request.state.visitor = visitor
        user = getattr(getattr(request.state, "visitor", None), "account", None)
        if user and request.url.path != "/api/account/logout":
            # The credential can expire, rotate or be revoked during an upload
            # or remote job. Check again before dispatch, save and disclosure.
            def check():
                try:
                    if (
                        visitor.account is user
                        and visitor.expires > clock()
                        and identity.active(task_path, user)
                    ):
                        return user
                except (OSError, sqlite3.Error):
                    pass
                visitor.expires = 0
                raise SessionEnded

            with authority(check):
                response = await call_next(request)
                check()
        else:
            response = await call_next(request)
        if issued:
            response.set_cookie(
                cookie,
                issued,
                max_age=TTL,
                secure=public,
                httponly=True,
                samesite="strict",
            )
        return response

    @app.get("/ready")
    def ready():
        if accounts and not identity.ready(task_path):
            return failure("STORAGE", "Account store unavailable.", 503)
        return health()

    @app.get("/health")
    def health():
        return {"ok": True, "mode": "live" if provider.live else "offline"}

    def snapshot(state, visitor):
        result = state | health()
        if pending := extensions.review_pending(visitor):
            result["notice_review"] = pending
        if accounts:
            result["accounts"] = True
            result["session_seconds"] = max(0, int(visitor.expires - clock()))
            if temporary_until is not None:
                result["temporary_until"] = temporary_until
                if durable:
                    result["persistent_desk"] = True
                result["session_seconds"] = min(
                    result["session_seconds"], max(0, int(temporary_until - time.time()))
                )
            result["account"] = visitor.account.public() if visitor.account else None
            if (
                visitor.account and visitor.account.role == "student" and voice_provider
                and (offer := voice_provider.offer(visitor.account.handle))
            ):
                result["voice_question"] = offer
            if visitor.account and visitor.account.role == "staff" and dub_provider and dub_provider.enabled():
                result["pickup_dub"] = True
            if visitor.account and visitor.account.role == "staff" and provider.live:
                result["dictate"] = getattr(provider, "enabled", lambda _k: False)(
                    "dictate"
                )
        can_search = not accounts or (
            visitor.account and visitor.account.role == "student"
        )
        if (
            can_search
            and search_provider.live
            and getattr(search_provider, "enabled", lambda _k: False)("search")
        ):
            result["search_available"] = True
        if result["digest"]:
            result["binding"] = {
                "revision": state["revision"],
                "digest": state["digest"],
                "locale": "ta-IN",
            }
        return result

    @app.get("/api/state")
    async def current(request: Request):
        return snapshot(request.state.visitor.state, request.state.visitor)

    if accounts:
        identity.register(app, task_path, visitors, cookie, public)
        if voice_provider:
            if getattr(voice_provider, "streaming", False):
                from . import live_voice

                live_voice.register(app, voice_provider, task_path, clock, visitors, origin, cookie)
            else:
                voice_agent.register(app, voice_provider, task_path, clock)
        if dub_provider:
            dubbing.register(app, dub_provider, task_path)
        if temporary_until is None:
            reply_links.register(app, task_path)
    extensions.register(
        app, provider, public=public and not accounts, facts_fn=facts, accounts=accounts,
        search_provider=search_provider,
    )
    if not public or accounts:
        tasks.register(
            app, provider, task_path, clock, prepare_task, search_provider,
            allow_links=temporary_until is None,
        )
        desk_audio.register(app, provider, task_path, clock)

    @app.post("/api/{action}")
    async def mutate(action: str, request: Request):
        visitor = request.state.visitor
        reserved = False
        processing = False
        stale = failure("STALE_REVISION", "Review the current version.", 409)
        try:
            if action == "hear":
                async with request.form(
                    max_files=1, max_fields=4, max_part_size=1024
                ) as form:
                    require(len(form.multi_items()) == len(form))
                    b = dict(form)
                    b["revision"] = int(b["revision"])
                    require(hasattr(b["file"], "read"))
                    b["raw"] = await b["file"].read()
            else:
                b = strict(await request.body())
            require(action in FIELDS and set(b) - {"revision"} <= FIELDS[action])
            require_current()
            old = visitor.state
            if "linked" in old and action != "reset":
                linked = tasks.linked_task(request, task_path, old["linked"])
                if linked is None:
                    return failure(
                        "STALE_TASK",
                        "The saved task changed. Reopen it in My Desk.",
                        409,
                    )
                if action in (
                    "draft", "recover", "approve", "copy", "nudge"
                ) and notice_steps.needs_review(linked, facts(old)):
                    return failure(
                        "REVIEW_TASK_NOTICE",
                        "A saved notice and this request disagree. Check the open details in My Desk, then reopen the request.",
                        409,
                    )
            if (
                request.headers.get("x-nonce") != old["nonce"]
                or type(b["revision"]) != int
                or b["revision"] != old["revision"]
            ):
                return stale
            if action in ("compare", "confirm", "attach", "dismiss") and visitor.busy:
                return failure("BUSY", "Wait for the current request.", 429)
            pending = extensions.review_pending(visitor)
            if pending and action not in ("attach", "dismiss", "reset"):
                return failure(
                    "REVIEW_NOTICE",
                    "Review or set aside the conflicting notice first.",
                    409,
                )
            if action in ("attach", "dismiss"):
                preview = getattr(visitor, "notice_preview", None)
                if (
                    not preview
                    or old is not preview[0]
                    or b.get("preview") != preview[1]
                    or (action == "attach" and preview[2] is None)
                    or (action == "dismiss" and not pending)
                ):
                    return stale
                b["bound"] = preview[2]
            if (
                action in ("approve", "copy", "speak", "listen", "nudge", "prism")
                and b.get("digest") != old["digest"]
            ):
                return stale
            if action in ("interpret", "draft", "speak", "hear", "listen", "prism"):
                if visitor.busy:
                    return failure("BUSY", "Wait for the current request.", 429)
                visitor.busy = reserved = True
            new = copy.deepcopy(old)
            new["diagnostic"] = None
            if action not in ("approve", "copy", "speak", "listen", "prism"):
                new["revision"] += 1
            processing = True
            await apply(
                new,
                action,
                b,
                provider,
                lambda: visitor.state is old and clock() < visitor.expires,
            )
            require_current()
            if visitor.state is not old or clock() >= visitor.expires:
                return stale
            if "linked" in new and not tasks.linked_current(
                request, task_path, new["linked"]
            ):
                return stale
            if action == "reset":
                visitor.notice_steps = None
            visitor.state = new
            visitor.notice_preview = None
            result = snapshot(new, visitor)
            new.pop("copy", None)
            return result
        except SessionEnded:
            raise
        except IncompleteExtraction:
            return failure(
                "INCOMPLETE_EXTRACTION",
                "The model ran out of space. No facts were accepted. Shorten the request before trying again.",
                diagnostic={
                    "stage": "extract",
                    "category": "finish",
                    "field": "finish_reason",
                },
            )
        except Unavailable as error:
            return failure(
                "PROVIDER",
                str(error),
                503,
                diagnostic={
                    "stage": action,
                    "category": "provider",
                    "field": "transport",
                },
            )
        except INVALID as error:
            if (
                processing
                and action == "interpret"
                and len(new["sources"]) > len(old["sources"])
            ):
                info = diagnostic("extract", error)
                if info["category"] in ("schema", "malformed", "finish"):
                    return failure(
                        "EXTRACTION_SCHEMA",
                        "Could not read the proposed details. Nothing was confirmed.",
                        diagnostic=info,
                    )
                return failure(
                    "EXTRACTION_EVIDENCE",
                    "Check the source wording, dates with years and INR amounts. Nothing was confirmed.",
                    diagnostic=info,
                )
            if processing and action == "prism":
                return failure(
                    "PRISM",
                    "Could not verify the advisory response. Review the wording yourself.",
                )
            if processing and action == "compare":
                return failure(
                    "NOTICE",
                    "Paste only the internship deadline line with its full date and year. For example, Internship deadline: 12 January 2027.",
                )
            if processing and action == "correct" and b.get("spoken") is True:
                info = diagnostic("correct", error, "changes")
                if info["category"] == "finish":
                    return failure(
                        "INCOMPLETE_CORRECTION",
                        "The spoken change was incomplete. Your email is unchanged. Select a detail and type only its new value.",
                        diagnostic=info,
                    )
                return failure(
                    "CORRECTION",
                    "Check the transcript. Name one detail and its replacement, or enter the value yourself.",
                    diagnostic=info,
                )
            return failure(
                "INVALID",
                "Check the details, dates and selected request. Use explicit dates with years and INR amounts.",
            )
        except Exception:
            # Do not allow runtime exceptions containing provider data to reach
            # server logs. Input parsing errors outside the action keep their status.
            if not processing:
                raise
            return failure(
                "APPLICATION",
                "The operation stopped. Reload to check the current version.",
                500,
                diagnostic={
                    "stage": action,
                    "category": "application",
                    "field": "operation",
                },
            )
        finally:
            if reserved:
                visitor.busy = False

    app.mount("/", StaticFiles(directory="web", html=True))
    return app


def application():
    mode = os.getenv("MUDICHACHU_WORKSPACE", "personal")
    if mode not in ("personal", "accounts"):
        raise ValueError("Invalid workspace configuration")
    if "MUDICHACHU_PG_FILE" in os.environ:
        if (mode!="accounts" or os.getenv("MUDICHACHU_MODE")!="offline"
                or "MUDICHACHU_DB" in os.environ or not os.getenv("MUDICHACHU_PG_FILE")):
            raise ValueError("Choose one offline account store.")
        return create(accounts=True,task_path=postgres.Postgres(
            os.environ["MUDICHACHU_PG_FILE"],os.getenv("MUDICHACHU_PG_SCHEMA",postgres.SCHEMA)))
    return create(
        configured(),
        accounts=mode == "accounts",
        task_path=os.getenv("MUDICHACHU_DB", ".local/tasks.sqlite3"),
    )


app = application()
