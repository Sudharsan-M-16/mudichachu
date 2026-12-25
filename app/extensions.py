"""Capability discovery, workflow catalog, local notice analysis and advisory checks."""

import os

from fastapi import Request
from fastapi.responses import JSONResponse

from .documents import compare_with_facts, extract_notice_facts, validate_upload
from .provider import strict
from .verification import deterministic_advisory
from .workflows import workflow_catalog


def capabilities(provider, public: bool) -> dict:
    """Report actual, verifiable integration availability — never claim unverified products."""
    live = bool(getattr(provider, "live", False)) and not public
    ext_enabled = live and os.getenv("MUDICHACHU_ENABLE_EXTENSIONS") == "1"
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
                "status": "contract-ready" if not ext_enabled else "gated-authorized",
                "verified_live": False,
                "local_fallback": True,
                "role": "Async PDF/image notice extraction (local text notice parser active offline)",
            },
            "mayura": {
                "status": "contract-ready" if not ext_enabled else "gated-authorized",
                "verified_live": False,
                "local_fallback": True,
                "role": "Placeholder-masked spoken Tamil and Hindi translation contract",
            },
            "prism": {
                "status": "contract-ready" if not ext_enabled else "gated-authorized",
                "verified_live": False,
                "local_fallback": True,
                "role": "Advisory System-1 claim check (deterministic cues active offline)",
            },
        },
        "languages": {
            "en-IN": "active",
            "ta-IN": "active",
            "hi-IN": "contract-and-fallback-only",
        },
        "enterprise_model": "single-owner-demonstration",
    }


def register(app, provider, *, public: bool, facts_fn):
    @app.get("/api/capabilities")
    async def get_capabilities():
        return capabilities(provider, public)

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

    @app.post("/api/notice/analyze")
    async def analyze_notice(request: Request):
        visitor = request.state.visitor
        try:
            ctype = request.headers.get("content-type", "").split(";")[0].strip().lower()
            if ctype == "multipart/form-data":
                async with request.form(max_files=1, max_fields=2, max_part_size=2048) as form:
                    upload = form.get("file")
                    if upload is None or not hasattr(upload, "read"):
                        return JSONResponse({"error": "Attach a notice file."}, 422)
                    raw = await upload.read()
                    filename = getattr(upload, "filename", "notice.txt") or "notice.txt"
                info = validate_upload(raw, filename)
                if info.kind != "text":
                    return JSONResponse(
                        {
                            "error": (
                                "Uploaded binary validated ("
                                f"{info.kind.upper()}, {info.size} bytes). "
                                "Live Sarvam Document AI extraction is disabled without separate owner authorization. "
                                "Paste the notice text or upload a .txt extract to run local comparison."
                            ),
                            "upload": {"kind": info.kind, "size": info.size, "mime": info.mime},
                            "document_ai": {"status": "not-dispatched", "verified_live": False},
                        },
                        501,
                    )
                text = raw.decode("utf-8")
                label = "uploaded-text-notice"
            else:
                body = strict(await request.body())
                text = body.get("text", "")
                label = "pasted-notice"
            extracted = extract_notice_facts(text, source_label=label)
            user_facts = facts_fn(visitor.state) if visitor else []
            comparison = compare_with_facts(extracted, user_facts)
            return {"notice": extracted, "comparison": comparison}
        except (ValueError, UnicodeDecodeError):
            return JSONResponse(
                {
                    "error": "Could not inspect this notice. Use plain text, PDF, PNG or JPEG within size limits."
                },
                422,
            )

    @app.post("/api/verify/advisory")
    async def verify_advisory(request: Request):
        visitor = request.state.visitor
        try:
            body = strict(await request.body())
            subject = body.get("subject", visitor.state.get("subject", ""))
            text = body.get("body", visitor.state.get("body", ""))
            if not isinstance(subject, str) or not isinstance(text, str) or not text.strip():
                return JSONResponse({"error": "Draft text required."}, 422)
            return deterministic_advisory(subject, text)
        except ValueError:
            return JSONResponse({"error": "Invalid advisory check request."}, 422)
