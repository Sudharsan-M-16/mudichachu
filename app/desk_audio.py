"""Optional transcription of one explicitly shared clip. No editor or desk writes."""

import re
import sqlite3

from fastapi import Request
from fastapi.responses import JSONResponse

from . import accounts, postgres, tasks
from .domain import require
from .provider import Unavailable, wav
from .visitors import SessionEnded, require_current


def available(path, request, scope, target, revision):
    """Bind to a particular private row or a staff-visible ticket, also after inference."""
    require_current()
    visitor = request.state.visitor
    user = visitor.account
    if scope == "staff":
        with accounts.database(path,actor=user) as db:
            ticket = next(accounts.queue(db, user.unit, target), None)
            return bool(
                ticket
                and ticket[3]["version"] == revision
                and ticket[3]["status"] in ("seen", "needs information")
                and not ticket[3]["awaiting_review"]
            )
    key = request.cookies.get(tasks.COOKIE)
    if not user and not key:
        return False
    version, items = tasks.store(
        path, user.owner if user else tasks.identity(key), account=user
    )
    pos = int(target)
    if version != revision or pos >= len(items):
        return False
    task = items[pos]
    return (
        task["stage"] not in tasks.CLOSED
        and (not task.get("external") or scope == "status")
        and (scope == "status" or not task.get("ticket", {}).get("pending"))
    )


def error(message, code):
    return JSONResponse({"error": message}, code)


def register(app, provider, path, clock):
    path = postgres.target(path)

    @app.post("/api/desk/voice")
    async def transcribe(request: Request):
        v = request.state.visitor
        if not provider.live:
            return error("Transcription is off. Type the message instead.", 403)
        if v.busy:
            return error("Wait for the current request.", 429)
        v.busy = True
        try:
            async with request.form(
                max_files=1, max_fields=7, max_part_size=256
            ) as form:
                fields = {
                    "purpose",
                    "target",
                    "version",
                    "language",
                    "consent",
                    "attempt",
                    "file",
                }
                dictate = "engine" in form
                if dictate:
                    require(form["engine"] == "dictate")
                    fields.add("engine")
                require(set(form) == fields and len(form.multi_items()) == len(fields))
                scope, target = form["purpose"], form["target"]
                require(scope in ("staff", "reply", "status", "question"))
                staff = v.account and v.account.role == "staff"
                if bool(staff) != (scope == "staff") or (dictate and not staff):
                    return error("Use the correct desk.", 403)
                require(
                    re.fullmatch(
                        r"[\w-]{27}" if staff else r"[0-9]{1,2}", target, re.ASCII
                    )
                )
                require(
                    form["consent"] == "yes"
                    and re.fullmatch(r"[0-9]{1,12}", form["version"])
                )
                version = int(form["version"])
                language, attempt = form["language"], form["attempt"]
                require(language in ("ta-IN", "hi-IN", "en-IN"))
                require(re.fullmatch(r"[a-zA-Z0-9_-]{22,48}", attempt))
                require(
                    hasattr(form["file"], "read")
                    and form["file"].content_type == "audio/wav"
                )
                raw = await form["file"].read(640045)
                wav(raw)

            def current():
                return clock() < v.expires and available(
                    path, request, scope, target, version
                )

            if not current():
                raise tasks.Conflict()
            # The same browser dispatch cannot consume the allowance twice.
            attempts = vars(v).setdefault("audio_attempts", set())
            if attempt in attempts or len(attempts) >= 32:
                raise tasks.Conflict()
            attempts.add(attempt)
            try:
                if dictate:
                    if not getattr(provider, "enabled", lambda _k: False)("dictate"):
                        raise Unavailable("Staff dictation unavailable")
                    result = await provider.dictate(raw, language)
                    transcript = result["transcript"]
                else:
                    transcript = await provider.hear(raw, language)
                    result = {"transcript": transcript}
            except SessionEnded:
                raise
            except (ValueError, TypeError, KeyError, OSError):
                raise Unavailable("Speech unavailable") from None
            if not current():
                raise tasks.Conflict()
            require(
                isinstance(transcript, str)
                and transcript.strip()
                and len(transcript) <= 1200
            )
            require(
                not re.search(
                    r"[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]", transcript
                )
            )
            return result
        except tasks.Conflict:
            return error(
                "Clip already submitted or task changed. Refresh and review.", 409
            )
        except (ValueError, TypeError, KeyError):
            return error("Check the language and clip, or type the message.", 422)
        except (Unavailable, OSError, sqlite3.Error):
            return error(
                "Could not transcribe. Your text is unchanged. Type the message.", 503
            )
        finally:
            v.busy = False
