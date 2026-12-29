"""No remote access. A fake transport exercises the four-stage Content Studio contract."""

import json
import time
from concurrent.futures import ThreadPoolExecutor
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


MP4 = (
    box(b"ftyp", b"isom")
    + box(b"moov", track(b"soun") + track(b"vide"))
    + box(b"mdat", b"sample")
)
SRT = "1\n00:00:00,000 --> 00:00:04,900\n" + TA + "\n"
ROOT = "https://api.sarvam.ai/dubbing/"
JOB = "dub_fictional"


def setup(tmp_path, monkeypatch, flaw=None, *, replacement=False, reply=SOURCE):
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
    ticket = staff(office, "respond", seen, text=reply, decision="resolved")[0]
    post(a, "suggest", 5, index=0, text=reply)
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
            if flaw == "other-target":
                data["target_langs"] = ["ta-IN", "hi-IN"]
            if flaw == "editor":
                data["editor_flow"] = True
            if flaw == "partial-signature":
                data["upload_url"] = url + "%ZZ"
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
                return httpx.Response(
                    200, text=SRT + "\n2\n00:00:04,000 --> 00:00:04,999\n" + TA
                )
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
        if replacement:
            prior(ledger)
            authorize(ctx=monkeypatch, ledger=ledger)
            dubbing.approve(
                ledger,
                "registrar",
                ticket["id"],
                ticket["version"],
                MOVE,
                MP4,
                replacement=True,
            )
        else:
            dubbing.approve(
                ledger, "registrar", ticket["id"], ticket["version"], MOVE, MP4
            )
    pilot = dubbing.Pilot("test-only", ledger, transport, replacement=replacement)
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
        ("editor", 1),
        ("other-target", 1),
        ("partial-signature", 1),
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
        (Path(__file__).parents[1] / "eval/office-precision.json").read_bytes()
    )["development"]
    for words, expected in cases["captions"]:
        srt = ("1\n00:00:00,000 --> 00:00:04,000\n" + words).encode()
        if expected:
            assert dubbing.captions(srt, cases["move"], 5) == words
        else:
            with pytest.raises(ValueError):
                dubbing.captions(srt, cases["move"], 5)


def prior(ledger):
    """Synthetic expired grant, with the first create already charged to the cap."""
    old = ledger.with_suffix(".dubbing.json")
    old.write_text(
        json.dumps(
            {
                "binding": "a" * 64,
                "expires": int(time.time()) - 100,
                "duration": 5.0,
                "attempts": {key: int(key == "create") for key in dubbing.LIMITS},
            }
        )
    )
    old.chmod(0o600)
    return old


def authorize(ctx, ledger):
    plan = dubbing.replacement_plan(ledger, MOVE, MP4)
    for key, value in {
        "GRANT_CONFIRMED": "yes",
        "MUDICHACHU_PILOT": "1",
        "MUDICHACHU_MODE": "offline",
        "MUDICHACHU_DUB_GRANT": "one-replacement-ta",
        "MUDICHACHU_DUB_POLICY": "prior-reconciled-promo-only-no-recharge-334-paise",
        "MUDICHACHU_DUB_APPROVAL": plan["approval"],
    }.items():
        ctx.setenv(key, value)
    return plan


def test_dub_preparation_reads_only_and_rejects_an_old_or_mismatched_grant(
    tmp_path,
    monkeypatch,
    capsys,
):
    from app import provider
    from scripts import dubbing_pilot

    ledger = tmp_path / "calls.json"
    ledger.write_text(json.dumps({"stt": 1, "llm": 2, "tts": 1, "blocked": False}))
    clip = tmp_path / "one.mp4"
    transcript = tmp_path / "words.txt"
    clip.write_bytes(MP4)
    transcript.write_text(MOVE)
    monkeypatch.setattr(provider, "LEDGER", ledger)
    monkeypatch.setattr(dubbing, "probe", lambda _: 5.0)
    monkeypatch.setattr(
        "sys.argv",
        [
            "plan",
            "--plan-replacement",
            "--clip",
            str(clip),
            "--transcript",
            str(transcript),
        ],
    )
    with pytest.raises((OSError, ValueError)):
        dubbing.replacement_plan(ledger, MOVE, MP4)
    old = prior(ledger)
    original = {p: p.read_bytes() for p in tmp_path.iterdir()}
    dubbing_pilot.main()
    result = json.loads(capsys.readouterr().out)
    assert result["pre_tax_paise"] == 334
    assert result["attempt_limits"] == dubbing.LIMITS
    assert result["cumulative_limits"]["create"] == 2
    assert result["account_verified"] is False and result["dispatched"] == 0
    assert {p: p.read_bytes() for p in tmp_path.iterdir()} == original
    assert MOVE not in json.dumps(result) and "binding" not in result
    assert result == authorize(monkeypatch, ledger)
    for field in (
        "MUDICHACHU_DUB_POLICY",
        "MUDICHACHU_DUB_APPROVAL",
        "MUDICHACHU_DUB_GRANT",
    ):
        with monkeypatch.context() as ctx, pytest.raises(ValueError):
            ctx.setenv(field, "one-pickup-ta")
            dubbing.approve(ledger, "clerk", "ticket", 5, MOVE, MP4, replacement=True)
    with pytest.raises(ValueError):
        dubbing.approve(
            ledger, "clerk", "ticket", 5, MOVE, MP4 + b"x", replacement=True
        )
    with pytest.raises(ValueError):
        dubbing.replacement_plan(ledger, MOVE.replace("5", "9"), MP4)
    with monkeypatch.context() as ctx, pytest.raises(ValueError):
        ctx.setattr(dubbing, "probe", lambda _: 5.001)
        dubbing.replacement_plan(ledger, MOVE, MP4)
    assert old.read_bytes() == original[old]
    assert not ledger.with_suffix(".dubbing-replacement.json").exists()


def test_dashboard_record_blocks_even_a_previously_planned_replacement(tmp_path, monkeypatch):
    ledger = tmp_path / "calls.json"
    ledger.write_text(json.dumps({"stt": 1, "llm": 2, "tts": 1, "blocked": False}))
    old = prior(ledger)
    monkeypatch.setattr(dubbing, "probe", lambda _: 5)
    authorize(monkeypatch, ledger)
    baseline = old.read_bytes()
    marker = ledger.with_suffix(".dubbing-dashboard.json")
    # An interrupted operator write is still a reason to stop.
    marker.touch()
    with pytest.raises(ValueError):
        dubbing.replacement_plan(ledger, MOVE, MP4)
    with pytest.raises(ValueError):
        dubbing.approve(ledger, "clerk", "ticket", 5, MOVE, MP4, replacement=True)
    assert not ledger.with_suffix(".dubbing-replacement.json").exists()
    assert old.read_bytes() == baseline


@pytest.mark.parametrize("replacement", [False, True])
def test_dashboard_record_disables_an_existing_api_grant(tmp_path, monkeypatch, replacement):
    _, codes, ledger, app, form, calls = setup(tmp_path, monkeypatch, replacement=replacement)
    office = login(app, codes[2])
    ledger.with_suffix(".dubbing-dashboard.json").write_text('{"status":"in progress"}')
    assert submit(office, form).status_code == 403
    assert not calls


@pytest.mark.parametrize("after", [1, 2])
def test_dashboard_record_stops_next_upload_or_start(tmp_path, monkeypatch, after):
    _, codes, ledger, app, form, calls = setup(tmp_path, monkeypatch, replacement=True)
    office = login(app, codes[2])
    remember = dubbing.Pilot.reserve

    def reserve(self, step, digest):
        if len(calls) == after:
            ledger.with_suffix(".dubbing-dashboard.json").symlink_to("missing")
        remember(self, step, digest)

    monkeypatch.setattr(dubbing.Pilot, "reserve", reserve)
    assert submit(office, form).status_code != 200
    assert len(calls) == after
    counts = json.loads(ledger.with_suffix(".dubbing-replacement.json").read_bytes())["attempts"]
    assert sum(counts.values()) == after


@pytest.mark.parametrize(
    "change", ["new", "old", "pending", "upload", "blocked", "malformed"]
)
def test_no_replacement_if_previous_state_is_ambiguous(tmp_path, monkeypatch, change):
    ledger = tmp_path / "calls.json"
    ledger.write_text(
        json.dumps({"stt": 1, "llm": 2, "tts": 1, "blocked": change == "blocked"})
    )
    monkeypatch.setattr(dubbing, "probe", lambda _: 5.0)
    state = prior(ledger)
    entry = json.loads(state.read_bytes())
    if change in ("new", "old"):
        ref = ".dub-replacement-reference" if change == "new" else ".dub-reference"
        ledger.with_suffix(ref).write_text(JOB)
    elif change == "pending":
        entry["expires"] = int(time.time()) + 600
    elif change == "malformed":
        entry["attempts"]["create"] = True
    elif change == "upload":
        entry["attempts"]["upload"] = 1
    state.write_text(json.dumps(entry))
    with pytest.raises(ValueError):
        dubbing.replacement_plan(ledger, MOVE, MP4)


@pytest.mark.parametrize("flaw,expected", [(None, 7), ("fail", 1), ("revoked", 3)])
def test_single_fresh_replacement_never_rewrites_original_or_retries(
    tmp_path,
    monkeypatch,
    flaw,
    expected,
):
    _, codes, ledger, app, form, calls = setup(
        tmp_path, monkeypatch, flaw, replacement=True
    )
    office = login(app, codes[2])
    old = ledger.with_suffix(".dubbing.json")
    baseline = old.read_bytes()
    assert submit(office, form | {"version": "22"}).status_code != 200
    assert not calls
    result = submit(office, form)
    assert (result.status_code == 200) == (flaw is None)
    assert len(calls) == expected and calls.count("jobs") == 1
    assert submit(office, form).status_code == 403 and len(calls) == expected
    assert old.read_bytes() == baseline
    current = ledger.with_suffix(".dubbing-replacement.json")
    assert sum(json.loads(current.read_bytes())["attempts"].values()) == expected
    assert current.stat().st_mode & 0o077 == 0
    assert not ledger.with_suffix(".dub-reference").exists()
    if expected > 1:
        assert ledger.with_suffix(".dub-replacement-reference").read_text() == JOB
    with monkeypatch.context() as ctx, pytest.raises((ValueError, FileExistsError)):
        ctx.setattr(dubbing, "probe", lambda _: 5)
        dubbing.approve(
            ledger,
            "registrar",
            form["target"],
            int(form["version"]),
            MOVE,
            MP4,
            replacement=True,
        )
    assert JOB not in result.text and "sig=" not in result.text


def test_wrong_original_window_or_changed_prior_ledger_stops_before_create(
    tmp_path,
    monkeypatch,
):
    _, codes, ledger, app, form, calls = setup(
        tmp_path,
        monkeypatch,
        replacement=True,
        reply=SOURCE.replace("Window 3", "Window 6"),
    )
    office = login(app, codes[2])
    assert submit(office, form).status_code in (409, 422)
    assert not calls
    old = ledger.with_suffix(".dubbing.json")
    old.write_bytes(old.read_bytes() + b" ")
    assert submit(office, form).status_code == 403
    assert not calls


def test_replacement_capacity_shared_by_concurrent_instances(tmp_path, monkeypatch):
    _, _, ledger, _, _, calls = setup(tmp_path, monkeypatch, replacement=True)
    pilots = [dubbing.Pilot("fixture", ledger, replacement=True) for _ in range(2)]
    digest = pilots[0].grant()["binding"]
    with monkeypatch.context() as ctx:
        ctx.setitem(dubbing.CONFIG, "voice_id", "changed")
        assert not pilots[0].enabled()
    with monkeypatch.context() as ctx:
        ctx.setenv("MUDICHACHU_DUB_POLICY", "expired")
        assert not pilots[0].enabled()

    def reserve(pilot):
        try:
            pilot.reserve("create", digest)
        except ValueError:
            return False
        return True

    with ThreadPoolExecutor(max_workers=2) as pool:
        assert sum(pool.map(reserve, pilots)) == 1
    assert not any(p.enabled() for p in pilots)
    assert pilots[1].grant()["attempts"]["create"] == 1 and not calls
