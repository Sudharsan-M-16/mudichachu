"""No remote access. A fake transport exercises the four-stage Content Studio contract."""

import json
from pathlib import Path

import httpx
import pytest
from test_accounts import login, seed, staff
from test_announcement import MOVE, SOURCE, TA
from test_continuity import approved
from test_tasks import post

from app import dubbing
from app.main import create


def box(tag, payload):
    return (8 + len(payload)).to_bytes(4, "big") + tag + payload


def track(kind):
    return box(b"trak", box(b"mdia", box(b"hdlr", bytes(8) + kind)))


MP4 = (box(b"ftyp", b"isom") + box(b"moov", track(b"soun") + track(b"vide"))
       + box(b"mdat", b"sample"))
SRT = "1\n00:00:00,000 --> 00:00:04,900\n" + TA + "\n"
ROOT = "https://api.sarvam.ai/dubbing/"
JOB = "dub_fictional"


def setup(tmp_path, monkeypatch, flaw=None):
    path, codes = seed(tmp_path)
    ledger = tmp_path / "counts.json"
    ledger.write_text(json.dumps({"stt": 0, "llm": 0, "tts": 0, "blocked": False}))
    for var, value in [
        ("MUDICHACHU_DUB_GRANT", "one-pickup-ta"),
        ("GRANT_CONFIRMED", "yes"),
        ("MUDICHACHU_MODE", "offline"),
        ("MUDICHACHU_PILOT", "1"),
    ]:
        monkeypatch.setenv(var, value)
    app = create(task_path=path, accounts=True)
    a, office = [login(app, codes[k]) for k in [0, 2]]
    s = approved(a)
    post(a, "submit_ticket", 2, index=0, digest=s["digest"])
    seen = staff(office, "seen", staff(office)[0])[0]
    ticket = staff(office, "respond", seen, text=SOURCE, decision="resolved")[0]
    post(a, "suggest", 5, index=0, text=SOURCE)
    post(a, "accept", 5)
    calls = []

    def respond(req):
        calls.append(req.url.path.split("/")[-1])
        assert req.url.host == "api.sarvam.ai"
        signed = "sig" in req.url.params
        assert ("api-subscription-key" in req.headers) != signed
        if req.url.path.endswith("/jobs"):
            body = json.loads(req.content)
            assert body["voice_cloning"] is False and body["editor_flow"] is False
            assert body["num_speakers"] == 1 and body["voice_id"] == "ishita"
            assert body["target_langs"] == ["ta-IN"] and body["src_lang"] == "en-IN"
            assert body["export_options"] == ["video", "srt"]
            assert MOVE.encode() not in req.content
            url = ROOT + "uploads/" + JOB + "?sig=fake"
            if flaw == "host":
                url = url.replace("api.sarvam.ai", "example.test")
            if flaw == "fail":
                return httpx.Response(402, text="internal provider detail")
            if flaw == "redirect":
                return httpx.Response(
                    307, headers={"Location": "https://example.test/no"}
                )
            data = {
                "job_id": JOB,
                "voice_cloning": flaw == "clone",
                "upload_url": url,
                "processing_started": False,
            }
        elif req.method == "PUT":
            assert req.content == MP4 and req.headers["x-ms-blob-type"] == "BlockBlob"
            return httpx.Response(201)
        elif calls[-1] == "start":
            if flaw == "revoked":
                post(a, "cancel", 6, index=0)
            data = {"job_id": JOB, "status": "processing"}
        elif calls[-1] == "live-status":
            state = {"partial": "partial_failure", "stalled": "in_progress"}.get(
                flaw, "completed"
            )
            data = {"job_id": JOB, "status": state}
        elif calls[-1] == "export-status":
            data = {
                "exports": [
                    {
                        "target_language": "ta-IN",
                        "export_type": ext,
                        "status": "completed",
                        "is_stale": flaw == "stale",
                        "download_url": ROOT
                        + "exports/"
                        + JOB
                        + "/ta-IN/"
                        + ext
                        + "?sig=fake",
                    }
                    for ext in ("video", "srt")
                ]
            }
            if flaw == "pending" or (
                flaw == "slow" and calls.count("export-status") == 1
            ):
                data = {"exports": []}
            if flaw == "other":
                data["exports"][0]["target_language"] = "hi-IN"
            if flaw == "path":
                data["exports"][0]["download_url"] = (
                    ROOT + "exports/dub_other/ta-IN/video?sig=fake"
                )
        elif calls[-1] == "video":
            if flaw == "header":
                return httpx.Response(200, content=MP4[:32])
            return httpx.Response(
                200, content=b"x" * 2_000_001 if flaw == "large" else MP4
            )
        elif calls[-1] == "srt":
            if flaw == "overlap":
                return httpx.Response(200, text=SRT + "\n2\n00:00:04,000 --> 00:00:04,999\n" + TA)
            if flaw == "wrong":
                return httpx.Response(200, text=SRT.replace(TA, MOVE))
            if flaw == "reversed":
                return httpx.Response(200, text=SRT.replace("3", "6"))
            if flaw == "late":
                return httpx.Response(200, text=SRT.replace("04,900", "54,900"))
            return httpx.Response(
                200, text=SRT if flaw != "invalid" else "<script>invalid</script>"
            )
        else:
            raise AssertionError("unexpected destination")
        return httpx.Response(200, json={"status": "success", "data": data})

    async def fast(_):
        pass

    transport = httpx.MockTransport(respond)
    with monkeypatch.context() as ctx:
        ctx.setattr(dubbing, "probe", lambda _: 5)
        dubbing.approve(ledger, "registrar", ticket["id"], ticket["version"], MOVE, MP4)
    pilot = dubbing.Pilot("test-only", ledger, transport)
    monkeypatch.setattr(dubbing, "pause", fast)
    app = create(task_path=path, accounts=True, dub_provider=pilot)
    form = {
        "target": ticket["id"],
        "version": str(ticket["version"]),
        "text": MOVE,
        "consent": "yes",
        "review": "yes",
    }
    return path, codes, ledger, app, form, calls


def submit(c, form, source=MP4):
    return c.post(
        "/api/office/dub", data=form, files={"file": ("clip.mp4", source, "video/mp4")}
    )


def test_staff_one_dub_with_fixed_preset_exact_file_current_authority_and_no_auto_share(
    tmp_path, monkeypatch
):
    path, codes, ledger, app, form, calls = setup(tmp_path, monkeypatch, "slow")
    a, c, other, same_unit = [login(app, codes[i]) for i in (0, 2, 3, 4)]
    before = post(a, "list")
    assert c.get("/api/state").json()["pickup_dub"] is True
    assert "pickup_dub" not in a.get("/api/state").json()
    assert submit(a, form).status_code == 403
    for cust in other, same_unit:
        assert submit(cust, form).status_code in (403, 409, 422)
    for delta in (
        {"consent": "no"},
        {"text": MOVE + "."},
        {"version": "99"},
        {"review": "no"},
    ):
        assert submit(c, form | delta).status_code in (409, 422)
    # The multipart parser rejects a sixth field before the handler.
    assert submit(c, form | {"voice_id": "clone"}).status_code == 400
    assert submit(c, form, MP4 + b"x").status_code == 422
    assert not calls
    result = submit(c, form)
    assert result.status_code == 200 and result.json()["caption"] == TA
    assert "sig=" not in result.text and "api.sarvam" not in result.text
    assert calls == [
        "jobs",
        JOB,
        "start",
        "live-status",
        "export-status",
        "export-status",
        "video",
        "srt",
    ]
    assert post(a, "list") == before
    assert submit(c, form).status_code != 200 and len(calls) == 8
    assert not dubbing.Pilot(
        "test-only", ledger, httpx.MockTransport(lambda _: None)
    ).enabled()
    assert "pickup_dub" not in c.get("/api/state").json()
    counts = json.loads(ledger.with_suffix(".dubbing.json").read_bytes())
    assert counts["attempts"] == {
        "create": 1,
        "upload": 1,
        "start": 1,
        "status": 1,
        "exports": 2,
        "video": 1,
        "srt": 1,
    }
    assert not any(v in str(counts) for v in [MOVE, TA, JOB, form["target"]])
    assert json.loads(ledger.read_bytes()) == {
        "stt": 0,
        "llm": 0,
        "tts": 0,
        "blocked": False,
    }
    with pytest.raises(ValueError):
        create(task_path=path, dub_provider=object())
    monkeypatch.setenv("MUDICHACHU_ORIGIN", "https://office.test")
    with pytest.raises(ValueError):
        create(task_path=path, accounts=True, dub_provider=object())


@pytest.mark.parametrize(
    "flaw,count",
    [
        ("clone", 1),
        ("host", 1),
        ("fail", 1),
        ("redirect", 1),
        ("revoked", 3),
        ("other", 5),
        ("path", 5),
        ("stale", 5),
        ("pending", 6),
        ("large", 6),
        ("invalid", 7),
        ("header", 6),
        ("overlap", 7),
        ("wrong", 7),
        ("reversed", 7),
        ("late", 7),
        ("partial", 4),
        ("stalled", 7),
    ],
)
def test_stops_on_first_problem_no_leaked_urls_no_automatic_retry(
    tmp_path, monkeypatch, flaw, count
):
    _, codes, ledger, app, form, calls = setup(tmp_path, monkeypatch, flaw)
    c = login(app, codes[2])
    result = submit(c, form)
    assert result.status_code in (409, 422, 503)
    if flaw == "fail":
        assert "create" in result.text and "402" in result.text
    assert all(
        s not in result.text
        for s in ["api.sarvam", MOVE, "internal provider", JOB, "sig="]
    )
    assert len(calls) == count
    assert submit(c, form).status_code != 200 and len(calls) == count
    assert (
        sum(
            json.loads(ledger.with_suffix(".dubbing.json").read_bytes())[
                "attempts"
            ].values()
        )
        == count
    )


def test_keep_only_job_reference_after_create_when_upload_is_unsafe(
    tmp_path, monkeypatch
):
    _, codes, ledger, app, form, calls = setup(tmp_path, monkeypatch, "host")
    c = login(app, codes[2])
    result = submit(c, form)
    assert result.status_code == 422 and calls == ["jobs"]
    private = ledger.with_suffix(".dubbing.json").read_text()
    reference = ledger.with_suffix(".dub-reference")
    assert reference.read_text() == JOB
    assert reference.stat().st_mode & 0o077 == 0
    assert JOB not in private
    assert JOB not in result.text
    assert "sig=" not in private and "http" not in private
    assert not c.get("/api/state").json().get("pickup_dub")


def test_freshness_is_required_for_all_exports():
    data = {
        "exports": [
            {
                "status": "completed",
                "export_type": kind,
                "target_language": "ta-IN",
                "download_url": ROOT
                + "exports/"
                + JOB
                + "/ta-IN/"
                + kind
                + "?sig=fake",
            }
            for kind in ("video", "srt")
        ]
    }
    with pytest.raises(ValueError):
        dubbing.exports(data, JOB)


def test_caption_requires_a_positive_change_and_cannot_add_conditions():
    cases = json.loads(
        (Path(__file__).parents[1] / "eval/office-precision.json")
        .read_bytes()
    )["development"]
    for words, expected in cases["captions"]:
        srt = ("1\n00:00:00,000 --> 00:00:04,000\n" + words).encode()
        if expected:
            assert dubbing.captions(srt, cases["move"], 5) == words
        else:
            with pytest.raises(ValueError):
                dubbing.captions(srt, cases["move"], 5)
