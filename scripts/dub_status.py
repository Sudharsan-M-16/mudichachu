"""One operator-authorized read of an existing Content Studio job. Never retry.

No title lookup, create, upload, start, re-export or download. Do not infer a
refund or authorization to repeat a job from its status. Only use an id that
the owner or provider confirmed identifies the stalled dashboard project.
"""

import asyncio
import getpass
import json
import os

import httpx

from app import dubbing, provider, tasks
from app.domain import require

TERMINAL_WITH_OUTPUT = {"completed", "partial_failure"}
STATES = TERMINAL_WITH_OUTPUT | {
    "not_started",
    "queued",
    "in_progress",
    "failed",
    "deleted",
}


def authorized(path, job):
    provider.check_pilot(path, "MUDICHACHU_DUB_STATUS_GRANT", "existing-job-only")
    require(dubbing.JOB_ID.fullmatch(job))
    old = provider.strict(path.with_suffix(".dubbing.json").read_bytes())
    require(old["attempts"]["create"] == 1)
    reference = path.with_suffix(".dub-reference")
    if reference.exists():
        require(reference.read_text() == job)


def inspect_exports(job, data):
    rows = data["exports"]
    require(type(rows) is list and len(rows) <= 5)
    seen = set()
    ready = set()
    for row in rows:
        kind = row["export_type"]
        require(kind in {"video", "audio", "srt", "mp3", "vtt"} and kind not in seen)
        seen.add(kind)
        require(row["target_language"] == "ta-IN" and row.get("is_stale") is False)
        require(row["status"] in {"in_progress", "completed", "failed"})
        if row["status"] == "completed" and row.get("download_url"):
            dubbing.signed(row["download_url"], f"/exports/{job}/ta-IN/{kind}")
            ready.add(kind)
    return ready


async def check(path, job, title, key, transport=None):
    authorized(path, job)
    require(key and key.strip() and title and len(title) <= 150)
    side = path.with_suffix(".dub-status.json")
    receipt = {
        "job": tasks.identity(job),
        "attempts": {"live-status": 0, "export-status": 0},
    }
    # Exclusive create prevents repeats even after an ambiguous timeout or crash.
    with side.open("x") as fp:
        os.fchmod(fp.fileno(), 0o600)
        json.dump(receipt, fp)
        fp.flush()
        os.fsync(fp.fileno())

    async with (
        asyncio.timeout(12),
        httpx.AsyncClient(
            transport=transport, trust_env=False, follow_redirects=False, timeout=5
        ) as client,
    ):

        async def lookup(step):
            authorized(path, job)
            require(
                provider.strict(side.read_bytes()) == receipt
                and not receipt["attempts"][step]
            )
            receipt["attempts"][step] = 1
            provider._write_counter(side, receipt)
            client.cookies.clear()
            async with client.stream(
                "GET",
                f"{dubbing.ROOT}/jobs/{job}/{step}",
                params={"limit": 10} if step == "export-status" else {},
                headers={"api-subscription-key": key, "Accept-Encoding": "identity"},
            ) as response:
                require(
                    response.status_code == 200
                    and response.headers.get("content-encoding", "identity")
                    == "identity"
                )
                raw = bytearray()
                async for chunk in response.aiter_bytes(chunk_size=8192):
                    require(len(raw) + len(chunk) <= 65536)
                    raw.extend(chunk)
                payload = provider.strict(bytes(raw))
                require(
                    payload["status"] == "success" and type(payload["data"]) is dict
                )
                return payload["data"]

        data = await lookup("live-status")
        require(data["job_id"] == job and data.get("job_name") in (None, title))
        phase = data["status"]
        progress = data["progress"]
        require(phase in STATES and type(progress) is int and 0 <= progress <= 100)
        error = bool(data.get("error_message"))
        available = set()
        if phase in TERMINAL_WITH_OUTPUT and not error:
            available = inspect_exports(job, await lookup("export-status"))
        result = {
            "status": phase,
            "percent": progress,
            "error_reported": error,
            "tamil_video_listed": "video" in available,
            "tamil_subtitles_listed": "srt" in available,
            "billing": "unknown",
            "new_job_allowed": False,
        }
        provider._write_counter(side, receipt | {"summary": result})
        return result


def main():
    job = getpass.getpass("Confirmed job ID for the stalled project: ")
    try:
        require(
            input(
                "Type STATUS for one approved read, with an export check only on completion: "
            )
            == "STATUS"
        )
        print(
            json.dumps(
                asyncio.run(
                    check(
                        provider.LEDGER,
                        job,
                        input("Exact project title: ").strip(),
                        os.environ["SARVAM_API_KEY"],
                    )
                )
            )
        )
    except (
        httpx.HTTPError,
        KeyError,
        TypeError,
        ValueError,
        OSError,
        RecursionError,
        AttributeError,
        OverflowError,
    ):
        raise SystemExit(
            "Check unavailable. Preserve the original attempt and any status receipt. Do not retry."
        ) from None


if __name__ == "__main__":
    main()
