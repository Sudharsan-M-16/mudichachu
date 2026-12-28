"""Optional one-question Sarvam Voice Agent. No task access, tool interface or output audio.

Wire contract follows sarvam-conv-ai-sdk 1.1.1. Use a dedicated committed
routing agent. Only a reviewed question and one of six labels can return.
"""

import asyncio
import base64
import fcntl
import hashlib
import json
import logging
import os
import re
import secrets
import sqlite3
import time
from contextlib import asynccontextmanager
from dataclasses import dataclass
from pathlib import Path
from urllib.parse import parse_qsl, urlencode

import httpx
from fastapi import Request
from fastapi.responses import JSONResponse

from . import accounts, desk_audio, provider, tasks
from .domain import require
from .visitors import require_current

ROOT = "https://apps.sarvam.ai/api/app-runtime"
TOPICS = {"VISIT", "DOCUMENTS", "CHANGES", "DATES", "NEXT", "CLARIFY"}
MAX_WAV = 44 + 6 * 32000
ID = re.compile(r"[A-Za-z0-9_-]{1,100}")
WSS = re.compile(
    r"wss://(?:[a-z0-9-]+\.)+sarvam\.ai/(?:[A-Za-z0-9_-]+/)*[A-Za-z0-9_-]+/?"
)


@dataclass(frozen=True)
class Deployment:
    org: str
    workspace: str
    app: str
    version: int
    endpoint: str

    def __post_init__(self):
        require(all(ID.fullmatch(x) for x in (self.org, self.workspace, self.app)))
        require(type(self.version) is int and 0 < self.version < 2**31)
        require(len(self.endpoint) <= 512 and WSS.fullmatch(self.endpoint))

    @property
    def signing_url(self):
        return f"{ROOT}/orgs/{self.org}/workspaces/{self.workspace}/apps/{self.app}/url"


def connect_url(spec, url, *, streaming=False):
    # A signed query is a bearer credential. No redirects, user-supplied
    # destinations, account IDs, API keys, or persistent caller identifiers.
    require(
        type(url) is str and len(url) <= 4096 and url.isascii() and url.isprintable()
    )
    prefix = spec.endpoint + "?"
    require(
        url.startswith(prefix) and "#" not in url and "\\" not in url and " " not in url
    )
    args = parse_qsl(
        url[len(prefix) :],
        strict_parsing=True,
        keep_blank_values=True,
        max_num_fields=24,
        errors="strict",
    )
    require(args and len({k.lower() for k, _ in args}) == len(args))
    require(
        all(
            ID.fullmatch(k)
            and v
            and v.isprintable()
            and k.lower()
            not in {
                "user_identifier",
                "user_identifier_type",
                "sample_rate",
                "input_sample_rate",
                "output_sample_rate",
                "interaction_type",
                "version",
                "api_key",
            }
            for k, v in args
        )
    )
    return (
        url
        + "&"
        + urlencode(
            {
                "user_identifier": secrets.token_urlsafe(18),
                "user_identifier_type": "custom",
                "interaction_type": "call",
                **(
                    {"input_sample_rate": "16000", "output_sample_rate": "16000"}
                    if streaming else {"sample_rate": "16000"}
                ),
            }
        )
    )


def _digest(*parts):
    return hashlib.sha256(json.dumps(parts, separators=(",", ":")).encode()).hexdigest()


def _binding(spec, handle):
    return _digest(spec.signing_url, spec.version, spec.endpoint, handle)


def _audio(index, version, raw):
    require(
        type(index) is int and 0 <= index < 40 and type(version) is int and version > 0
    )
    require(44 < len(raw) <= MAX_WAV)
    provider.wav(raw)
    return _digest(index, version, hashlib.sha256(raw).hexdigest())


def approve(path, spec, handle, index, version, raw):
    """Operator only. Never replace a grant, including one partly consumed."""
    provider.check_pilot(path, "MUDICHACHU_VOICE_GRANT", "one-question")
    require(accounts.SLUG.fullmatch(handle))
    _issue(path, spec, handle, index, version, _audio(index, version, raw))


def _issue(path, spec, handle, index, version, digest):
    # Both modes share an exclusive ledger. Starting a pilot never replenishes it.
    entry = {
        "binding": _binding(spec, handle),
        "input": digest,
        "target": index,
        "version": version,
        "expires": int(time.time()) + 900,
        "attempts": {"sign": 0, "socket": 0},
    }
    with path.with_suffix(".voice-agent.json").open("x") as stream:
        os.fchmod(stream.fileno(), 0o600)
        json.dump(entry, stream)
        stream.flush()
        os.fsync(stream.fileno())


@asynccontextmanager
async def _socket(url):
    from websockets.asyncio.client import connect
    from websockets.exceptions import WebSocketException

    class OneConnection(connect):
        def process_redirect(self, exc):
            return exc

    # Suppress transport diagnostics which can include signed paths or frames.
    logger = logging.getLogger("mudichachu.private.voice-agent")
    logger.disabled = True
    try:
        async with OneConnection(
            url,
            proxy=None,
            compression=None,
            open_timeout=4,
            close_timeout=1,
            ping_interval=None,
            max_size=65536,
            max_queue=4,
            logger=logger,
        ) as connection:
            yield connection
    except WebSocketException:
        raise ValueError("Connection ended") from None


async def exchange(socket, reference, pcm, current):
    async def send(name, **fields):
        await socket.send(
            json.dumps(
                dict(
                    type="client." + name,
                    origin="client",
                    timestamp=time.time(),
                    **fields,
                )
            )
        )

    await send("action.interaction_start")
    connected = False
    question = None
    size = 0
    for _ in range(64):
        frame = await socket.recv()
        require(type(frame) is str)
        length = len(frame.encode())
        size += length
        require(length <= 65536 and size <= 512000)
        msg = provider.strict(frame)
        require(msg["origin"] == "server")
        kind = msg["type"]
        if kind == "server.system.ping":
            require(type(msg["event_id"]) is int and 0 <= msg["event_id"] < 2**63)
            await send("system.pong", event_id=msg["event_id"])
        elif kind == "server.action.interaction_connected":
            require(
                not connected
                and msg["reference_id"] == reference
                and ID.fullmatch(msg["interaction_id"])
            )
            current()
            connected = True
            await send(
                "media.audio",
                format="audio/wav",
                sample_rate=16000,
                transcribe=True,
                audio_base64=base64.b64encode(pcm).decode("ascii"),
            )
        elif kind == "server.event.transcription":
            require(connected)
            words = msg["content"].strip()
            if msg["role"] == "user":
                require(
                    question is None
                    and 0 < len(words) <= 200
                    and words.isprintable()
                    and not tasks.RESTRICTED_REPLY.search(words)
                )
                question = words
            else:
                require(msg["role"] == "bot" and question and words in TOPICS)
                await send("action.interaction_end")
                current()
                return {"transcript": question, "topic": words}
        else:
            # Discard generated speech. Unknown events, including tool calls, stop the turn.
            require(
                connected
                and kind
                in {
                    "server.media.audio_chunk",
                    "server.event.user_speech_start",
                    "server.event.user_speech_end",
                }
            )
    raise ValueError("Frame limit")


class Pilot:
    label = "one-question"
    streaming = False

    def __init__(self, key, spec, path=provider.LEDGER, transport=None, socket=None):
        require(key and key.strip())
        self._key, self.spec, self.path = key, spec, Path(path)
        self.side = self.path.with_suffix(".voice-agent.json")
        self._transport, self._socket = transport, socket or _socket

    def grant(self):
        provider.check_pilot(self.path, "MUDICHACHU_VOICE_GRANT", self.label)
        data = provider.strict(self.side.read_bytes())
        require(
            data.keys()
            == {"attempts", "binding", "input", "expires", "target", "version"}
        )
        require(type(data["target"]) is int and 0 <= data["target"] < 40)
        require(type(data["version"]) is int and data["version"] > 0)
        require(
            type(data["expires"]) is int
            and time.time() < data["expires"] <= time.time() + 900
        )
        require(
            all(re.fullmatch(r"[0-9a-f]{64}", data[k]) for k in ("input", "binding"))
        )
        counts = data["attempts"]
        require(
            counts.keys() == {"sign", "socket"}
            and all(type(c) is int for c in counts.values())
        )
        require(0 <= counts["socket"] <= counts["sign"] <= 1)
        return data

    def counts(self):
        return self.grant()["attempts"]

    def offer(self, handle):
        try:
            data = self.grant()
            if (
                data["binding"] == _binding(self.spec, handle)
                and data["attempts"]["sign"] == 0
            ):
                return {"index": data["target"], "version": data["version"]}
        except (
            KeyError,
            AttributeError,
            OSError,
            ValueError,
            TypeError,
            RecursionError,
        ):
            return None
        return None

    def enabled(self, handle):
        return bool(self.offer(handle))

    def reserve(self, step, handle, digest):
        with self.path.with_suffix(".lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            data = self.grant()
            counts = data["attempts"]
            require(
                data["binding"] == _binding(self.spec, handle)
                and data["input"] == digest
            )
            require(not counts[step] and counts["sign"] == int(step == "socket"))
            counts[step] = 1
            provider._write_counter(self.side, data)

    @asynccontextmanager
    async def connection(self, handle, digest, current):
        current()
        self.reserve("sign", handle, digest)
        async with (
            httpx.AsyncClient(
                transport=self._transport,
                trust_env=False,
                follow_redirects=False,
                timeout=4,
            ) as client,
            client.stream(
                "GET",
                self.spec.signing_url,
                params={"version": self.spec.version, "interaction_type": "call"},
                headers={"X-API-Key": self._key, "Accept-Encoding": "identity"},
            ) as response,
        ):
            require(
                response.status_code == 200
                and response.headers.get("content-encoding", "identity") == "identity"
            )
            data = bytearray()
            async for chunk in response.aiter_bytes():
                require(len(data) + len(chunk) <= 8192)
                data.extend(chunk)
            result = provider.strict(bytes(data))
        url = connect_url(self.spec, result["url"], streaming=self.streaming)
        require(ID.fullmatch(result["reference_id"]))
        current()
        self.reserve("socket", handle, digest)

        def allowed():
            current()
            entry = self.grant()
            require(
                entry["binding"] == _binding(self.spec, handle)
                and entry["input"] == digest
                and entry["attempts"]["socket"] == 1
            )

        async with self._socket(url) as socket:
            allowed()
            yield socket, result["reference_id"], allowed

    async def ask(self, handle, digest, raw, current):
        async with self.connection(handle, digest, current) as (socket, reference, allowed):
            return await exchange(socket, reference, raw[44:], allowed)


def register(app, pilot, path, clock):
    @app.post("/api/desk/ask-voice")
    async def ask(request: Request):
        v = request.state.visitor
        user = v.account
        if not user or user.role != "student" or not pilot.enabled(user.handle):
            return desk_audio.error(
                "Voice pilot is off. Choose a question instead.", 403
            )
        if v.busy:
            return desk_audio.error("Wait for the current operation.", 429)
        v.busy = True
        try:
            async with request.form(
                max_files=1, max_fields=4, max_part_size=128
            ) as form:
                require(
                    set(form) == {"target", "version", "consent", "review", "file"}
                    and len(form.multi_items()) == 5
                )
                require(form["review"] == form["consent"] == "yes")
                target = form["target"]
                require(
                    re.fullmatch(r"(?:[1-3]?[0-9])", target)
                    and re.fullmatch(r"[1-9][0-9]{0,11}", form["version"])
                )
                version = int(form["version"])
                require(getattr(form["file"], "content_type", None) == "audio/wav")
                raw = await form["file"].read(MAX_WAV + 1)
                digest = _audio(int(target), version, raw)

            def current():
                require_current()
                if (
                    clock() >= v.expires
                    or v.account != user
                    or not accounts.active(path, user)
                ):
                    raise tasks.Conflict()
                revision, items = tasks.store(path, user.owner, account=user)
                if revision != version or int(target) >= len(items):
                    raise tasks.Conflict()
                row = items[int(target)]
                if row["stage"] in tasks.CLOSED or row.get("archived"):
                    raise tasks.Conflict()

            async with asyncio.timeout(15):
                answer = await pilot.ask(user.handle, digest, raw, current)
                current()
                return JSONResponse(answer)
        except tasks.Conflict:
            return desk_audio.error("This task changed. Refresh My Desk.", 409)
        except (
            TypeError,
            ValueError,
            AttributeError,
            KeyError,
            OSError,
            RecursionError,
            httpx.HTTPError,
            ImportError,
            sqlite3.Error,
            OverflowError,
            TimeoutError,
        ):
            return desk_audio.error(
                "Voice turn unavailable. Type or choose a question instead.", 422
            )
        finally:
            v.busy = False
