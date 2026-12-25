"""Opt-in loopback task storage. Draft authority always stays in the visitor."""

import hashlib
import json
import secrets
import sqlite3
import time
from contextlib import closing
from datetime import date
from pathlib import Path
from typing import Literal

from fastapi import Request
from fastapi.responses import JSONResponse
from pydantic import Field

from .domain import Strict, require
from .provider import Unavailable, strict

TTL = 30 * 86400
COOKIE = "desk_owner"


class Command(Strict):
    op: str
    version: int = Field(ge=0)
    index: int | None = Field(default=None, ge=0)
    text: str = Field(default="", max_length=1200)
    ai: bool = False
    digest: str = ""
    preview: str = ""
    part: int | None = Field(default=None, ge=0)


class Plan(Strict):
    quotes: list[str] = Field(min_length=1, max_length=5)


class Meaning(Plan):
    kind: Literal["accepted", "rejected", "delayed", "requires_action", "unclear"]
    tamil: str = Field(min_length=1, max_length=450)


def evidence(model, raw, source):
    data = model.model_validate(raw)
    require(len(set(data.quotes)) == len(data.quotes))
    require(all(q.strip() and q in source and len(q) <= 400 for q in data.quotes))
    return data.model_dump()


def store(path, owner, version=None, items=None):
    if version is None and not path.exists():
        return 0, []
    path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    path.touch(mode=0o600, exist_ok=True)
    with closing(sqlite3.connect(path, timeout=1)) as db, db:
        db.execute("PRAGMA secure_delete=ON")
        db.execute(
            "CREATE TABLE IF NOT EXISTS desks(owner TEXT PRIMARY KEY,version INTEGER,items TEXT,expires INTEGER)"
        )
        db.execute("DELETE FROM desks WHERE expires<=?", (time.time(),))
        row = db.execute(
            "SELECT version,items FROM desks WHERE owner=?", (owner,)
        ).fetchone()
        current = row[0] if row else 0
        if version is None:
            return current, json.loads(row[1]) if row else []
        if version != current:
            raise Conflict()
        if items is None:
            db.execute("DELETE FROM desks WHERE owner=?", (owner,))
            return 0, []
        require(len(items) <= 40)
        db.execute(
            "INSERT OR REPLACE INTO desks VALUES (?,?,?,?)",
            (
                owner,
                current + 1,
                json.dumps(items, ensure_ascii=False),
                time.time() + TTL,
            ),
        )
        return current + 1, items


class Conflict(Exception):
    pass


def item(text):
    require(text.strip())
    return {
        "text": text.strip(),
        "stage": "Open",
        "due": "",
        "reply": None,
        "history": [],
    }


def update(items, b, state, proposal):
    if b.op == "add":
        items.append(item(b.text))
    elif b.op == "save":
        require(state["approved"] and b.digest and b.digest == state["digest"])
        require(not any(i.get("digest") == b.digest for i in items))
        items.append(
            {
                **item(state["subject"]),
                "body": state["body"],
                "digest": b.digest,
                "facts": [
                    {
                        "role": f["role"],
                        "value": f["value"],
                        "line": f["line"],
                        "quote": f["quote"],
                    }
                    for f in state["items"]
                    if f.get("role")
                ],
            }
        )
    elif b.op == "accept" and not proposal:
        raise Conflict()
    elif b.op == "accept" and proposal["index"] is None:
        items.extend(item(q) for q in proposal["quotes"])
    else:
        index = proposal["index"] if b.op == "accept" else b.index
        require(index is not None and index < len(items))
        task = items[index]
        if b.op == "delete":
            items.pop(index)
            return
        require(task["stage"] != "Completed")
        if b.op == "schedule":
            require(not b.text or date.fromisoformat(b.text).isoformat() == b.text)
            task["due"] = b.text
        elif b.op == "waiting":
            require(task["stage"] != "Waiting" and all(task.get("checked", [])))
            task["stage"] = "Waiting"
        elif b.op == "check":
            require(
                b.part is not None
                and b.part < len(task.get("checked", []))
                and task["stage"] != "Waiting"
            )
            task["checked"][b.part] = not task["checked"][b.part]
        elif b.op == "complete":
            require(all(task.get("checked", [])))
            task.update(stage="Completed", due="")
        elif b.op == "accept":
            stage = "Clarify" if proposal["kind"] == "unclear" else "Action required"
            proposal.pop("preview")
            if task["reply"]:
                task["prior"] = (task.get("prior", []) + [task["reply"]])[-4:]
            task.update(
                stage=stage,
                due="",
                reply=proposal,
                checked=[False] * len(proposal["quotes"]),
            )
        else:
            raise ValueError()
        task["history"] = (
            task["history"] + [{"event": b.op, "time": int(time.time())}]
        )[-30:]


def register(app, provider, path, clock):
    path = Path(path)

    @app.post("/api/tasks")
    async def tasks(request: Request):
        v = request.state.visitor
        if v.busy:
            return JSONResponse({"error": "Wait for the active request."}, 429)
        v.busy = True
        try:
            b = Command.model_validate(strict(await request.body()))
            raw = request.cookies.get(COOKIE)
            token = raw or secrets.token_urlsafe(32)
            owner = hashlib.sha256(token.encode()).hexdigest()
            version, items = store(path, owner) if raw else (0, [])
            proposal = None
            if b.op == "discard":
                v.proposal = None
            elif b.op != "list":
                if b.version != version:
                    raise Conflict()
                previous = getattr(v, "proposal", None)
                v.proposal = None
                if b.op in ("plan", "suggest"):
                    require(b.text.strip())
                    if b.op == "suggest":
                        require(
                            b.index is not None
                            and b.index < len(items)
                            and items[b.index]["stage"] != "Completed"
                        )
                    else:
                        require(b.index is None and b.ai)
                    if b.ai:
                        require(provider.live)
                        result = await provider.chat(b.op, {"source": b.text})
                        data = evidence(
                            Plan if b.op == "plan" else Meaning, result, b.text
                        )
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
                    if b.op == "accept" and (
                        not previous
                        or previous[:2] != (owner, version)
                        or b.preview != previous[2]["preview"]
                    ):
                        raise Conflict()
                    if b.op == "erase":
                        items = None
                    else:
                        update(items, b, v.state, previous[2] if previous else None)
                    version, items = store(path, owner, version, items)
            response = JSONResponse(
                {"items": items, "version": version, "proposal": proposal}
            )
            if b.op == "erase":
                response.delete_cookie(COOKIE)
            elif b.op != "list":
                response.set_cookie(
                    COOKIE, token, httponly=True, samesite="strict", max_age=TTL
                )
            return response
        except Conflict:
            return JSONResponse(
                {"error": "Task changed. Refresh the desk and review again."}, 409
            )
        except Unavailable as e:
            return JSONResponse({"error": str(e)}, 503)
        except (ValueError, RecursionError, TypeError, KeyError):
            return JSONResponse(
                {"error": "Check the input or use manual review. No changes saved."},
                422,
            )
        except (OSError, sqlite3.Error):
            return JSONResponse(
                {"error": "Local storage unavailable. Check disk access."}, 503
            )
        finally:
            v.busy = False
