import json
from pathlib import Path

import pytest
from test_chain import chain, completion, prepare, proposal

from app.domain import Fact, decorate, scan, verify
from app.provider import Unavailable, reserve
from app.structured import masked_points


def test_quantity_labels():
    labels = json.loads(Path("eval/quantities.json").read_text())
    assert [s for s in labels["clear"] if scan(s)] == []
    assert [s for s in labels["flag"] if not scan(s)] == []


def test_extended_evidence_and_equivalent_context():
    for role, kind, value, quote, variants in [
        (
            "request_date",
            "date",
            "2033-11-24",
            "I requested my certificate on November 24th, 2033.",
            ["24 November 2033", "2033-11-24", "November 24, 2033", "24th Nov 2033"],
        ),
        (
            "amount",
            "amount",
            274560,
            "I submitted a reimbursement claim for ₹2,745.60.",
            ["Rs. 2745.60", "INR 2,745.60", "₹2745.60", "2745.60 rupees"],
        ),
    ]:
        f = Fact(
            kind=kind,
            role=role,
            value=value,
            source_id="s1",
            quote=quote,
            label="Value",
        )
        workflow = "certificate" if kind == "date" else "reimbursement"
        verify(f, quote, workflow)
        item = decorate(f, "fact_1")
        assert item["quote"] == quote
        for v in variants:
            assert masked_points(["Ask about (" + v + ")."], [item]) == [
                "Ask about (the confirmed " + role.replace("_", " ") + ")."
            ]
        for bad in [
            quote + quote,
            quote + " or ₹91",
            quote + " and May 9.",
            quote.replace("I ", "I never "),
        ]:
            with pytest.raises(ValueError):
                verify(f.model_copy(update={"quote": bad}), bad, workflow)
        with pytest.raises(ValueError):
            verify(
                f.model_copy(update={"quote": quote.replace("I ", "They ")}),
                quote,
                workflow,
            )
        for bad in [
            "11/24/2033",
            "2033-11-240",
            "₹2745.601",
            "₹2,745.61",
            "11-24-2033",
        ]:
            with pytest.raises(ValueError):
                masked_points([bad], [item])


def test_no_draft_grant_exchange(monkeypatch, tmp_path):
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "5:69:2")
    path = tmp_path / "calls.json"
    path.write_text('{"stt":5,"llm":63,"tts":2,"blocked":false}')
    for k, op in [("stt", "stt"), ("llm", "extract"), ("tts", "tts")]:
        with pytest.raises(Unavailable):
            reserve(path, k, op)
    for _ in range(6):
        reserve(path, "llm", "draft")
    with pytest.raises(Unavailable):
        reserve(path, "llm", "draft")


def test_basic_draft_after_failure_without_retry(tmp_path):
    with chain(tmp_path, [completion(proposal()), completion({})]) as (s, p, log):
        prepare(p)
        assert s["stage"] == "confirmed" and "status" in s["suggestion"]
        p("recover", request=s["suggestion"])
        assert s["composition"] == "basic" and len(log) == 2 and not s["approved"]
        assert "status" in s["body"] and "10 January 2027" in s["body"]
        p("copy", 422, digest=s["digest"])
        p("approve", review=True, digest=s["digest"])
        assert p("copy", digest=s["digest"])["copy"].endswith(s["body"])


@pytest.mark.parametrize(
    "text,role,expected",
    [
        (
            "Internship deadline-a April 12-ku maathunga.",
            "application_deadline",
            "2027-04-12",
        ),
        (
            "Change the internship deadline to April 8.",
            "application_deadline",
            "2027-04-08",
        ),
        ("Change the request date to May 30, 2031.", "request_date", "2031-05-30"),
        ("Change the claim amount to INR 409.75.", "amount", 40975),
        ("Change the deadline to May 30, not May 31.", None, None),
        ("Deadline April 12-ku maathunga vendam", None, None),
        ("Never change the deadline to May 1", None, None),
    ],
)
def test_local_interpretation(text, role, expected):
    from app.review import parsed, spoken_value

    result = spoken_value(text)
    if not role:
        assert not result
        return
    assert result[0] == role
    assert (
        parsed(
            {
                "kind": "amount" if role == "amount" else "date",
                "value": "2027-01-10",
                "role": role,
            },
            result[1],
        )[0]
        == expected
    )


@pytest.mark.parametrize("start,llm,grant", [(5, 69, "7:72:3"), (6, 70, "8:73:3")])
def test_march_physical_grant(monkeypatch, tmp_path, start, llm, grant):
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", grant)
    path = tmp_path / "calls.json"
    path.write_text(json.dumps({"stt": start, "llm": llm, "tts": 2, "blocked": False}))
    for op in ["stt", "extract", "draft", "stt", "explain", "tts"]:
        kind = op if op in ("stt", "tts") else "llm"
        with pytest.raises(Unavailable):
            reserve(path, "llm", "correct")
        reserve(path, kind, op)
        with pytest.raises(Unavailable):
            reserve(path, kind, op)
    assert json.loads(path.read_text()) == {
        "stt": start + 2,
        "llm": llm + 3,
        "tts": 3,
        "blocked": False,
    }


def test_code_mixed_deadline_retains_evidence_and_requires_confirmation(tmp_path):
    from test_chain import recipe
    from test_provider import audio

    voice = "Internship deadline-ஐ June 13-க்கு மாத்துங்க."
    with chain(
        tmp_path, [completion(proposal()), completion(recipe), {"transcript": voice}]
    ) as (s, p, log):
        prepare(p)
        old = s["items"]
        p("approve", review=True, digest=s["digest"])
        p("hear", file=audio(), language="ta-IN", purpose="correction", consent="yes")
        p("correct", spoken=True, text=voice)
        assert s["pending"] and s["pending"]["retained"] and s["items"] == old
        assert s["pending"]["new"]["quote"] == "June 13"
        p("accept")
        assert s["items"][0] == old[0] and s["items"][1]["value"] == "2027-06-13"
        assert not s["approved"] and len(log) == 3


def test_elide_repeated_role_references_after_validation():
    from app.structured import assemble

    slots = [
        {"role": "request_date", "token": "{{fact_1}}"},
        {"role": "application_deadline", "token": "{{fact_2}}"},
    ]
    ask = "I am following up on my certificate submitted on the confirmed request date. With the internship application deadline approaching on the confirmed application deadline, I would appreciate an update."
    result = assemble({"subject": "Update", "request": ask}, slots)
    assert (
        result["body"]
        == "{{fact_1}}\n{{fact_2}}\nI am following up on my certificate. I would appreciate an update."
    )
    assert assemble({"subject": "Update", "request": ask}, [])["body"] == ask
    with pytest.raises(ValueError):
        assemble({"subject": "Update", "request": ask + " by May 7."}, slots)
