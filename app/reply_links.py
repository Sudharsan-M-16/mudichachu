"""Single-snapshot capabilities. A recipient is a bearer, never a staff identity.

Two exact, cookie-free POST routes accept this capability. Neither has a provider.
The token appears once in the creator's response, never in a request URL.
"""

import base64
import hashlib
import json
import re
import secrets
import sqlite3
import time

from fastapi import Request
from fastapi.responses import JSONResponse, Response
from pydantic import Field

from . import postgres
from .domain import Strict, require
from .provider import strict, wav
from .visitors import require_current

OPEN = "/api/reply/open"
ANSWER = "/api/reply/answer"
GUEST = frozenset((OPEN, ANSWER))
TOKEN = re.compile(r"[a-zA-Z0-9_-]{43}")
LIFETIME = 86_400
MAX_OPENS = 8
MAX_CLIPS = 64
MAX_PER_OWNER = 3


def now():
    return int(time.time())


def fingerprint(key):
    return hashlib.sha256(key.encode("ascii")).hexdigest()


def active(task, user):
    link = task.get("link")
    return bool(
        user
        and link
        and link["expires"] > now()
        and link["generation"] == user.generation
    )


def issue(task, command, user):
    require(
        user
        and user.role == "student"
        and not task.get("ticket")
        and not task.get("external")
        and not active(task, user)
        and task.get("body")
        and task.get("digest")
        and task["digest"] == command.digest
        and command.decision in ("share", "allow audio")
    )
    key = secrets.token_urlsafe(32)
    task["link"] = {
        "key_hash": fingerprint(key),
        "expires": now() + LIFETIME,
        "digest": command.digest,
        "generation": user.generation,
        "voice": command.decision == "allow audio",
    }
    return key


def present(task, user=None):
    """Remove internal references even on the authenticated desk and in exports."""
    if not isinstance(task, dict) or not ("link" in task or "external" in task):
        return task
    result = task.copy()
    if link := task.get("link"):
        result["link"] = {
            "expires": link["expires"],
            "voice": link["voice"],
            "active": active(task, user),
        }
    if ext := task.get("external"):
        result["external"] = {k: v for k, v in ext.items() if k != "clip_id"}
        if "voice_until" in ext:
            result["external"]["voice_available"] = ext["voice_until"] > now()
    return result


def drop_orphans(db, owner=None, items=()):
    # Media isn't in a task, app log, backup or desk export. Expiry also applies
    # to reads even if a cleanup sweep could not run while the server was down.
    pg = isinstance(db,postgres.Transaction)
    if not pg and not db.execute(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='reply_audio'"
    ).fetchone():
        return
    if not pg:  # PostgreSQL runs a cross-desk expiry sweep on writes.
        db.execute("DELETE FROM reply_audio WHERE expires<=?", (now(),))
        db.execute("DELETE FROM reply_openings WHERE expires<=?", (now(),))
    if owner is not None:
        refs = [t.get("external", {}).get("clip_id", "") for t in items]
        db.execute(
            "DELETE FROM reply_audio WHERE owner=? AND clip_id NOT IN (SELECT jsonb_array_elements_text(?::jsonb))"
            if pg else "DELETE FROM reply_audio WHERE owner=? AND clip_id NOT IN (SELECT value FROM json_each(?))",
            (owner, json.dumps(refs)),
        )


def purge_expired(path):
    """One sweep in the existing session reaper, also on service restart."""
    from . import accounts

    with accounts.database(path, write=True) as db:
        drop_orphans(db)


def tables(db):
    if isinstance(db,postgres.Transaction):
        return
    db.execute("""CREATE TABLE IF NOT EXISTS reply_openings(
        link TEXT NOT NULL, permit TEXT PRIMARY KEY, expires INTEGER NOT NULL)""")
    db.execute("CREATE INDEX IF NOT EXISTS opening_link ON reply_openings(link)")
    db.execute("""CREATE TABLE IF NOT EXISTS reply_audio(
        clip_id TEXT PRIMARY KEY,owner TEXT NOT NULL,expires INTEGER NOT NULL,
        body BLOB NOT NULL CHECK(length(body)<=640044))""")


class Answer(Strict):
    permit: str = Field(min_length=43, max_length=43)
    reviewed: bool
    text: str = Field(default="", max_length=1200)
    voice: str = Field(default="", max_length=853392)
    consent: bool = False

    def validate_fields(self):
        require(TOKEN.fullmatch(self.permit) and self.reviewed)
        require(self.text.strip() or self.voice)
        require(
            not re.search(
                r"[\x00-\x09\x0b-\x1f\x7f\u202a-\u202e\u2066-\u2069]", self.text
            )
        )
        require(len(self.text.splitlines()) <= 12)
        require(bool(self.voice) == self.consent)


class Recording(Strict):
    index: int = Field(ge=0, lt=40)
    version: int = Field(ge=1)


def unavailable():
    return JSONResponse(
        {"error": "This link is unavailable. Ask the sender for a fresh one."}, 410
    )


def lookup(db, token_hash):
    # Never use a recipient-supplied task identifier. Verify current authority,
    # desk lifetime and the approved version inside the same write transaction.
    row = db.execute(
        """
        SELECT d.owner,d.version,d.items,j.pos-1
        FROM accounts a JOIN desks d ON a.owner=d.owner
        CROSS JOIN LATERAL jsonb_array_elements(d.items::jsonb) WITH ORDINALITY j(item,pos)
        WHERE a.role='student' AND a.credential IS NOT NULL AND a.expires>?
          AND d.expires>? AND j.item->'link'->>'key_hash'=?
          AND (j.item->'link'->>'generation')::bigint=a.generation
          AND (j.item->'link'->>'expires')::bigint>?
          AND j.item->>'stage' NOT IN ('Cancelled','Completed') LIMIT 1
        """ if isinstance(db,postgres.Transaction) else
        """
        SELECT d.owner,d.version,d.items,j.key
        FROM accounts a JOIN desks d ON a.owner=d.owner JOIN json_each(d.items) j
        WHERE a.role='student' AND a.credential IS NOT NULL AND a.expires>?
          AND d.expires>? AND json_extract(j.value,'$.link.key_hash')=?
          AND json_extract(j.value,'$.link.generation')=a.generation
          AND json_extract(j.value,'$.link.expires')>?
          AND json_extract(j.value,'$.stage') NOT IN ('Cancelled','Completed')
        LIMIT 1""",
        (now(), now(), token_hash, now()),
    ).fetchone()
    if not row:
        return
    owner, version, stored, index = row
    items = json.loads(stored)
    task = items[index]
    if (
        not task.get("body")
        or task.get("ticket")
        or task.get("external")
        or task.get("digest") != task["link"]["digest"]
    ):
        return
    return owner, version, items, task


def permit_view(db, task, key):
    if (
        db.execute(
            "SELECT count(*) FROM reply_openings WHERE link=?", (key,)
        ).fetchone()[0]
        >= MAX_OPENS
    ):
        return unavailable()
    nonce = secrets.token_urlsafe(32)
    link = task["link"]
    db.execute(
        "INSERT INTO reply_openings VALUES(?,?,?)",
        (key, fingerprint(nonce), link["expires"]),
    )
    return JSONResponse(
        {
            "subject": task["text"],
            "body": task["body"],
            "expires": link["expires"],
            "voice": link["voice"],
            "permit": nonce,
        },
        headers={"X-Reply-TTL": str(max(0, link["expires"] - now()))},
    )


def deliver(db, row, key, answer):
    owner, version, items, task = row
    if isinstance(db,postgres.Transaction):
        db.execute("SELECT set_config('mud.reply_owner',?,true)",(owner,))
    if not db.execute(
        "SELECT 1 FROM reply_openings WHERE link=? AND permit=? AND expires>?",
        (key, fingerprint(answer.permit), now()),
    ).fetchone():
        return unavailable()
    received = {"pending": True, "text": answer.text.strip(), "received": now()}
    if answer.voice:
        require(task["link"]["voice"])
        clip = base64.b64decode(answer.voice, validate=True)
        wav(clip)
        if isinstance(db, postgres.Transaction):
            total, mine = db.execute("SELECT total,mine FROM clip_counts()").fetchone()
        else:
            total, mine = db.execute(
                "SELECT count(*),count(*) FILTER(WHERE owner=?) FROM reply_audio", (owner,)
            ).fetchone()
        if total >= MAX_CLIPS or mine >= MAX_PER_OWNER:
            return JSONResponse(
                {
                    "error": "No room for a recording. Remove it and review a text reply."
                },
                409,
            )
        clip_id = secrets.token_hex(24)
        expires = now() + LIFETIME
        db.execute(
            "INSERT INTO reply_audio VALUES(?,?,?,?)", (clip_id, owner, expires, clip)
        )
        received.update(voice_until=expires, clip_id=clip_id)
    task.pop("link")
    task.pop("packing", None)
    task["external"] = received
    task["history"] = (
        task["history"]
        + [{"event": "Unverified reply received through link", "time": now()}]
    )[-30:]
    if (
        db.execute(
            "UPDATE desks SET items=?,version=version+1 WHERE owner=? AND version=?",
            (json.dumps(items, ensure_ascii=False), owner, version),
        ).rowcount
        != 1
    ):
        raise sqlite3.DatabaseError("Storage changed")
    db.execute("DELETE FROM reply_openings WHERE link=?", (key,))
    return {"received": True}


def register(app, path):
    from . import accounts

    @app.post(OPEN)
    @app.post(ANSWER)
    async def guest(request: Request):
        key = request.headers.get("x-reply-key", "")
        if not TOKEN.fullmatch(key):
            return unavailable()
        identifier = fingerprint(key)
        try:
            data = strict(await request.body())
            viewing = request.url.path == OPEN
            if viewing:
                require(not data)
            else:
                answer = Answer.model_validate(data)
                answer.validate_fields()
            with accounts.database(path, write=True, link=identifier) as db:
                row = lookup(db, identifier)
                if row is None:
                    return unavailable()
                tables(db)
                drop_orphans(db)
                if viewing:
                    return permit_view(db, row[3], identifier)
                return deliver(db, row, identifier, answer)
        except (ValueError, TypeError, RecursionError, KeyError):
            return JSONResponse(
                {"error": "Review up to 12 lines and the audio permission."}, 422
            )
        except (sqlite3.Error, OSError):
            return JSONResponse(
                {"error": "Storage unavailable. Your draft is unchanged."}, 503
            )

    @app.post("/api/reply/audio")
    async def playback(request: Request):
        try:
            data = Recording.model_validate(strict(await request.body()))
            user = request.state.visitor.account
            with accounts.database(path,actor=user) as db:
                require_current()
                if user and user.role == "student" and user.active(db):
                    row = db.execute(
                        """SELECT r.body FROM desks d
                        CROSS JOIN LATERAL jsonb_array_elements(d.items::jsonb) WITH ORDINALITY t(item,pos)
                        JOIN reply_audio r ON r.owner=d.owner AND r.clip_id=t.item->'external'->>'clip_id'
                        WHERE d.owner=? AND d.version=? AND t.pos-1=? AND d.expires>? AND r.expires>?"""
                        if isinstance(db,postgres.Transaction) else
                        """
                        SELECT r.body FROM desks d JOIN json_each(d.items) t
                        JOIN reply_audio r ON r.owner=d.owner AND r.clip_id=json_extract(t.value,'$.external.clip_id')
                        WHERE d.owner=? AND d.version=? AND t.key=? AND d.expires>? AND r.expires>?""",
                        (user.owner, data.version, data.index, now(), now()),
                    ).fetchone()
                    if row:
                        return Response(row[0], media_type="audio/wav")
        except (sqlite3.Error, OSError, ValueError, TypeError, RecursionError):
            pass
        return JSONResponse(
            {"error": "Recording expired or unavailable. Refresh your desk."}, 404
        )
