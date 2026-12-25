import copy
import hashlib
import json
import os
import secrets

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

from . import fixtures
from .composition import basic, suggestion
from .domain import (
    Draft,
    Extraction,
    check,
    claim_risk,
    decorate,
    diagnostic,
    fill,
    require,
    safe_question,
    validate_slots,
    verify,
)
from .provider import IncompleteExtraction, Unavailable, configured, strict
from .review import INVALID, explain, listen, propose
from .structured import masked_points

FIELDS = {
    "interpret": {"text"},
    "confirm": {"include"},
    "draft": set(),
    "recover": {"request"},
    "edit": {"subject", "body"},
    "speak": {"digest"},
    "listen": {"digest"},
    "copy": {"digest"},
    "approve": {"review", "digest", "ack"},
    "correct": {"text", "spoken", "fact_id"},
    "reset": set(),
    "accept": set(),
    "cancel": set(),
    "hear": {"file", "purpose", "consent", "language", "raw"},
}


def local_origin():
    value = os.environ.get("MUDICHACHU_ORIGIN", "http://127.0.0.1:8000")
    if value not in ("http://127.0.0.1:8000", "http://127.0.0.1:8001"):
        raise ValueError("Expected a supported loopback origin")
    return value


ORIGIN = local_origin()


def initial():
    return {
        "nonce": secrets.token_hex(24),
        "revision": 0,
        "example": fixtures.example,
        "examples": [fixtures.example, fixtures.refund, fixtures.general],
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
        require(stage in ("input", "clarify", "unsupported", "ready"))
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
    elif a == "confirm":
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
            filled = fill("\n".join(tokens + prose), fs, "line")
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
                    data["points"] = masked_points(data["points"], fs)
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
    elif a in ("approve", "copy"):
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
        else:
            require(s["approved"])
            s["copy"] = "Subject: " + s["subject"] + "\n\n" + s["body"]
    else:
        raise ValueError()


def create(provider=None):
    origin = local_origin()
    provider = provider or fixtures.Offline()
    app = FastAPI(docs_url=None, redoc_url=None, openapi_url=None)
    state = initial()
    busy = False

    @app.middleware("http")
    async def guard(request, call_next):
        if (
            len(request.headers.getlist("origin")) > 1
            or len(request.headers.getlist("host")) != 1
            or len(request.headers.getlist("x-nonce")) > 1
            or request.headers.get("host") != origin[7:]
            or request.headers.get("origin", origin) != origin
        ):
            return failure("ORIGIN", "Use the local workspace.", 403)
        if request.method == "POST":
            size = request.headers.get("content-length", "")
            if (
                len(request.headers.getlist("content-length")) != 1
                or not size.isascii()
                or not size.isdecimal()
                or len(size) > 8
                or int(size) > (1060000 if request.url.path == "/api/hear" else 32000)
                or "transfer-encoding" in request.headers
            ):
                return failure("SIZE", "Reduce the input size.", 413)
            if (
                request.headers.get("origin") != origin
                or request.headers.get("x-nonce") != state["nonce"]
            ):
                return failure("SESSION", "Reload the local workspace.", 403)
            expected = (
                "multipart/form-data"
                if request.url.path == "/api/hear"
                else "application/json"
            )
            types = request.headers.getlist("content-type")
            if len(types) != 1 or types[0].split(";")[0].strip().lower() != expected:
                return failure("MEDIA", "Use the local form.", 415)
        response = await call_next(request)
        response.headers.update(
            {
                "Cache-Control": "no-store",
                "X-Content-Type-Options": "nosniff",
                "Content-Security-Policy": "default-src 'self'; media-src 'self' blob: data:; frame-ancestors 'none'; base-uri 'none'; object-src 'none'",
            }
        )
        return response

    @app.get("/health")
    def health():
        return {"ok": True, "mode": "live" if provider.live else "offline"}

    def snapshot():
        result = state | health()
        if result["digest"]:
            result["binding"] = {
                "revision": state["revision"],
                "digest": state["digest"],
                "locale": "ta-IN",
            }
        return result

    @app.get("/api/state")
    async def current():
        return snapshot()

    @app.post("/api/{action}")
    async def mutate(action: str, request: Request):
        nonlocal state, busy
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
            old = state
            if (
                request.headers.get("x-nonce") != old["nonce"]
                or type(b["revision"]) != int
                or b["revision"] != old["revision"]
            ):
                return stale
            if (
                action in ("approve", "copy", "speak", "listen")
                and b.get("digest") != old["digest"]
            ):
                return stale
            if action in ("interpret", "draft", "speak", "hear", "listen"):
                if busy:
                    return failure("BUSY", "Wait for the current request.", 429)
                busy = reserved = True
            new = copy.deepcopy(old)
            new["diagnostic"] = None
            if action not in ("approve", "copy", "speak", "listen"):
                new["revision"] += 1
            processing = True
            await apply(new, action, b, provider, lambda: state is old)
            if state is not old:
                return stale
            state = new
            result = snapshot()
            state.pop("copy", None)
            return result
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
                busy = False

    app.mount("/", StaticFiles(directory="web", html=True))
    return app


app = create(configured())
