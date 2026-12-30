"""Optional operator-provisioned accounts for one trusted installation.

Only a server-side provisioning operation can choose a role or office. Access
keys are random bearer credentials. Keep them out of URLs and request logs.
"""

import argparse
import json
import os
import re
import secrets
import sqlite3
import time
from contextlib import closing, contextmanager
from dataclasses import dataclass
from pathlib import Path
from typing import Literal

from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import Field

from . import handover, postgres, tasks
from .domain import Strict, require
from .provider import strict
from .visitors import TTL, SessionEnded, require_current

DEFAULT_DB = postgres.target(os.environ.get("MUDICHACHU_DB", ".local/tasks.sqlite3"))
SLUG = re.compile(r"[a-z0-9][a-z0-9_-]{1,31}")


@dataclass(frozen=True)
class Account:
    owner: str
    handle: str
    role: str
    unit: str
    generation: int

    def public(self):
        return {"handle": self.handle, "role": self.role, "unit": self.unit}

    def active(self, db):
        return bool(
            db.execute(
                """SELECT 1 FROM accounts WHERE owner=? AND role=? AND unit=?
                                 AND generation=? AND credential IS NOT NULL AND expires>?""",
                (
                    self.owner,
                    self.role,
                    self.unit,
                    self.generation,
                    time.time(),
                ),
            ).fetchone()
        )


@contextmanager
def database(path, *, initialize=False, write=False, actor=None, link="", snapshot=False):
    if isinstance(path, postgres.Postgres):
        with path.transaction(write=write or initialize,actor=actor,link=link) as db:
            yield db
        return
    path = postgres.target(path)
    if initialize:
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        path.touch(mode=0o600, exist_ok=True)
    if not path.is_file():
        raise sqlite3.DatabaseError("Storage unavailable")
    with closing(sqlite3.connect(path, timeout=1)) as db, db:
        db.execute("PRAGMA secure_delete=ON")
        if write or initialize:
            db.execute("BEGIN IMMEDIATE")
        elif snapshot:
            db.execute("BEGIN")
        if initialize:
            tasks.ensure_schema(db)
            db.execute("""CREATE TABLE IF NOT EXISTS accounts (
                owner TEXT PRIMARY KEY, handle TEXT UNIQUE NOT NULL,
                role TEXT NOT NULL CHECK (role IN ('student','staff')),
                unit TEXT NOT NULL, credential TEXT UNIQUE, expires REAL NOT NULL,
                generation INTEGER NOT NULL DEFAULT 1)""")
            db.execute("CREATE INDEX IF NOT EXISTS account_unit ON accounts(unit,role)")
        if db.execute("PRAGMA user_version").fetchone()[0] != tasks.SCHEMA_VERSION:
            raise sqlite3.DatabaseError("Unsupported schema")
        yield db


def provision(db, handle, role, unit, digest, expires):
    """Operator-only creation. Never import a role or unit from a web request."""
    require(
        SLUG.fullmatch(handle) and SLUG.fullmatch(unit) and role in ("student", "staff")
    )
    require(re.fullmatch(r"[a-f0-9]{64}", digest) and expires > time.time())
    db.execute(
        "INSERT INTO accounts(owner,handle,role,unit,credential,expires) VALUES (?,?,?,?,?,?)",
        ("account-" + secrets.token_urlsafe(24), handle, role, unit, digest, expires),
    )


def issue(path, handle, role, unit, days=7):
    require(type(days) is int and 1 <= days <= 30)
    key = secrets.token_urlsafe(32)
    with database(path, initialize=True) as db:
        provision(db, handle, role, unit, tasks.identity(key), time.time() + 86400 * days)
    return key


def rotate(path, handle, days=7):
    require(type(days) is int and 1 <= days <= 30)
    key = secrets.token_urlsafe(32)
    with database(path, write=True) as db:
        require(
            db.execute(
                "UPDATE accounts SET credential=?,expires=?,generation=generation+1 WHERE handle=?",
                (tasks.identity(key), time.time() + 86400 * days, handle),
            ).rowcount
            == 1
        )
    return key


def revoke(path, handle):
    with database(path, write=True) as db:
        require(
            db.execute(
                "UPDATE accounts SET credential=NULL,expires=0,generation=generation+1 WHERE handle=?",
                (handle,),
            ).rowcount
            == 1
        )


def ready(path):
    try:
        with database(path) as db:
            return bool(
                db.execute(
                    "SELECT 1 FROM accounts WHERE expires>? AND credential IS NOT NULL LIMIT 1",
                    (time.time(),),
                ).fetchone()
            )
    except (sqlite3.Error, OSError):
        return False


def lookup(path, key):
    require(isinstance(key, str) and re.fullmatch(r"[A-Za-z0-9_-]{43}", key))
    with database(path) as db:
        row = db.execute(
            "SELECT owner,handle,role,unit,generation FROM accounts WHERE credential=? AND expires>?",
            (tasks.identity(key), time.time()),
        ).fetchone()
        user = Account(*row) if row else None
        if (
            user
            and isinstance(path, postgres.Postgres)
            and path.hosted_until is not None
            and not path.permitted(user)
        ):
            return None
        return user


def active(path, account):
    if isinstance(path, postgres.Postgres):
        return path.active(account)
    with database(path) as db:
        return account.active(db)


def access(path, visitors, request, visitor, issue_session):
    """Authenticate every protected request. Never trust a role in a client command."""
    route = request.url.path
    user = visitor.account
    # Origin, session and nonce were checked before reaching this gate.
    # Revoking an in-memory session must also work if the database is down.
    if route == "/api/account/logout" and request.method == "POST":
        return None
    if user and not active(path, user):
        visitor.expires = 0
        visitor.account = None
        visitor.state = visitors.initial()
        if not issue_session:
            return JSONResponse({"error": "Your access expired. Sign in again."}, 401)
    if route in ("/api/state", "/api/account/logout", "/api/account/login"):
        return None
    if not visitor.account:
        return JSONResponse({"error": "Sign in to open your desk."}, 401)
    if route == "/api/desk/voice":
        return None  # checks role, task ownership and revision before dispatch
    if (user.role == "staff") != (
        route in ("/api/office", "/api/office/dub", "/api/office/handover")
    ):
        return JSONResponse({"error": "This action belongs to the other desk."}, 403)
    return None


class SharedRevision(Strict):
    id: str = Field(pattern=r"^[a-zA-Z0-9_-]{27}$")
    version: int = Field(ge=1)
    awaiting_review: bool


class HandoverSelection(Strict):
    tickets: list[SharedRevision] = Field(min_length=1, max_length=12)


class OfficeCommand(Strict):
    op: Literal["list", "seen", "respond", "announce"]
    id: str = Field(default="", max_length=40)
    version: int = Field(default=0, ge=0)
    decision: str = Field(default="", max_length=32)
    text: str = Field(default="", max_length=1200)
    caption: str = Field(default="", max_length=640)
    fluent: bool = False


def queue(db, unit, identifier=""):
    """Project shared snapshots only. Private desk JSON never reaches an office client."""
    pg = isinstance(db, postgres.Transaction)
    rows = db.execute(
        """
        SELECT a.handle,d.owner,d.version,j.pos-1,(j.item->'ticket')::text
        FROM accounts a JOIN desks d ON a.owner=d.owner
        CROSS JOIN LATERAL jsonb_array_elements(d.items::jsonb) WITH ORDINALITY j(item,pos)
        WHERE a.unit=? AND a.role='student' AND a.credential IS NOT NULL AND a.expires>?
          AND d.expires>? AND j.item->'ticket'->>'unit'=?
          AND j.item->'ticket'->>'id' IS NOT NULL AND j.item->>'stage'<>'Cancelled'
          AND (?::text='' OR j.item->'ticket'->>'id'=?)
        """ if pg else
        """
        SELECT a.handle, d.owner, d.version, j.key, json_extract(j.value,'$.ticket')
        FROM accounts a JOIN desks d ON a.owner=d.owner JOIN json_each(d.items) j
        WHERE a.unit=? AND a.role='student' AND a.credential IS NOT NULL AND a.expires>?
          AND d.expires>? AND json_extract(j.value,'$.ticket.unit')=?
          AND json_extract(j.value,'$.ticket.id') IS NOT NULL
          AND json_extract(j.value,'$.stage')!='Cancelled'
          AND (?='' OR json_extract(j.value,'$.ticket.id')=?)
        """,
        (unit, time.time(), time.time(), unit, identifier, identifier),
    )
    for handle, owner, version, index, data in rows:
        ticket = json.loads(data)
        projection = {
            k: ticket[k]
            for k in (
                "id",
                "status",
                "version",
                "subject",
                "body",
                "deadline",
                "events",
            )
        }
        projection.update(student=handle, awaiting_review=bool(ticket["pending"]))
        yield owner, version, index, projection


def office_action(path, user, cmd):
    with database(path, write=cmd.op != "list", actor=user) as db:
        if user.role != "staff" or not user.active(db):
            raise SessionEnded
        if cmd.op != "list":
            require(cmd.id and cmd.version)
            row = next(queue(db, user.unit, cmd.id), None)
            if row is None:
                return JSONResponse({"error": "Ticket unavailable."}, 404)
            owner, version, index, current = row
            if current["version"] != cmd.version:
                raise tasks.Conflict()
            items = json.loads(
                db.execute(
                    "SELECT items FROM desks WHERE owner=?", (owner,)
                ).fetchone()[0]
            )
            task = items[index]
            require(
                task["stage"] not in tasks.CLOSED and task["ticket"]["id"] == cmd.id
            )
            require(cmd.op == "announce" or (not cmd.caption and not cmd.fluent))
            tasks.office(task, cmd)
            ticket = task["ticket"]
            ticket["events"][-1]["actor"] = user.handle
            task["history"] = (
                task["history"]
                + [
                    {
                        "event": "Office · " + ticket["events"][-1]["status"],
                        "time": int(time.time()),
                    }
                ]
            )[-30:]
            if (
                db.execute(
                    "UPDATE desks SET items=?,version=version+1 WHERE owner=? AND version=?",
                    (json.dumps(items, ensure_ascii=False), owner, version),
                ).rowcount
                != 1
            ):
                raise tasks.Conflict()
        tickets = [t for _, _, _, t in queue(db, user.unit)]
        tickets.sort(
            key=lambda t: (
                t["status"] in ("rejected", "resolved"),
                t["deadline"] or "9999-12-31",
                t["events"][0]["time"],
            )
        )
        return {"tickets": tickets}


def register(app, path, visitors, cookie, secure):
    def rotate_session(v, account):
        v.expires = 0
        fresh, session_id = visitors.find(None, True)
        if not fresh:
            return JSONResponse({"error": "Workspace busy. Try again shortly."}, 503)
        fresh.account = account
        response = JSONResponse({"account": account.public() if account else None})
        response.set_cookie(
            cookie,
            session_id,
            max_age=TTL,
            secure=secure,
            httponly=True,
            samesite="strict",
        )
        return response

    @app.post("/api/account/login")
    async def login(request: Request):
        v = request.state.visitor
        if v.busy or v.account:
            return JSONResponse({"error": "Sign out before switching accounts."}, 409)
        client = request.client.host if request.client else "unknown"
        try:
            if visitors.limited("login:" + client, limit=5):
                return JSONResponse({"error": "Too many attempts. Wait one minute."}, 429)
            b = strict(await request.body())
            require(set(b) == {"key"})
            user = lookup(path, b["key"])
            if not user:
                return JSONResponse({"error": "Unknown or expired access key."}, 401)
            if visitors.clock() >= v.expires:
                return JSONResponse({"error": "Reload before signing in."}, 409)
            visitors.rates.pop("login:" + client, None)
            return rotate_session(v, user)
        except (ValueError, TypeError, RecursionError):
            return JSONResponse({"error": "Check the access key format."}, 422)
        except (OSError, sqlite3.Error):
            return JSONResponse({"error": "Account storage unavailable."}, 503)

    @app.post("/api/account/logout")
    async def logout(request: Request):
        return rotate_session(request.state.visitor, None)

    @app.post("/api/office/handover")
    async def briefing(request: Request):
        try:
            selected = HandoverSelection.model_validate(
                strict(await request.body())
            ).tickets
            expect = {r.id: (r.version, r.awaiting_review) for r in selected}
            require(len(expect) == len(selected))
            require_current()
            user = request.state.visitor.account
            with database(path, actor=user, snapshot=True) as db:
                if user.role != "staff" or not user.active(db):
                    raise SessionEnded
                visible = {
                    t["id"]: t
                    for _, _, _, t in queue(db, user.unit)
                    if t["id"] in expect
                }
                actual = {
                    k: (t["version"], t["awaiting_review"]) for k, t in visible.items()
                }
                if actual != expect:
                    return JSONResponse(
                        {"error": "Inbox changed. Refresh and review again."}, 409
                    )
                return handover.report([visible[r.id] for r in selected])
        except (ValueError, TypeError, KeyError, RecursionError):
            return JSONResponse({"error": "Review up to 12 shared requests."}, 422)
        except (sqlite3.Error, OSError):
            return JSONResponse(
                {"error": "Office unavailable. Refresh before exporting."}, 503
            )

    @app.post("/api/office")
    async def office(request: Request):
        try:
            cmd = OfficeCommand.model_validate(strict(await request.body()))
            require_current()
            v = request.state.visitor
            if (
                visitors.clock() >= v.expires
                or not v.account
                or v.account.role != "staff"
            ):
                return JSONResponse({"error": "Sign in again."}, 401)
            return office_action(path, v.account, cmd)
        except tasks.Conflict:
            return JSONResponse(
                {"error": "Ticket changed. Refresh before responding."}, 409
            )
        except (ValueError, TypeError, KeyError, RecursionError):
            return JSONResponse({"error": "Review the reply and ticket status."}, 422)
        except (sqlite3.Error, OSError):
            return JSONResponse(
                {"error": "Office unavailable. Refresh and check the ticket."}, 503
            )


def main():
    parser = argparse.ArgumentParser(
        description="Manage an operator-provisioned desk. Keep credentials private."
    )
    parser.add_argument("action", choices=("issue", "rotate", "revoke"))
    parser.add_argument("handle")
    parser.add_argument("--role", choices=("student", "staff"))
    parser.add_argument("--unit")
    parser.add_argument("--days", type=int, default=7)
    storage = parser.add_mutually_exclusive_group()
    storage.add_argument("--db", type=Path, default=DEFAULT_DB)
    storage.add_argument("--postgres-admin", type=Path)
    args = parser.parse_args()
    if args.postgres_admin:
        args.db = postgres.Postgres(args.postgres_admin, operator=True)
    elif os.getenv("MUDICHACHU_PG_FILE"):
        parser.error("Choose the separate --postgres-admin profile for provisioning.")
    if not SLUG.fullmatch(args.handle):
        parser.error(
            "Use a pseudonym of 2–32 lowercase letters, digits, underscores or dashes."
        )
    if args.action == "revoke":
        revoke(args.db, args.handle)
        return
    if args.action == "issue" and not (
        args.role and args.unit and SLUG.fullmatch(args.unit)
    ):
        parser.error("Choose --role and --unit first.")
    folder = Path(".local/invitations")
    folder.mkdir(parents=True, exist_ok=True, mode=0o700)
    target = folder / (args.handle + "-" + secrets.token_hex(6) + ".txt")
    with target.open("x") as f:
        os.fchmod(f.fileno(), 0o600)
        key = (
            issue(args.db, args.handle, args.role, args.unit, args.days)
            if args.action == "issue"
            else rotate(args.db, args.handle, args.days)
        )
        f.write(key + "\n")
    print("Store privately and delete this copy after handoff.", target)


if __name__ == "__main__":
    main()
