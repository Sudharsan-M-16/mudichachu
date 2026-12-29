"""Opt-in local TLS MCP transport for a reviewed selection of fictional shared tickets.

No initialization in app.main, no account cookies, no provider client. A short-lived
bearer authorizes only the selected office projection. Revalidate on every request.
"""

import asyncio
import json
import re
import secrets
import sqlite3
import time
from collections import Counter, deque

from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse, Response
from starlette.concurrency import run_in_threadpool

from . import accounts, handover, provider, tasks
from .domain import require

LIMIT = 40
HOST = "127.0.0.1:9467"
VERSIONS = ("2025-11-25", "2025-06-18", "2025-03-26")
LISTS = {
    "list_due_requests": "due_today",
    "list_overdue_commitments": "past_promises",
    "list_revised_instructions": "revised",
}
DETAILS = {
    "get_task_status": ("office_status", "student_completion", "owner", "next_action"),
    "get_confirmed_facts": (
        "application_deadline",
        "deadline_source",
        "promise_dates",
        "promise_sources",
        "conflicts",
    ),
    "get_pending_requirements": ("requirements", "next_action"),
    "get_pickup_readiness": ("pickup", "next_action"),
}
DESCRIPTIONS = {
    "prepare_handover": "Read selected shared requests and current-turn requirements. Count requests separately from obligations. Never infer collection.",
    "list_due_requests": "Application deadlines today in India. Includes issued decisions.",
    "list_overdue_commitments": "Past explicit reply dates to check. Does not establish non-fulfilment.",
    "list_revised_instructions": "Tickets with a current pickup revision. Review before relying on it.",
    "get_task_status": "Office state and proposed next review. Student completion is private.",
    "get_confirmed_facts": "Shared application deadline and office promise evidence, separated by role.",
    "get_pending_requirements": "Recognized instructions in the latest reply. Completion is unknown. Review prior history in the inbox.",
    "get_pickup_readiness": "Shared pickup changes only. Personal preparation is never disclosed or inferred.",
}


def select(db, actor, selection):
    require(actor.role == "staff" and actor.active(db))
    require(type(selection) is dict and 1 <= len(selection) <= 12)
    require(
        all(
            re.fullmatch(r"[A-Za-z0-9_-]{27}", k) and type(v) is int and v > 0
            for k, v in selection.items()
        )
    )
    found = {}
    for owner, _, _, ticket in accounts.queue(db, actor.unit):
        key = ticket["id"]
        if key in selection:
            require(key not in found and ticket["version"] == selection[key])
            generation = db.execute(
                "SELECT generation FROM accounts WHERE owner=?", (owner,)
            ).fetchone()[0]
            found[key] = (generation, ticket)
    require(found.keys() == selection.keys())
    return [found[k] for k in selection]


def fingerprint(rows):
    return tasks.identity(json.dumps(rows, sort_keys=True))


def issue(path, actor, selection, *, reviewed=None):
    token = secrets.token_urlsafe(32)
    _issue(path, actor, selection, tasks.identity(token), reviewed)
    return token


def _issue(path, actor, selection, digest, reviewed, *, expires=None):
    """The local operator and the isolated demo share selection and accounting."""
    require(re.fullmatch(r"[0-9a-f]{64}", digest))
    with accounts.database(path, write=True) as db:
        rows = select(db, actor, selection)
        if reviewed is not None:
            require([t for _, t in rows] == reviewed)
        handover.report([t for _, t in rows])
        db.execute("""CREATE TABLE IF NOT EXISTS connector_grants(
            digest TEXT PRIMARY KEY, grant_id TEXT UNIQUE NOT NULL, owner TEXT NOT NULL,
            unit TEXT NOT NULL, generation INTEGER NOT NULL, selection TEXT NOT NULL,
            snapshot TEXT NOT NULL, expires REAL NOT NULL, uses INTEGER NOT NULL)""")
        db.execute("""CREATE TABLE IF NOT EXISTS connector_audit(
            grant_id TEXT, at REAL, operation TEXT, status INTEGER)""")
        db.execute("DELETE FROM connector_grants WHERE expires<=?", (time.time(),))
        db.execute("DELETE FROM connector_audit WHERE at<?", (time.time() - 7 * 86400,))
        deadline = time.time() + 900
        if expires is not None:
            require(time.time() < expires)
            deadline = min(deadline, expires)
        db.execute(
            "INSERT INTO connector_grants VALUES (?,?,?,?,?,?,?,?,0)",
            (
                digest,
                secrets.token_hex(12),
                actor.owner,
                actor.unit,
                actor.generation,
                json.dumps(selection),
                fingerprint(rows),
                deadline,
            ),
        )


def revoke(path, token):
    revoke_digest(path, tasks.identity(token))


def revoke_digest(path, digest):
    with accounts.database(path, write=True) as db:
        db.execute(
            "DELETE FROM connector_grants WHERE digest=?", (digest,)
        )


def definition(name):
    schema = {"type": "object", "additionalProperties": False, "properties": {}}
    if name in DETAILS:
        schema.update(
            properties={"ref": {"type": "string", "pattern": r"^R([1-9]|1[0-2])$"}},
            required=["ref"],
        )
    return {
        "name": name,
        "description": DESCRIPTIONS[name],
        "inputSchema": schema,
        "annotations": {
            "readOnlyHint": True,
            "destructiveHint": False,
            "openWorldHint": False,
        },
    }


def read(name, args, report):
    require(type(args) is dict)
    if name in DETAILS:
        require(args.keys() == {"ref"})
        item = next((r for r in report["requests"] if r["ref"] == args["ref"]), None)
        require(item)
        return {k: item[k] for k in ("ref", "revision", "source", *DETAILS[name])}
    require(not args)
    if name in LISTS:
        return {k: report[k] for k in ("as_of", LISTS[name], "scope")}
    require(name == "prepare_handover")
    return report


def rpc(message, report):
    request_id = message.get("id")
    valid_id = (
        type(request_id) is int
        and abs(request_id) < 2**53
        or type(request_id) is str
        and 0 < len(request_id) <= 128
        and request_id.isprintable()
    )
    envelope = {"jsonrpc": "2.0", "id": request_id if valid_id else None}
    method = message.get("method")
    params = message.get("params", {})

    def error(code, reason):
        return JSONResponse(
            {**envelope, "error": {"code": code, "message": reason}}
        ), "refused"

    if (
        message.get("jsonrpc") != "2.0"
        or not isinstance(method, str)
        or type(params) is not dict
        or not message.keys() <= {"jsonrpc", "id", "method", "params"}
    ):
        return error(-32600, "Invalid request")
    if method == "notifications/initialized" and "id" not in message:
        return Response(status_code=202), method
    if not valid_id:
        return error(-32600, "Invalid request")
    if method == "initialize":
        version = params.get("protocolVersion")
        result = {
            "protocolVersion": version if version in VERSIONS else VERSIONS[0],
            "capabilities": {"tools": {"listChanged": False}},
            "serverInfo": {"name": "mudichachu-office", "version": "1.0.0"},
        }
    elif method == "ping":
        result = {}
    elif method == "tools/list":
        result = {"tools": [definition(name) for name in DESCRIPTIONS]}
    elif method == "tools/call":
        try:
            require(params.keys() <= {"name", "arguments", "_meta"})
            method = params["name"]
            require(isinstance(method, str) and method in DESCRIPTIONS)
            output = read(method, params.get("arguments", {}), report)
        except (ValueError, KeyError):
            return error(-32602, "Tool or selection unavailable")
        result = {
            "content": [
                {"type": "text", "text": json.dumps(output, ensure_ascii=False)}
            ],
            "isError": False,
        }
    else:
        return error(-32601, "Method unavailable")
    return JSONResponse({**envelope, "result": result}), method


def dispatch(path, digest, message, reviewed_report=None):
    # Serialize revocation, grant consumption and snapshot reads with ticket edits.
    with accounts.database(path, write=True) as db:
        row = db.execute(
            """SELECT grant_id,owner,unit,generation,selection,snapshot,uses
            FROM connector_grants WHERE digest=? AND expires>?""",
            (digest, time.time()),
        ).fetchone()
        if not row:
            return Response(status_code=401), "unavailable"
        grant, owner, unit, generation, scope, snapshot, uses = row
        if uses >= LIMIT:
            return Response(status_code=429), "limit"
        db.execute("UPDATE connector_grants SET uses=uses+1 WHERE digest=?", (digest,))
        try:
            actor = accounts.Account(owner, "", "staff", unit, generation)
            rows = select(db, actor, provider.strict(scope))
            require(fingerprint(rows) == snapshot)
            report = handover.report([t for _, t in rows])
            # A date change can move a promise into a different bucket even
            # when no ticket has changed since the operator reviewed it.
            if reviewed_report is not None:
                require(fingerprint(report) == reviewed_report)
            response, operation = rpc(message, report)
        except (TypeError, ValueError, KeyError, IndexError):
            db.execute("DELETE FROM connector_grants WHERE digest=?", (digest,))
            response, operation = Response(status_code=401), "stale"
        db.execute(
            "INSERT INTO connector_audit VALUES (?,?,?,?)",
            (grant, time.time(), operation, response.status_code),
        )
        return response, operation


class Preview:
    """One temporary HTTPS hostname, one worker and two disjoint credentials.

    Discovery never reaches storage. The local operator can permanently retire
    that credential for one independently issued, revocable database grant.
    There is no remote control route or implicit activation on a tool call.
    """

    hostname = re.compile(r"[a-z0-9][a-z0-9-]{0,61}[a-z0-9]\.trycloudflare\.com")

    def __init__(self, host, discovery_digest, *, clock=time.monotonic):
        require(self.hostname.fullmatch(host))
        require(re.fullmatch(r"[0-9a-f]{64}", discovery_digest))
        self.host = host
        self.clock = clock
        self.until = clock() + 5400
        self.discovery = discovery_digest
        self.grant = None
        self.counts = Counter()
        self.remaining = LIMIT

    def activate(self, digest):
        require(self.clock() < self.until and self.discovery and not self.grant)
        require(re.fullmatch(r"[0-9a-f]{64}", digest) and digest != self.discovery)
        self.discovery = None
        self.until = min(self.until, self.clock() + 900)
        self.grant = digest

    def close(self):
        self.discovery = self.grant = None

    def matches(self, request):
        # No forwarded hostname. The default origin also requires local TLS.
        headers = request.headers
        return (
            request.scope.get("raw_path") == b"/mcp"
            and headers.getlist("x-forwarded-proto") == ["https"]
            and "forwarded" not in headers
            and "x-forwarded-host" not in headers
        )

    def secure_transport(self, request):
        return request.scope["scheme"] == "https"

    def authorize(self, digest):
        key = self.discovery or self.grant
        return bool(key and self.clock() < self.until and secrets.compare_digest(key, digest))

    def inspect(self, message):
        # Runs on the one event loop with no suspension between check and debit.
        if self.remaining <= 0:
            return Response(status_code=429), "limit"
        self.remaining -= 1
        if message.get("method") not in (
            "initialize", "notifications/initialized", "tools/list", "ping"
        ):
            self.counts["denied"] += 1
            return Response(status_code=403), "denied"
        response, operation = rpc(message, None)
        self.counts[operation] += 1
        return response, operation


def application(path, *, preview=None, reviewed_report=None, audit=None):
    app = FastAPI(
        docs_url=None, redoc_url=None, openapi_url=None, redirect_slashes=False
    )
    window = deque()

    @app.middleware("http")
    async def guard(request, call_next):
        now = time.monotonic()
        while window and window[0] <= now - 60:
            window.popleft()
        headers = request.headers
        host = preview.host if preview else HOST
        secure = (
            preview.secure_transport(request)
            if preview else request.scope["scheme"] == "https"
        )
        if (
            not secure
            or headers.getlist("host") != [host]
            or headers.getlist("origin") not in ([], ["https://" + host])
            or "cookie" in headers
            or request.scope["query_string"]
            or (preview and not preview.matches(request))
        ):
            response = Response(status_code=403)
        elif len(window) >= 120:
            response = Response(status_code=429)
        else:
            window.append(now)
            response = await call_next(request)
        response.headers["cache-control"] = "no-store"
        response.headers["x-content-type-options"] = "nosniff"
        if response.status_code == 401:
            response.headers["www-authenticate"] = "Bearer"
        if audit:
            audit(response.status_code, getattr(request.state, "operation", "rejected"))
        return response

    @app.post("/mcp")
    async def handle(request: Request):
        h = request.headers
        auth = h.getlist("authorization")
        if len(auth) != 1 or not re.fullmatch(r"Bearer [A-Za-z0-9_-]{43}", auth[0]):
            return Response(status_code=401)
        digest = tasks.identity(auth[0][7:])
        if preview and not preview.authorize(digest):
            return Response(status_code=401)
        if (
            len(h.getlist("content-type")) != 1
            or h["content-type"].split(";")[0].lower() != "application/json"
            or "content-encoding" in h
        ):
            return Response(status_code=415)
        if (
            len(h.getlist("mcp-protocol-version")) > 1
            or h.get("mcp-protocol-version", VERSIONS[0]) not in VERSIONS
        ):
            return Response(status_code=400)
        try:
            raw = bytearray()
            async with asyncio.timeout(3):
                async for chunk in request.stream():
                    if len(raw) + len(chunk) > 8192:
                        return Response(status_code=413)
                    raw.extend(chunk)
            message = provider.strict(raw.decode("utf-8"))
            if preview and not preview.authorize(digest):
                return Response(status_code=401)
            if preview and preview.discovery:
                response, operation = preview.inspect(message)
            else:
                response, operation = await run_in_threadpool(
                    dispatch, path, digest, message, reviewed_report
                )
            request.state.operation = operation
            return response
        except (ValueError, TypeError, TimeoutError, RecursionError):
            return Response(status_code=400)
        except (sqlite3.Error, OSError):
            return Response(status_code=503)

    return app
