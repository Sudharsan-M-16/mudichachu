"""Capability discovery, workflow catalog, local notice analysis and advisory checks."""

import secrets

from fastapi import Request
from fastapi.responses import JSONResponse

from . import notice_steps
from .documents import (
    DocumentAI,
    compare_with_facts,
    comparison_scope,
    extract_notice_facts,
    validate_upload,
)
from .domain import Violation, require
from .pages import cited_lines, normalize_page
from .provider import Unavailable, strict
from .translation import SUPPORTED_LANGS, Mayura
from .verification import deterministic_advisory
from .workflows import workflow_catalog


def capabilities(provider, public: bool) -> dict:
    """Report actual, verifiable integration availability — never claim unverified products."""
    live = bool(getattr(provider, "live", False)) and not public

    def status(kind):
        return (
            "live-configured"
            if live and getattr(provider, "enabled", lambda _k: False)(kind)
            else "contract-ready"
        )

    return {
        "mode": "sample" if public else ("live" if live else "offline"),
        "live": live,
        "operating_modes": ["demo", "live"] if live else ["demo", "local-backend"],
        "persistence": {
            "backend": "sqlite-local" if not public else "browser-local-demo",
            "durable": not public,
            "schema_version": 1,
        },
        "products": {
            "saaras": {
                "status": "live-configured" if live else "offline-adapter",
                "verified_live": True,
                "role": "Tamil, Tanglish and English speech transcription",
            },
            "token_factory": {
                "status": "local-word-search",
                "verified_live": False,
                "local_fallback": True,
                "local_pilot": True,
                "role": "Find a line in reviewed paperwork. Optional EmbeddingGemma 2 comparison after consent.",
            },
            "dictate": {
                "status": "staff-only",
                "verified_live": False,
                "local_pilot": True,
                "role": "Compare spoken and formatted wording before sharing a staff reply. Requires an authorized staff account.",
            },
            "sarvam_105b": {
                "status": "live-configured" if live else "offline-fixtures",
                "verified_live": True,
                "role": "Fact extraction, contextual drafting, Tamil explanation and reply proposals",
            },
            "bulbul": {
                "status": "live-configured" if live else "offline-adapter",
                "verified_live": True,
                "role": "Tamil speech synthesis for reviewed explanations",
            },
            "document_ai": {
                "status": status("page"),
                "verified_live": False,
                "local_pilot": True,
                "local_fallback": True,
                "role": "One-page image extraction with source references. Pasted text stays local.",
            },
            "mayura": {
                "status": status("translate"),
                "verified_live": False,
                "local_pilot": True,
                "local_fallback": True,
                "role": "Written help for notices, messages and replies. Protected values checked locally.",
            },
            "prism": {
                "status": status("prism"),
                "verified_live": False,
                "local_pilot": True,
                "local_fallback": True,
                "role": "Advisory System-1 claim check (deterministic cues active offline)",
            },
        },
        "languages": {
            "en-IN": "active",
            "ta-IN": "active",
            "hi-IN": "step guidance, typed status, phrases and limited translation",
        },
        "enterprise_model": "single-owner-demonstration",
    }


def linkable(notice, state, facts):
    """Never silently change a fact. Bind a single unambiguous value for explicit review."""
    if (
        state["stage"] != "ready"
        or state["comparison"]
        or notice.get("excerpt_limit")
        or notice["invalid_dates"]
        or notice["missing_years"]
        or notice["prompt_injection_warnings"]
    ):
        return None
    supported = {f["role"] for f in facts} & {"application_deadline", "amount"}
    candidates = [
        row
        for group in ("deadlines", "amounts")
        for row in notice[group]
        if row["role"] in supported
    ]
    return candidates[0] if len(candidates) == 1 else None


def review_pending(visitor):
    preview = getattr(visitor, "notice_preview", None)
    if preview and preview[0] is visitor.state:
        return preview[3]
    return None


def register(app, provider, *, public: bool, facts_fn, search_provider, accounts=False):
    @app.get("/api/capabilities")
    async def get_capabilities(request: Request):
        data = capabilities(provider, public)
        user = request.state.visitor.account
        if (
            not public
            and (not accounts or (user and user.role == "student"))
            and search_provider.live
            and getattr(search_provider, "enabled", lambda _k: False)("search")
        ):
            data["products"]["token_factory"]["status"] = "live-configured"
        if accounts:
            data["enterprise_model"] = "operator-issued-seats"
            seat = request.state.visitor.account
            if seat and seat.role == "staff":
                data["products"]["dictate"]["status"] = (
                    "live-configured" if enabled("dictate") else "offline-adapter"
                )

        return data

    @app.get("/api/workflows")
    async def get_workflows(category: str = ""):
        if category and category not in {
            "academic",
            "hr",
            "finance",
            "operations",
            "customer",
            "project",
        }:
            return JSONResponse({"error": "Unknown workflow category."}, 422)
        return {
            "model": "single-owner-demonstration",
            "workflows": workflow_catalog(category),
        }

    def enabled(kind):
        return (
            not public
            and provider.live
            and getattr(provider, "enabled", lambda _k: False)(kind)
        )

    @app.post("/api/translate")
    async def translate(request: Request):
        v = request.state.visitor
        if v.busy:
            return JSONResponse({"error": "Wait for the active request."}, 429)
        if not enabled("translate"):
            return JSONResponse(
                {"error": "Mayura is unavailable. Review the original wording."}, 503
            )
        v.busy = True
        try:
            b = strict(await request.body())
            require(
                set(b) <= {"consent", "text", "target", "keep"} and b["consent"] is True
            )
            require(isinstance(b.get("keep", []), list))
            require(b["target"] in SUPPORTED_LANGS and b["target"] != "en-IN")
            require(isinstance(b["text"], str) and b["text"].strip())
            result = await Mayura(provider).translate(
                b["text"],
                target_lang=b["target"],
                keep=b.get("keep"),
                mode="modern-colloquial"
                if b["target"] in ("ta-IN", "hi-IN")
                else "formal",
            )
            return {
                k: result[k]
                for k in (
                    "target_language_code",
                    "text",
                    "protected_count",
                    "locked",
                    "review_words",
                )
            }
        except (ValueError, TypeError, KeyError, RecursionError) as exc:
            error = "Could not verify this translation. Check the original text and any conditions."
            category = "validation"
            if isinstance(exc, Violation):
                category = exc.category
                if exc.field == "keep":
                    error = "Use up to four exact names from the instruction. Avoid duplicate or overlapping names."
                elif category == "date" and exc.field == "input":
                    error = "Check the exact date with the office first. Nothing was shared with Mayura."
                elif category == "decision":
                    error = "The wording may change the decision or how certain it is. Use the original and ask the office to confirm."
                elif category == "source_language":
                    error = "Use an English source. Mark exact names to keep. Nothing was shared with Mayura."
                elif exc.field == "input" and category in {"condition", "polarity"}:
                    error = "Check the original for conditions or negative instructions. Nothing was shared with Mayura."
            return JSONResponse({"category": category, "error": error}, 422)
        except (Unavailable, TimeoutError):
            return JSONResponse(
                {"error": "Translation unavailable. The original text is unchanged."},
                503,
            )
        finally:
            v.busy = False

    @app.post("/api/notice/analyze")
    async def analyze_notice(request: Request):
        visitor = request.state.visitor
        if visitor.busy:
            return JSONResponse({"error": "Wait for the active request."}, 429)
        visitor.busy = True
        state = visitor.state
        citations = []
        visitor.notice_steps = None
        try:
            ctype = (
                request.headers.get("content-type", "").split(";")[0].strip().lower()
            )
            if ctype == "multipart/form-data":
                async with request.form(
                    max_files=1, max_fields=2, max_part_size=2048
                ) as form:
                    require(
                        len(form.multi_items()) == len(form)
                        and set(form) <= {"file", "language", "consent"}
                    )
                    upload = form.get("file")
                    require(hasattr(upload, "read"))
                    raw = await upload.read(1_000_001)
                    filename = upload.filename or "notice.txt"
                    consent = form.get("consent")
                    language = form.get("language", "en-IN")
                info = validate_upload(raw, filename)
                if info.kind == "text":
                    require(filename.lower().endswith(".txt"))
                    text = raw.decode("utf-8")
                    label = "uploaded-text-notice"
                else:
                    if not enabled("page"):
                        return JSONResponse(
                            {
                                "error": "Document AI is unavailable. Paste text or use a .txt file.",
                                "document_ai": {
                                    "status": "not-dispatched",
                                    "verified_live": False,
                                },
                            },
                            501,
                        )
                    require(consent == "yes" and info.kind == "png")
                    clean = normalize_page(raw)
                    results = await DocumentAI(provider).extract(
                        clean,
                        "notice.png",
                        secrets.token_urlsafe(24),
                        language=language,
                    )
                    text, citations = cited_lines(results)
                    label = "document-ai-page-1"
            else:
                body = strict(await request.body())
                require(set(body) == {"text"})
                text = body["text"]
                label = "pasted-notice"
            extracted = extract_notice_facts(text, source_label=label)
            if citations:
                extracted.update(
                    live_inference=True,
                    engine="Document AI · page 1",
                    citations=citations,
                )
            if visitor.state is not state:
                return JSONResponse(
                    {
                        "error": "The request changed. Compare again using the current wording."
                    },
                    409,
                )
            scoped = comparison_scope(extracted)
            # A conflicting assertion can follow the last visible excerpt.
            # Use the same whole-line comparison as saved requests in that case.
            comparable = scoped
            if extracted["excerpt_limit"]:
                lines = dict.fromkeys(line.strip() for line in text.splitlines() if line.strip())
                comparable = notice_steps.labelled(lines)
            facts = facts_fn(state)
            comparison = compare_with_facts(comparable, facts)
            link = linkable(scoped, state, facts)
            result = {"notice": extracted, "comparison": comparison}
            if ref := notice_steps.remember(visitor, extracted, label, text):
                result["steps_ref"] = ref
            conflicts = comparison["conflicts"]
            pending = review_pending(visitor)
            # Reading an unrelated notice cannot silently remove a review gate.
            if conflicts and state["stage"] == "ready" and not state["comparison"]:
                token = secrets.token_urlsafe(24)
                pending = {
                    "preview": token,
                    "line": "\n".join(row["notice_line"] for row in conflicts),
                    "comparable": bool(link),
                }
                visitor.notice_preview = (state, token, link, pending)
                if link:
                    result["link"] = token
            elif not pending:
                visitor.notice_preview = None
                if link:
                    result["link"] = secrets.token_urlsafe(24)
                    visitor.notice_preview = (state, result["link"], link, None)
            result["notice_review"] = pending
            return result
        except (ValueError, TypeError, KeyError, RecursionError) as exc:
            return JSONResponse(
                {
                    "category": exc.category
                    if isinstance(exc, Violation)
                    else "validation",
                    "error": "Could not verify the page or source references. Review the original and paste the relevant text.",
                },
                422,
            )
        except (TimeoutError, Unavailable):
            return JSONResponse(
                {
                    "error": "Document AI did not finish. No changes were made. Paste text for local review."
                },
                503,
            )
        finally:
            visitor.busy = False

    @app.post("/api/verify/advisory")
    async def verify_advisory(request: Request):
        visitor = request.state.visitor
        try:
            body = strict(await request.body())
            subject = body.get("subject", visitor.state.get("subject", ""))
            text = body.get("body", visitor.state.get("body", ""))
            if (
                not isinstance(subject, str)
                or not isinstance(text, str)
                or not text.strip()
            ):
                return JSONResponse({"error": "Draft text required."}, 422)
            return deterministic_advisory(subject, text)
        except ValueError:
            return JSONResponse({"error": "Invalid advisory check request."}, 422)
