"""One private, student-initiated, read-only browser conversation.

Use the web SDK audio interface on the device and the matching 0.0.42 wire
format here. The browser cannot choose an agent, variables, tool, or URL.
"""

import asyncio
import base64
import json
import re
import sqlite3
import time
from contextlib import suppress
from dataclasses import dataclass
from datetime import datetime

import httpx
from fastapi import Request, WebSocket, WebSocketDisconnect
from fastapi.responses import JSONResponse, Response

from . import accounts, announcements, handover, provider, tasks, voice_agent
from .domain import explicit_value, require
from .visitors import SessionEnded, require_current

PATH = "/api/desk/conversation"
WALL_SECONDS = 42
# PCM16, mono, 16 kHz. A second counts even in silence.
INPUT_LIMIT = 32_000 * 35
OUTPUT_LIMIT = 32_000 * 35
ERRORS = (
    KeyError,
    IndexError,
    ValueError,
    AttributeError,
    OSError,
    TypeError,
    RecursionError,
    SessionEnded,
    tasks.Conflict,
    sqlite3.Error,
    httpx.HTTPError,
    ImportError,
    OverflowError,
)


@dataclass(frozen=True)
class Snapshot:
    index: int
    version: int
    digest: str
    variables: dict


def _slot(line, move):
    slot = announcements.SLOT.fullmatch(line)
    require(slot)
    when = line[slot.end(1) + 4 :].rstrip(".")
    parts = re.split(" from ", when, flags=re.IGNORECASE)
    day = explicit_value(parts[0])
    hours = ""
    if len(parts) == 2:
        hours = parts[1]
        times = re.split(
            " to ", re.sub(" IST$", "", hours, flags=re.IGNORECASE), flags=re.IGNORECASE
        )
        clocks = [
            datetime.strptime(
                t.replace(" ", ""), "%I:%M%p" if ":" in t else "%I%p"
            ).time()
            for t in times
        ]
        require(len(clocks) == 2 and clocks[0] < clocks[1])
        hours = " from " + hours
    place = slot[1]
    if move:
        require(
            move["slot"] == line and re.fullmatch(r"Window [1-9][0-9]{0,3}", move["to"])
        )
        place = move["to"]
    return ("Revised " if move else "") + f"pickup at {place} on {day}{hours}."


def variables(task):
    """Export canonical roles and complete, reviewed templates. Omit identity and free prose."""
    require(task.get("digest") and task["workflow"] in {"certificate", "reimbursement"})
    require(task["stage"] in {"Waiting", "Open", "Action required"})
    require(
        not any(task.get(k) for k in ("archived", "outstanding", "external", "link"))
    )
    require(not announcements.pending(task))
    context = []
    for fact in task["facts"]:
        role = fact["role"]
        if role in ("application_deadline", "request_date"):
            day = fact["value"]
            require(
                re.fullmatch(r"20[0-9]{2}-[0-9]{2}-[0-9]{2}", day)
                and explicit_value(day) == day
            )
            context.append(f"{role.replace('_', ' ')} {day}.")
    require(len(context) <= 2)
    ticket = task.get("ticket")
    reply = task.get("reply")
    status = "No reviewed office reply. Submission unknown."
    instructions = []
    if ticket:
        require(not ticket["pending"] and ticket["digest"] == task["digest"])
        status = ticket["status"]
        require(status in handover.STATUS)
        if status in {"received", "seen"}:
            require(not reply)
            status = f"Office marked {status}. No decision yet."
        else:
            require(
                reply
                and reply.get("ticket_version")
                and not reply.get("channel")
                and not reply.get("conflict")
            )
            source = ticket["events"][reply["ticket_version"] - 1]
            require(source["text"] == reply["source"] and source["status"] == status)
            require(
                all(
                    e["status"] == "pickup update"
                    for e in ticket["events"][reply["ticket_version"] :]
                )
            )
            duties, promises, slots = handover._reply(source["text"], "office")
            require(len(slots) <= 1 and len(promises) <= 1)
            for line in source["text"].splitlines():
                line = line.strip()
                if not line:
                    continue
                if announcements.SLOT.fullmatch(line):
                    context.append(_slot(line, reply.get("move")))
                elif line.removesuffix(".").lower() in handover.ACTIONS:
                    instructions.append(line)
                elif handover.PROMISE.fullmatch(line):
                    context.append(
                        "Office response promise "
                        + promises[0]["date"]
                        + ". Fulfilment unknown."
                    )
                else:
                    context.append(line)
            require(len(instructions) == len(duties))
            if task.get("changes"):
                require(
                    all(
                        c["state"] == "applied" and c["origin"] == "Assigned office"
                        for c in task["changes"]
                    )
                )
                require(slots and reply.get("move"))
            status = f"Office marked {status}. Student completion unknown."
    else:
        require(not reply and not task.get("changes"))
    fields = {
        "user_name": "Student",
        "request_type": {
            "certificate": "Bonafide certificate",
            "reimbursement": "Reimbursement",
        }[task["workflow"]],
        "request_status": status,
        "missing_documents": "Missing items unknown. Reviewed instructions: "
        + " ".join(instructions)
        if instructions
        else "Unknown.",
        "next_action": "Review the instructions. Confirm unclear details with the office. Never infer readiness or permission.",
        "conversation_summary": "Reviewed fictional task. " + " ".join(context),
        "call_summary": "No outcome recorded. Advice only.",
    }
    require(sum(len(x) for x in fields.values()) <= 1200)
    return fields


def snapshot(path, user, index, version):
    require(
        user.role == "student"
        and type(index) is int
        and 0 <= index < 40
        and type(version) is int
        and version > 0
    )
    with accounts.database(path) as db:
        db.execute("BEGIN")
        require(user.active(db))
        row = db.execute(
            "SELECT version,items FROM desks WHERE owner=? AND expires>?",
            (user.owner, time.time()),
        ).fetchone()
        require(row and row[0] == version)
        items = json.loads(row[1])
        require(index < len(items))
        task = items[index]
        fields = variables(task)
        digest = voice_agent._digest(
            "conversation-v1", user.owner, user.generation, index, version, task, fields
        )
        return Snapshot(index, version, digest, fields)


def approve(path, spec, user, reviewed):
    provider.check_pilot(path, "MUDICHACHU_VOICE_GRANT", Conversation.label)
    require(user.role == "student" and spec.version == 5)
    voice_agent._issue(
        path, spec, user.handle, reviewed.index, reviewed.version, reviewed.digest
    )


class Conversation(voice_agent.Pilot):
    label = "reviewed-conversation"
    streaming = True
    modules = None

    def offer(self, handle):
        offer = super().offer(handle)
        if offer and self.spec.version == 5:
            return {**offer, "conversation": True}
        return None


def check_offer(pilot, path, user, params):
    offer = pilot.offer(user.handle)
    require(offer and params.keys() == {"index", "version"})
    selection = snapshot(path, user, params["index"], params["version"])
    require(pilot.grant()["input"] == selection.digest)
    return selection


def register(app, pilot, path, clock, visitors, origin, cookie):
    @app.post(PATH)
    async def preview(request: Request):
        try:
            require_current()
            user = request.state.visitor.account
            selected = check_offer(
                pilot, path, user, provider.strict(await request.body())
            )
            return {
                "variables": selected.variables,
                "review": voice_agent._digest(
                    request.state.visitor.state["nonce"], selected.digest
                ),
            }
        except ERRORS:
            return JSONResponse(
                {"error": "Task or voice permission changed. Use Ask my desk."}, 403
            )

    @app.get(PATH + "/{module}")
    async def audio_module(module: str, request: Request):
        user = request.state.visitor.account
        if (
            not pilot.modules
            or module not in pilot.modules
            or not pilot.enabled(user.handle)
        ):
            return Response(status_code=404)
        return Response(pilot.modules[module], media_type="text/javascript")

    @app.websocket(PATH)
    async def stream(ws: WebSocket):
        visitor = None
        owns = False
        opening = None
        code = 1008
        try:
            h = ws.headers
            require(
                ws.url.scheme == "ws"
                and not ws.url.query
                and h.getlist("host") == [origin.split("://")[1]]
                and h.getlist("origin") == [origin]
                and len(h.getlist("cookie")) == 1
                and "sec-websocket-protocol" not in h
            )
            require(not visitors.limited(ws.client.host if ws.client else "unknown"))
            key = ws.cookies.get(cookie)
            visitor, _ = visitors.find(key, False)
            require(
                visitor
                and not visitor.busy
                and visitor.account
                and visitor.account.role == "student"
            )
            user = visitor.account
            require(pilot.enabled(user.handle))
            visitor.busy = owns = True
            await ws.accept()
            async with asyncio.timeout(4):
                start = await ws.receive_text()
            require(len(start) <= 512)
            body = provider.strict(start)
            require(
                body.pop("consent") is True
                and body.pop("nonce") == visitor.state["nonce"]
            )
            review = body.pop("review")
            selected = check_offer(pilot, path, user, body)
            require(
                review == voice_agent._digest(visitor.state["nonce"], selected.digest)
            )

            # Listen for cancellation before signing. No mic frame is legal until ready.
            opening = asyncio.create_task(ws.receive())

            def current():
                require(opening is None or not opening.done())
                require(
                    visitors.sessions.get(key) is visitor
                    and visitor.account is user
                    and visitor.expires > clock()
                )
                require(
                    snapshot(path, user, selected.index, selected.version).digest
                    == selected.digest
                )

            async with (
                asyncio.timeout(WALL_SECONDS),
                pilot.connection(user.handle, selected.digest, current) as (
                    socket,
                    reference,
                    allowed,
                ),
            ):
                first_packet, opening = opening, None
                await exchange(
                    ws, socket, reference, selected.variables, allowed, first_packet
                )
            code = 1000
        except (*ERRORS, RuntimeError, WebSocketDisconnect):
            pass
        finally:
            if opening is not None:
                opening.cancel()
                await asyncio.gather(opening, return_exceptions=True)
            if owns:
                visitor.busy = False
            with suppress(RuntimeError, WebSocketDisconnect, OSError):
                await ws.close(code)


async def exchange(ws, socket, reference, fields, allowed, browser):
    """Duplex relay. Keep the signed address, ids, KB details and post-call fields private."""

    async def send(name, **fields):
        await socket.send(
            json.dumps(
                {
                    "type": "client." + name,
                    "origin": "client",
                    "timestamp": time.time(),
                    **fields,
                }
            )
        )

    async def receive():
        frame = await socket.recv()
        require(type(frame) is str and len(frame.encode()) <= 65536)
        return provider.strict(frame)

    connected = False
    sent = received = transcripts = frames = 0
    # A single reader per side. Await each write to bound queued audio.
    upstream = asyncio.create_task(receive())
    started = checked = time.monotonic()
    try:
        await send(
            "action.interaction_start",
            agent_variables=fields,
            initial_language_name="Tamil",
        )
        while True:
            done, _ = await asyncio.wait(
                {upstream, browser}, timeout=0.25, return_when=asyncio.FIRST_COMPLETED
            )
            now = time.monotonic()
            if now - checked >= 0.25:
                allowed()
                checked = now
            if browser in done:
                packet = browser.result()
                if (
                    packet["type"] == "websocket.disconnect"
                    or packet.get("text") == "stop"
                ):
                    await send("action.interaction_end")
                    return
                pcm = packet.get("bytes")
                require(connected and type(pcm) is bytes and len(pcm) == 960)
                sent += len(pcm)
                require(sent <= INPUT_LIMIT and sent <= 32000 * (now - started + 1))
                await send(
                    "media.audio_chunk",
                    format="audio/wav",
                    sample_rate=16000,
                    audio_base64=base64.b64encode(pcm).decode(),
                )
                browser = asyncio.create_task(ws.receive())
            if upstream not in done:
                continue
            msg = upstream.result()
            frames += 1
            require(frames <= 2000 and msg["origin"] == "server")
            kind = msg["type"]
            if kind == "server.system.ping":
                require(type(msg["event_id"]) is int and 0 <= msg["event_id"] < 2**63)
                await send("system.pong", event_id=msg["event_id"])
            elif not connected:
                require(
                    kind == "server.action.interaction_connected"
                    and msg["reference_id"] == reference
                    and voice_agent.ID.fullmatch(msg["interaction_id"])
                )
                allowed()
                started = time.monotonic()
                connected = True
                await ws.send_json({"event": "ready"})
            elif kind == "server.event.transcription":
                allowed()
                words = msg["content"].strip()
                transcripts += 1
                require(
                    transcripts <= 24
                    and msg["role"] in ("bot", "user")
                    and 0 < len(words) <= 500
                    and words.isprintable()
                    and not tasks.RESTRICTED_REPLY.search(words)
                )
                await ws.send_json({"event": msg["role"], "text": words})
            elif kind == "server.media.audio_chunk":
                require(
                    msg["format"] == "audio/wav"
                    and msg.get("sample_rate", 16000) == 16000
                    and msg["status"] in ("pending", "completed")
                )
                audio = base64.b64decode(msg["audio_base64"], validate=True)
                received += len(audio)
                require(len(audio) % 2 == 0 and received <= OUTPUT_LIMIT)
                if audio:
                    await ws.send_bytes(audio)
            elif kind == "server.event.user_interrupt":
                await ws.send_json({"event": "interrupt"})
            elif kind == "server.action.interaction_end":
                await ws.send_json({"event": "end"})
                return
            else:
                require(
                    kind
                    in {
                        "server.event.user_speech_start",
                        "server.event.user_speech_end",
                        "server.event.language_change",
                        "server.event.variable_update",
                        "server.event.kb_query",
                    }
                )
            upstream = asyncio.create_task(receive())
    finally:
        for task in (upstream, browser):
            task.cancel()
        await asyncio.gather(upstream, browser, return_exceptions=True)
