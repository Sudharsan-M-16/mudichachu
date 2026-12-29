"""Opt-in, single-clip Content Studio pilot. No default live mode or user URLs."""

import asyncio
import fcntl
import hashlib
import json
import math
import os
import re
import sqlite3
import subprocess
import time
from asyncio import sleep as pause
from base64 import b64encode
from pathlib import Path

import httpx
from fastapi import Request
from fastapi.responses import JSONResponse

from . import accounts, announcements, provider, tasks
from .domain import require
from .visitors import require_current

ROOT = "https://api.sarvam.ai/dubbing"
JOB_ID = re.compile(r"dub_[a-zA-Z0-9_-]{1,80}")
LIMITS = {
    "create": 1,
    "upload": 1,
    "start": 1,
    "status": 4,
    "exports": 2,
    "video": 1,
    "srt": 1,
}
MAX_SOURCE = 1_000_000
CONFIG = {
    "src_lang": "en-IN",
    "target_langs": ["ta-IN"],
    "num_speakers": 1,
    "voice_cloning": False,
    "voice_id": "ishita",
    "editor_flow": False,
    "export_options": ["video", "srt"],
    "disable_watermark": False,
}
REPLACEMENT_TEXT = "Certificate pickup has moved from Window 3 to Window 5."
REPLACEMENT_POLICY = "prior-reconciled-promo-only-no-recharge-334-paise"
REPLACEMENT_GRANT = "one-replacement-ta"


def _side(path, replacement):
    return path.with_suffix(
        ".dubbing-replacement.json" if replacement else ".dubbing.json"
    )


def _reference(path, replacement):
    return path.with_suffix(
        ".dub-replacement-reference" if replacement else ".dub-reference"
    )


def _require_api_route(path):
    # This announcement has one replacement across both channels. Presence
    # alone closes the API route, even for an incomplete file or dangling link.
    # Permission and I/O errors must also stop the operation.
    try:
        path.with_suffix(".dubbing-dashboard.json").lstat()
    except FileNotFoundError:
        return
    raise ValueError("The dashboard route is already recorded. API dubbing is off.")


def _prior_attempt(path):
    """Only the expired, create-only failure can precede this one replacement."""
    provider.check_base_ledger(path)
    original = _side(path, False)
    require(
        not os.path.lexists(_reference(path, False))
        and not original.is_symlink()
        and original.is_file()
        and original.stat().st_size <= 4096
    )
    raw = original.read_bytes()
    entry = provider.strict(raw)
    require(
        type(entry) is dict
        and set(entry) == {"attempts", "binding", "duration", "expires"}
    )
    counts = entry["attempts"]
    require(
        type(counts) is dict
        and counts.keys() == LIMITS.keys()
        and all(type(v) is int and v == int(k == "create") for k, v in counts.items())
        and type(entry["expires"]) is int
        and 0 < entry["expires"] <= time.time()
        and entry["duration"] == 5
        and type(entry["binding"]) is str
        and re.fullmatch("[0-9a-f]{64}", entry["binding"])
    )
    return hashlib.sha256(raw).hexdigest()


def _plan_digest(path, clip):
    require(isinstance(clip, str) and re.fullmatch("[0-9a-f]{64}", clip))
    policy = [
        _prior_attempt(path),
        clip,
        REPLACEMENT_TEXT,
        CONFIG,
        LIMITS,
        REPLACEMENT_POLICY,
    ]
    return hashlib.sha256(json.dumps(policy, sort_keys=True).encode()).hexdigest()


def replacement_plan(path, text, data):
    """Read-only preparation. A plan fingerprint is not permission to run it."""
    _require_api_route(path)
    require(text == REPLACEMENT_TEXT and not os.path.lexists(_side(path, True)))
    require(not os.path.lexists(_reference(path, True)))
    seconds = probe(data)
    require(seconds == 5)
    # Current single-target, editor-off Pay As You Go estimate, rounded up.
    return {
        "approval": _plan_digest(path, hashlib.sha256(data).hexdigest()),
        "seconds": seconds,
        "configuration": CONFIG.copy(),
        "pre_tax_paise": math.ceil(seconds * 4000 / 60),
        "attempt_limits": LIMITS.copy(),
        "cumulative_limits": LIMITS | {"create": 2},
        "account_verified": False,
        "dispatched": 0,
    }


def probe(data):
    """Only the operator's local, reviewed MP4 is probed. No HTTP uploads run ffprobe."""
    require(32 <= len(data) <= MAX_SOURCE and data[4:8] == b"ftyp")
    result = subprocess.run(
        [
            "ffprobe",
            "-v",
            "error",
            "-protocol_whitelist",
            "pipe",
            "-f",
            "mov",
            "-i",
            "pipe:0",
            "-show_entries",
            "stream=codec_type,duration:format=duration",
            "-of",
            "json",
        ],
        input=data,
        capture_output=True,
        timeout=6,
        check=True,
    )
    info = provider.strict(result.stdout)
    streams = info["streams"]
    require(sorted(s["codec_type"] for s in streams) == ["audio", "video"])
    lengths = [float(s["duration"]) for s in [info["format"], *streams]]
    require(all(math.isfinite(d) and 1 <= d <= 8 for d in lengths))
    return max(lengths)


def binding(handle, target, version, text, data):
    header = json.dumps([handle, target, version, text], ensure_ascii=False).encode()
    return hashlib.sha256(header + b"\0" + data).hexdigest()


def authorized(path, *, replacement=False):
    # Rechecked under the operator lock at each reservation, including after
    # creation and before uploading or starting a job.
    _require_api_route(path)
    label = REPLACEMENT_GRANT if replacement else "one-pickup-ta"
    provider.check_pilot(path, "MUDICHACHU_DUB_GRANT", label)
    if replacement:
        require(os.getenv("MUDICHACHU_DUB_POLICY") == REPLACEMENT_POLICY)
    else:
        require(
            not os.path.lexists(_side(path, True))
            and not os.path.lexists(_reference(path, True))
        )


def approve(path, handle, target, version, text, data, *, replacement=False):
    """Explicit local operator step after approval. Refuse existing or partial ledgers."""
    authorized(path, replacement=replacement)
    require(0 < len(text) <= 480 and not tasks.RESTRICTED_REPLY.search(text))
    require(not os.path.lexists(_reference(path, replacement)))
    extra = {}
    if replacement:
        plan = replacement_plan(path, text, data)
        require(os.getenv("MUDICHACHU_DUB_APPROVAL") == plan["approval"])
        extra = {"clip": hashlib.sha256(data).hexdigest(), "approval": plan["approval"]}
        seconds = plan["seconds"]
    else:
        seconds = probe(data)
    entry = {
        "binding": binding(handle, target, version, text, data),
        "duration": seconds,
        "expires": int(time.time()) + 900,
        "attempts": dict.fromkeys(LIMITS, 0),
        **extra,
    }
    with open(
        _side(path, replacement),
        "x",
        opener=lambda name, flags: os.open(name, flags, 0o600),
    ) as f:
        json.dump(entry, f)
        f.flush()
        os.fsync(f.fileno())


def signed(url, path, *, credential=None):
    # Accept only the documented host, exact job, target and export. No
    # redirects, userinfo, fragments, arbitrary storage hosts or signed URL logs.
    fields = provider.signed_fields(url, ROOT + path, credential=credential)
    require("sig" in fields)
    parsed = httpx.URL(url)
    require(len(parsed.params.get_list("sig")) == 1 and parsed.params["sig"])
    return parsed


class UpstreamFailure(Exception):
    """Keep only the local operation and HTTP status, never a provider body."""

    def __init__(self, step, status):
        self.step, self.status = step, status


def boxes(data):
    # Bounded ISO BMFF subset. Never run an external decoder on a remote file.
    offset = 0
    for _ in range(256):
        if offset == len(data):
            return
        require(len(data) - offset >= 8)
        size = int.from_bytes(data[offset : offset + 4], "big")
        require(8 <= size <= len(data) - offset)
        yield (
            data[offset + 4 : offset + 8],
            memoryview(data)[offset + 8 : offset + size],
        )
        offset += size
    raise ValueError("Too many boxes")


def check_export(video):
    require(32 <= len(video) <= 2_000_000 and video[4:8] == b"ftyp")
    top = list(boxes(video))
    require(any(tag == b"mdat" and payload for tag, payload in top))
    (movie,) = [payload for tag, payload in top if tag == b"moov"]
    handlers = []
    for tag, track in boxes(movie):
        if tag != b"trak":
            continue
        (media,) = [payload for key, payload in boxes(track) if key == b"mdia"]
        (handler,) = [payload for key, payload in boxes(media) if key == b"hdlr"]
        handlers.append(bytes(handler[8:12]))
    require(sorted(handlers) == [b"soun", b"vide"])


def captions(data, original, duration):
    previous = 0.0
    srt = data.decode("utf-8-sig").strip().replace("\r\n", "\n")
    lines = []
    for i, cue in enumerate(re.split(r"\n{2,}", srt), start=1):
        index, times, text = cue.split("\n", 2)
        require(index == str(i) and i <= 25)
        require(re.fullmatch(r"00:00:[0-5]\d,\d{3} --> 00:00:[0-5]\d,\d{3}", times))
        require(
            times[:12] < times[-12:] and text.strip() and not re.search("[<>]", text)
        )
        start, end = (float(t[6:].replace(",", ".")) for t in times.split(" --> "))
        require(previous <= start < end <= duration + 0.5)
        previous = end
        lines.append(text.strip())
    result = "\n".join(lines)
    require(0 < len(result) <= 640 and not tasks.RESTRICTED_REPLY.search(result))
    require(announcements.valid_caption(original, result))
    return result


def exports(data, job, *, credential=None):
    values = data["exports"]
    require(isinstance(values, list) and len(values) <= 2)
    urls = {}
    for row in values:
        ext = row["export_type"]
        require(ext in CONFIG["export_options"] and ext not in urls)
        require(row["target_language"] == "ta-IN" and row.get("is_stale") is False)
        require(
            row["status"]
            in ("queued", "pending", "in_progress", "processing", "completed")
        )
        urls[ext] = (
            signed(row["download_url"], f"/exports/{job}/ta-IN/{ext}", credential=credential)
            if row["status"] == "completed"
            else None
        )
    return urls if len(urls) == 2 and all(urls.values()) else None


class Pilot:
    def __init__(self, key, path=provider.LEDGER, transport=None, *, replacement=False):
        require(key and key.strip())
        self._key, self.path, self._transport = key, Path(path), transport
        self.replacement = replacement
        self.side = _side(self.path, replacement)
        self.reference = _reference(self.path, replacement)

    def grant(self):
        authorized(self.path, replacement=self.replacement)
        require(not self.side.is_symlink())
        entry = provider.strict(self.side.read_bytes())
        if self.replacement:
            require(
                entry["duration"] == 5
                and entry["approval"] == os.getenv("MUDICHACHU_DUB_APPROVAL")
                and entry["approval"] == _plan_digest(self.path, entry["clip"])
            )
        counts = entry["attempts"]
        require(entry["expires"] > time.time() and 1 <= entry["duration"] <= 8)
        require(counts.keys() == LIMITS.keys())
        require(
            all(
                type(counts[k]) is int and 0 <= counts[k] <= v
                for k, v in LIMITS.items()
            )
        )
        return entry

    def enabled(self):
        try:
            return not os.path.lexists(self.reference) and not any(
                self.grant()["attempts"].values()
            )
        except (
            ValueError,
            KeyError,
            TypeError,
            AttributeError,
            OSError,
            RecursionError,
        ):
            return False

    def reserve(self, step, digest):
        with self.path.with_suffix(".lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            entry = self.grant()
            counts = entry["attempts"]
            require(entry["binding"] == digest and counts[step] < LIMITS[step])
            if step == "create":
                require(
                    not any(counts.values()) and not os.path.lexists(self.reference)
                )
            counts[step] += 1
            provider._write_counter(self.side, entry)

    def remember_job(self, digest, job):
        # A create can succeed upstream even when later local checks fail.
        # Keep the support reference separate from accounting and user data.
        require(JOB_ID.fullmatch(job))
        with self.path.with_suffix(".lock").open("a") as lock:
            fcntl.flock(lock, fcntl.LOCK_EX)
            entry = provider.strict(self.side.read_bytes())
            require(entry["binding"] == digest and entry["attempts"]["create"] == 1)
            with open(
                self.reference,
                "x",
                opener=lambda path, flags: os.open(path, flags, 0o600),
            ) as fp:
                fp.write(job)
                fp.flush()
                os.fsync(fp.fileno())

    async def render(self, digest, source, current, text):
        if self.replacement:
            require(
                text == REPLACEMENT_TEXT
                and self.grant()["clip"] == hashlib.sha256(source).hexdigest()
            )
        async with httpx.AsyncClient(
            transport=self._transport,
            timeout=12,
            follow_redirects=False,
            trust_env=False,
        ) as client:

            async def exchange(step, method, location, limit=32_000, **kwargs):
                headers = {"Accept-Encoding": "identity"}
                if step in ("create", "start", "status", "exports"):
                    headers["api-subscription-key"] = self._key
                    location = ROOT + location
                elif step == "upload":
                    headers.update(
                        {"x-ms-blob-type": "BlockBlob", "Content-Type": "video/mp4"}
                    )
                client.cookies.clear()
                current()
                self.reserve(step, digest)
                async with client.stream(
                    method, location, headers=headers, **kwargs
                ) as response:
                    if not response.is_success:
                        raise UpstreamFailure(step, response.status_code)
                    require(
                        response.headers.get("content-encoding", "identity")
                        == "identity"
                    )
                    raw = bytearray()
                    async for part in response.aiter_bytes(chunk_size=8192):
                        require(len(part) + len(raw) <= limit)
                        raw.extend(part)
                if step in ("upload", "video", "srt"):
                    return bytes(raw)
                payload = provider.strict(bytes(raw))
                require(payload["status"] == "success")
                return payload["data"]

            meta = await exchange("create", "POST", "/jobs", json=CONFIG)
            job = meta["job_id"]
            self.remember_job(digest, job)
            require(
                meta["voice_cloning"] is False and meta["processing_started"] is False
            )
            # Some responses echo more settings. Do not upload on a conflicting
            # target, preset, export, watermark or billing mode.
            require(
                all(
                    type(meta[key]) is type(value) and meta[key] == value
                    for key, value in CONFIG.items()
                    if key in meta
                )
            )
            url = signed(meta["upload_url"], "/uploads/" + job, credential=self._key)
            await exchange("upload", "PUT", url, content=source)
            first = await exchange("start", "POST", f"/jobs/{job}/start")
            require(
                first["job_id"] == job
                and first["status"]
                in ("queued", "processing", "in_progress", "completed")
            )
            for _ in range(LIMITS["status"]):
                await pause(15)
                progress = await exchange("status", "GET", f"/jobs/{job}/live-status")
                require(progress["job_id"] == job and not progress.get("error_message"))
                if progress["status"] == "completed":
                    break
                require(progress["status"] in ("queued", "in_progress"))
            else:
                raise ValueError("Processing incomplete")
            for attempt in range(LIMITS["exports"]):
                if attempt:
                    await pause(10)
                data = await exchange("exports", "GET", f"/jobs/{job}/export-status")
                urls = exports(data, job, credential=self._key)
                if urls:
                    video = await exchange("video", "GET", urls["video"], 2_000_000)
                    check_export(video)
                    words = captions(
                        await exchange("srt", "GET", urls["srt"], 8_192),
                        text,
                        self.grant()["duration"],
                    )
                    current()
                    return {"video": b64encode(video).decode("ascii"), "caption": words}
            raise ValueError("Export unavailable")


def register(app, pilot, path):
    @app.post("/api/office/dub")
    async def dub(request: Request):
        v = request.state.visitor
        user = v.account
        if not user or user.role != "staff" or not pilot or not pilot.enabled():
            return JSONResponse(
                {"error": "Dubbing is off. Use the English transcript."}, 403
            )
        if v.busy:
            return JSONResponse(
                {"error": "Please wait for the current operation."}, 429
            )
        v.busy = True
        try:
            async with request.form(
                max_files=1, max_fields=5, max_part_size=2048
            ) as form:
                require(
                    len(form.multi_items()) == 6
                    and set(form)
                    == {"file", "target", "version", "consent", "review", "text"}
                )
                require(form["review"] == form["consent"] == "yes")
                target, version, text = (
                    form["target"],
                    int(form["version"]),
                    form["text"],
                )
                require(form["file"].content_type == "video/mp4")
                source = await form["file"].read(MAX_SOURCE + 1)
                require(32 <= len(source) <= MAX_SOURCE and source[4:8] == b"ftyp")
            digest = binding(user.handle, target, version, text, source)
            require(pilot.grant()["binding"] == digest)

            def current():
                require_current()
                with accounts.database(path) as db:
                    row = next(accounts.queue(db, user.unit, target), None)
                    if not row:
                        raise tasks.Conflict()
                    owner, _, index, ticket = row
                    stage = db.execute(
                        "SELECT json_extract(items, ?) FROM desks WHERE owner=?",
                        (f"$[{index}].stage", owner),
                    ).fetchone()[0]
                    if (
                        stage in tasks.CLOSED
                        or ticket["version"] != version
                        or ticket["status"] != "resolved"
                        or ticket["awaiting_review"]
                        or not any(
                            e["status"] == "resolved"
                            and re.search(r"\bcertificate\b", e["text"], re.IGNORECASE)
                            for e in ticket["events"]
                        )
                    ):
                        raise tasks.Conflict()
                    if pilot.replacement:
                        # Match the staff-visible resolution. A private student
                        # note must never authorize an upload or enter the job.
                        event = ticket["events"][-1]
                        lines = [
                            m
                            for line in event["text"].splitlines()
                            if (m := announcements.SLOT.fullmatch(line))
                        ]
                        if (
                            event["status"] != "resolved"
                            or len(lines) != 1
                            or announcements.pickup_details(lines[0])["window"] != 3
                        ):
                            raise tasks.Conflict()

            current()
            async with asyncio.timeout(100):
                return await pilot.render(digest, source, current, text)
        except UpstreamFailure as failure:
            return JSONResponse(
                {
                    "error": "Dubbing stopped. Keep the English original.",
                    "step": failure.step,
                    "upstream_status": failure.status,
                },
                422,
            )
        except tasks.Conflict:
            return JSONResponse(
                {"error": "The request changed. Refresh the office inbox."}, 409
            )
        except (
            ValueError,
            TypeError,
            KeyError,
            AttributeError,
            RecursionError,
            httpx.HTTPError,
            TimeoutError,
            OSError,
            sqlite3.Error,
            OverflowError,
        ):
            return JSONResponse(
                {
                    "error": "Dub unavailable. Check the English transcript and continue manually."
                },
                422,
            )
        finally:
            v.busy = False
