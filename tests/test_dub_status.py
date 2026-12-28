"""Fictional provider responses. Status lookup cannot start, export or download anything."""

import asyncio
import json

import httpx
import pytest

from scripts import dub_status as status

JOB = "dub_example"
TITLE = "Demo project"


@pytest.fixture()
def session(tmp_path, monkeypatch):
    path = tmp_path / "counts.json"
    path.write_text(json.dumps({"stt": 1, "llm": 1, "tts": 1, "blocked": False}))
    path.with_suffix(".dubbing.json").write_text(
        json.dumps({"attempts": {"create": 1, "upload": 0, "start": 0}})
    )
    for k, v in {
        "MUDICHACHU_PILOT": "1",
        "MUDICHACHU_MODE": "offline",
        "GRANT_CONFIRMED": "yes",
        "MUDICHACHU_DUB_STATUS_GRANT": "existing-job-only",
    }.items():
        monkeypatch.setenv(k, v)
    return path


def run(path, calls, state="in_progress", problem=None, job=JOB):
    def wire(req):
        assert (
            req.method == "GET"
            and req.url.host == "api.sarvam.ai"
            and req.headers["api-subscription-key"] == "dummy"
        )
        assert "cookie" not in req.headers
        step = req.url.path.split("/")[-1]
        calls.append(step)
        counted = json.loads(path.with_suffix(".dub-status.json").read_text())
        assert counted["attempts"][step] == 1 and JOB not in str(counted)
        if problem == "redirect":
            return httpx.Response(
                307, headers={"location": "https://example.org/redir"}
            )
        if problem == "oversize":
            return httpx.Response(200, content=b" " * 65537)
        if step == "live-status":
            record = {
                "job_id": "dub_wrong" if problem == "wrong_job" else JOB,
                "status": state,
                "progress": 55,
                "job_name": "other" if problem == "title" else TITLE,
                "error_message": "private message" if state == "failed" else None,
            }
        else:
            assert step == "export-status" and req.url.params["limit"] == "10"
            row = {
                "export_type": "video",
                "status": "completed",
                "target_language": "ta-IN",
                "is_stale": False,
                "download_url": "https://api.sarvam.ai/dubbing/exports/"
                + JOB
                + "/ta-IN/video?sig=private",
            }
            if problem == "stale":
                row["is_stale"] = True
            if problem == "foreign":
                row["target_language"] = "hi-IN"
            if problem == "missing":
                del row["is_stale"]
            if problem == "path":
                row["download_url"] = "https://example.org/private"
            record = {
                "exports": (
                    []
                    if problem == "pending"
                    else [row, row]
                    if problem == "duplicate"
                    else [row]
                )
            }
        return httpx.Response(
            200,
            json={"status": "success", "data": record},
            headers={"Set-Cookie": "secret=private"},
        )

    return asyncio.run(
        status.check(path, job, TITLE, "dummy", httpx.MockTransport(wire))
    )


@pytest.mark.parametrize(
    "phase",
    [
        "not_started",
        "queued",
        "in_progress",
        "failed",
        "deleted",
        "partial_failure",
        "completed",
    ],
)
def test_status_only_once_never_mutates_earlier_ledger(session, phase):
    old = session.with_suffix(".dubbing.json")
    original = old.read_bytes()
    calls = []
    result = run(session, calls, phase)
    assert result["status"] == phase and "private" not in str(result)
    assert result["new_job_allowed"] is False and result["billing"] == "unknown"
    assert result["tamil_video_listed"] == (phase in ("partial_failure", "completed"))
    assert result["tamil_subtitles_listed"] is False
    assert calls == (
        ["live-status", "export-status"]
        if phase in ("partial_failure", "completed")
        else ["live-status"]
    )
    assert old.read_bytes() == original
    with pytest.raises(FileExistsError):
        run(session, calls)
    assert calls.count("live-status") == 1


@pytest.mark.parametrize(
    "problem",
    [
        "redirect",
        "oversize",
        "wrong_job",
        "stale",
        "missing",
        "foreign",
        "path",
        "title",
        "duplicate",
    ],
)
def test_invalid_response_stops(session, problem):
    calls = []
    with pytest.raises(ValueError):
        run(session, calls, "completed", problem)
    assert calls.count("live-status") == 1 and len(calls) <= 2


def test_completion_alone_is_insufficient(session):
    assert not run(session, [], "completed", "pending")["tamil_video_listed"]


def test_unknown_job_and_missing_authorization(session, monkeypatch):
    calls = []
    for job in ("", "../job", "dub_../bad", "dashboard-name", "dub_fake?key=x"):
        with pytest.raises(ValueError):
            run(session, calls, job=job)
    monkeypatch.delenv("MUDICHACHU_DUB_STATUS_GRANT")
    with pytest.raises(ValueError):
        run(session, calls)
    assert not calls and not session.with_suffix(".dub-status.json").exists()


def test_job_must_match_private_creation_reference(session):
    session.with_suffix(".dub-reference").write_text("dub_different")
    calls = []
    with pytest.raises(ValueError):
        run(session, calls)
    assert not calls
