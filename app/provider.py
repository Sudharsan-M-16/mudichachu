import asyncio
import base64
import fcntl
import io
import json
import os
import wave
from pathlib import Path

import httpx

from .domain import Violation, require
from .insights import observe_chat, observe_http
from .prompts import PROMPTS, SYSTEM
from .structured import INSTRUCTIONS, assemble, output_schema

LEDGER = Path(".local/calls.json")
EVAL_CAPS = {"stt": 4, "llm": 38, "tts": 2}
FINAL_CAPS = {"stt": 2, "llm": 12, "tts": 2}
CONTINUATION_CAPS = {"stt": 2, "llm": 11, "tts": 2}
PILOT_CAPS = {"stt": 2, "llm": 6, "tts": 2}
CAPS = {"stt": 80, "llm": 250, "tts": 40}


class IncompleteExtraction(ValueError):
    pass


class Unavailable(Exception):
    pass


def strict(raw):
    def unique(pairs):
        result = dict(pairs)
        require(len(pairs) == len(result))
        return result

    obj = json.loads(raw, object_pairs_hook=unique)
    require(type(obj) == dict)
    json.dumps(obj, ensure_ascii=False, allow_nan=False).encode()
    return obj


def wav(raw, upload=True):
    require(
        len(raw) <= (1048576 if upload else 6000000)
        and int.from_bytes(raw[4:8], "little") == len(raw) - 8
    )
    try:
        with wave.open(io.BytesIO(raw)) as f:
            require(
                f.getnchannels() == 1
                and f.getsampwidth() == 2
                and f.getcomptype() == "NONE"
            )
            require(
                f.getframerate() == 16000
                if upload
                else 8000 <= f.getframerate() <= 48000
            )
            count = f.getnframes()
            require(0 < count <= f.getframerate() * (20 if upload else 100))
            require(len(f.readframes(count)) == count * 2)
            if upload:
                require(
                    raw[36:40] == b"data"
                    and len(raw) == 44 + count * 2
                    and int.from_bytes(raw[40:44], "little") == count * 2
                )
    except (wave.Error, EOFError):
        raise ValueError() from None


FRESH_STEPS = {
    (6, 70, 2): ("stt", "stt"),
    (7, 70, 2): ("llm", "extract"),
    (7, 71, 2): ("llm", "draft"),
    (7, 72, 2): ("stt", "stt"),
    (8, 72, 2): ("llm", "explain"),
    (8, 73, 2): ("tts", "tts"),
}

MARCH_STEPS = {
    (5, 69, 2): ("stt", "stt"),
    (6, 69, 2): ("llm", "extract"),
    (6, 70, 2): ("llm", "draft"),
    (6, 71, 2): ("stt", "stt"),
    (7, 71, 2): ("llm", "explain"),
    (7, 72, 2): ("tts", "tts"),
}

DEVICE_STEPS = {
    (4, 61, 2): ("stt", "stt"),
    (5, 61, 2): ("llm", "extract"),
    (5, 62, 2): ("llm", "draft"),
    (5, 63, 2): ("stt", "stt"),
    (6, 63, 2): ("llm", "correct"),
    (6, 64, 2): ("llm", "explain"),
    (6, 65, 2): ("tts", "tts"),
}


def reserve(path, kind, operation=None):
    try:
        with path.with_suffix(".lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            c = strict(path.read_bytes())
            require(set(c) == set(CAPS) | {"blocked"} and c["blocked"] is False)
            require(all(type(c[k]) == int and 0 <= c[k] <= v for k, v in CAPS.items()))
            if kind:
                require(c[kind] < CAPS[kind])
                # Absolute ceilings survive restarts. Never add a grant to current counts.
                pilot = os.getenv("MUDICHACHU_PILOT") == "1"
                grant = os.getenv("MUDICHACHU_CONTINUATION")
                if grant == "development":
                    # Absolute per-service attempt ceilings, never a restartable delta.
                    require(pilot)
                    limits = os.getenv("MUDICHACHU_DEV_CEILING", "").split(":")
                    require(
                        len(limits) == 3
                        and all(v.isascii() and v.isdecimal() for v in limits)
                    )
                    bounds = dict(zip(("stt", "llm", "tts"), map(int, limits)))
                    require(all(c[k] <= bounds[k] <= CAPS[k] for k in CAPS))
                    require(c[kind] < bounds[kind])
                    require(
                        operation
                        in (
                            {"extract", "draft", "explain", "plan", "suggest"}
                            if kind == "llm"
                            else {kind}
                        )
                    )
                elif grant == "8:73:3":
                    require(
                        pilot
                        and FRESH_STEPS.get((c["stt"], c["llm"], c["tts"]))
                        == (kind, operation)
                    )
                elif grant == "7:72:3":
                    require(
                        pilot
                        and MARCH_STEPS.get((c["stt"], c["llm"], c["tts"]))
                        == (kind, operation)
                    )
                elif grant == "5:69:2":
                    require(
                        pilot
                        and (kind, operation) == ("llm", "draft")
                        and c["stt"] == 5
                        and c["tts"] == 2
                        and 63 <= c["llm"] < 69
                    )
                elif grant == "6:65:3":
                    position = (c["stt"], c["llm"], c["tts"])
                    require(pilot and DEVICE_STEPS.get(position) == (kind, operation))
                elif grant == "4:61:2":
                    require(
                        pilot
                        and kind == "llm"
                        and c["stt"] == 4
                        and c["tts"] == 2
                        and 41 <= c["llm"] < 61
                    )
                elif grant == "4:41:2":
                    require(
                        pilot
                        and kind == "llm"
                        and c["stt"] == 4
                        and c["tts"] == 2
                        and 36 <= c["llm"] < 41
                    )
                elif grant == "4:38:2":
                    require(
                        pilot and c["stt"] >= 2 and c["llm"] >= 12 and c["tts"] >= 2
                    )
                    require(c[kind] < EVAL_CAPS[kind])
                elif grant == "2:12:2":
                    require(pilot and c["stt"] >= 1 and c["llm"] >= 9 and c["tts"] >= 1)
                    require(c[kind] < FINAL_CAPS[kind])
                elif grant is not None:
                    require(pilot and grant == "2:11:2")
                    require(c["stt"] >= 1 and c["llm"] >= 6)
                    require(c[kind] < CONTINUATION_CAPS[kind])
                elif pilot:
                    require(c[kind] < PILOT_CAPS[kind])
                c[kind] += 1
            else:
                c["blocked"] = True
            tmp = path.with_suffix(".tmp")
            tmp.write_text(json.dumps(c))
            tmp.replace(path)
    except (ValueError, OSError, RecursionError):
        raise Unavailable(
            "Calls paused. Check grant, attempt limits and ledger."
        ) from None


class Sarvam:
    structured_tasks = frozenset({"draft"})
    live = True

    def __init__(self, key, path=LEDGER, transport=None, *, budget=None):
        self.budget = budget
        if not key or not key.strip():
            raise Unavailable("Live access unavailable.")
        self.key, self.path = key, path
        self.client = httpx.AsyncClient(
            base_url="https://api.sarvam.ai",
            transport=transport
            if transport is not None
            else httpx.AsyncHTTPTransport(retries=0, trust_env=False),
            follow_redirects=False,
            trust_env=False,
            headers={"api-subscription-key": key, "accept-encoding": "identity"},
        )

    async def send(self, kind, path, *, operation=None, **kwargs):
        if self.budget is not None:
            await asyncio.to_thread(self.budget.reserve, kind)
        reserve(self.path, kind, operation or kind)
        seconds = 60 if kind == "llm" else 45
        try:
            async with (
                asyncio.timeout(seconds + 5),
                self.client.stream(
                    "POST", path, timeout=httpx.Timeout(seconds, connect=5), **kwargs
                ) as r,
            ):
                observe_http(r.status_code)
                if r.status_code in (401, 402, 403):
                    reserve(self.path, None)
                if r.status_code != 200:
                    raise Unavailable(
                        {
                            402: "Billing stopped. Check the grant.",
                            429: "Rate limited. Pause before retrying.",
                            401: "Check account access.",
                            403: "Check account access.",
                        }.get(r.status_code, "Provider unavailable.")
                    )
                require(r.headers.get("content-encoding", "identity") == "identity")
                raw = bytearray()
                async for chunk in r.aiter_bytes():
                    raw.extend(chunk)
                    require(len(raw) <= (8200000 if kind == "tts" else 250000))
                try:
                    return strict(raw)
                except (ValueError, RecursionError):
                    raise Violation("malformed", "response") from None
        except (TimeoutError, httpx.HTTPError):
            raise Unavailable(
                "Connection failed or timed out. No retry made."
            ) from None

    async def chat(self, task, data):
        structured = task in self.structured_tasks and (
            task != "draft"
            or (
                data.get("workflow") in ("certificate", "reimbursement", "general")
                and bool(data.get("slots"))
            )
        )
        instructions = INSTRUCTIONS[task] if structured else PROMPTS[task]
        payload = data
        if structured and task == "draft":
            payload = {**data, "slots": [slot["role"] for slot in data["slots"]]}
        messages = [
            {"role": "system", "content": SYSTEM + "\n" + instructions},
            {"role": "user", "content": json.dumps(payload, ensure_ascii=False)},
        ]
        require(len(json.dumps(messages, ensure_ascii=False).encode()) <= 8000)
        output = {}
        if structured:
            output["response_format"] = output_schema(task)
        elif task in ("plan", "suggest"):
            fields = {"quotes": {"type": "array", "items": {"type": "string"}}}
            if task == "suggest":
                fields.update(
                    kind={
                        "type": "string",
                        "enum": [
                            "accepted",
                            "rejected",
                            "delayed",
                            "requires_action",
                            "unclear",
                        ],
                    },
                    tamil={"type": "string"},
                )
            output["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": task,
                    "strict": True,
                    "schema": {
                        "type": "object",
                        "properties": fields,
                        "required": list(fields),
                        "additionalProperties": False,
                    },
                },
            }
        elif task == "explain":
            output["response_format"] = {
                "type": "json_schema",
                "json_schema": {
                    "name": "tamil_caption",
                    "strict": True,
                    "schema": {
                        "type": "object",
                        "properties": {"text": {"type": "string"}},
                        "required": ["text"],
                        "additionalProperties": False,
                    },
                },
            }
        response = await self.send(
            "llm",
            "/v2/chat/completions",
            operation=task,
            json={
                "model": "sarvam-105b",
                "messages": messages,
                "temperature": 0.1,
                "reasoning_effort": None
                if structured or task in ("draft", "explain", "plan", "suggest")
                else "low",
                # Reasoning counts toward this limit. Live extraction and drafting exhausted 2048.
                "max_tokens": 2048 if task == "correct" else 4096,
                "stream": False,
                **output,
            },
        )
        observe_chat(response)
        choices = response.get("choices")
        require(type(choices) == list and len(choices) == 1, "malformed", "choices")
        choice = choices[0]
        require(type(choice) == dict, "malformed", "choices")
        if task == "extract" and choice.get("finish_reason") == "length":
            raise IncompleteExtraction
        require(choice.get("finish_reason") == "stop", "finish", "finish_reason")
        msg = choice.get("message")
        require(
            type(msg) == dict
            and isinstance(msg.get("content"), str)
            and msg["content"].strip()
            and not msg.get("tool_calls")
            and not msg.get("function_call"),
            "malformed",
            "content",
        )
        try:
            parsed = strict(msg["content"])
        except (ValueError, RecursionError):
            raise Violation("malformed", "content") from None

        if structured and task == "draft":
            return assemble(parsed, data["slots"])
        return parsed

    async def hear(self, raw, language):
        wav(raw)
        require(language in ("ta-IN", "en-IN"))
        result = await self.send(
            "stt",
            "/speech-to-text",
            files={"file": ("capture.wav", raw, "audio/wav")},
            data={"model": "saaras:v4", "mode": "codemix", "language_code": language},
        )
        text = result["transcript"]
        require(type(text) == str and text.strip() and len(text) <= 2000)
        return text

    async def speak(self, text):
        require(0 < len(text) <= 400)
        result = await self.send(
            "tts",
            "/text-to-speech",
            json={
                "model": "bulbul:v3",
                "speaker": "ishita",
                "language_code": "ta-IN",
                "text": text,
                "output_audio_codec": "wav",
            },
        )
        clips = result["audios"]
        require(type(clips) == list and len(clips) == 1 and type(clips[0]) == str)
        wav(base64.b64decode(clips[0], validate=True), False)
        return clips[0]


def configured():
    if os.getenv("MUDICHACHU_MODE") == "live":
        if os.getenv("MUDICHACHU_CONTINUATION") in {
            "6:65:3",
            "5:69:2",
            "7:72:3",
            "8:73:3",
        }:
            raise Unavailable("This authorization has closed.")
        if os.getenv("GRANT_CONFIRMED") != "yes":
            raise Unavailable("Confirm grant first.")
        if os.getenv("MUDICHACHU_PILOT") != "1":
            raise Unavailable("Explicit bounded pilot required.")
        return Sarvam(os.getenv("SARVAM_API_KEY"))
    from .fixtures import Offline

    return Offline()


if __name__ == "__main__":
    LEDGER.parent.mkdir(exist_ok=True)
    with LEDGER.open("x") as f:
        json.dump({"stt": 0, "llm": 0, "tts": 0, "blocked": False}, f)
