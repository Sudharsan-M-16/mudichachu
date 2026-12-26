import json

import httpx
import pytest
from test_tasks import connect, post

from app.insights import Meaning, Plan, evidence
from app.provider import Sarvam


@pytest.mark.parametrize(
    "source,quotes",
    [
        ("Ask for ₹7500", ["Ask for ₹750"]),
        ("Do not submit the invoice", ["submit the invoice"]),
        ("Book a room by 9 May 2031", ["Book a room"]),
        ("Ask office and ask HR", ["ask HR", "Ask office"]),
        ("Get the form", ["Get the form", "the form"]),
        ("கட்டணம் செலுத்த வேண்டாம்", ["கட்டணம் செலுத்த"]),
    ],
)
def test_unsafe_substrings(source, quotes):
    assert all(q in source for q in quotes)
    with pytest.raises(ValueError):
        evidence(Plan, {"quotes": quotes}, source)


def test_reply_unsupported_number():
    with pytest.raises(ValueError):
        evidence(
            Meaning,
            {
                "kind": "requires_action",
                "tamil": "8 மணிக்கு வாங்க",
                "quotes": ["Come at 5"],
            },
            "Come at 5",
        )


def test_manual_plan_and_consent(tmp_path):
    c = connect(tmp_path / "tasks.db")
    text = "Ask Finance about ₹3,500\nபடிவம் கேட்க வேண்டும்"
    result = post(c, "lines", text=text)
    assert result["items"] == [] and result["proposal"]["quotes"] == text.splitlines()
    assert len(post(c, "accept")["items"]) == 2


@pytest.mark.parametrize(
    ("raw", "code"),
    [
        ({"quotes": []}, "empty"),
        ({"quotes": ["invented"]}, "evidence"),
        ({"quotes": ["Ask Finance"], "sensitive-name": True}, "schema"),
        ("not JSON", "malformed"),
        (None, "finish"),
        ({"quotes": ["Ask Finance"]}, "validated"),
    ],
)
def test_diagnose_task_failure(tmp_path, monkeypatch, raw, code):
    ledger = tmp_path / "counts"
    ledger.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')
    monkeypatch.setenv("MUDICHACHU_PILOT", "1")
    monkeypatch.setenv("MUDICHACHU_CONTINUATION", "development")
    monkeypatch.setenv("MUDICHACHU_DEV_CEILING", "0:1:0")

    def mock(r):
        body = json.loads(r.content)
        assert body["response_format"]["json_schema"]["strict"]
        return httpx.Response(
            200,
            json={
                "usage": {
                    "total_tokens": 65,
                    "prompt_tokens": 50,
                    "completion_tokens": 15,
                    "extra": "PRIVATE",
                },
                "choices": [
                    {
                        "message": {
                            "content": raw if isinstance(raw, str) else json.dumps(raw)
                        },
                        "finish_reason": "length" if raw is None else "stop",
                    }
                ],
            },
        )

    c = connect(
        tmp_path / "tasks.db", Sarvam("dummy", ledger, httpx.MockTransport(mock))
    )
    result = post(
        c,
        "plan",
        text="Ask Finance",
        ai=True,
        status=200 if code == "validated" else 422,
    )
    diag = result["diagnostic"]
    assert (
        diag["outcome"] == code and diag["total_tokens"] == 65 and diag["http"] == 200
    )
    assert diag["elapsed_ms"] >= 0
    for forbidden in ("PRIVATE", "Finance", "sensitive-name", "invented"):
        assert forbidden not in json.dumps(diag)
    assert json.loads(ledger.read_text())["llm"] == 1


def test_new_plans_must_retain_task_boundaries():
    for text, quotes in [
        ("Get a clearance letter and ask Finance", ["Get a clearance letter"]),
        ("Return the key only if cleared", ["Return the key only", "if cleared"]),
        ("Withdraw the request tomorrow", ["Withdraw the request", "tomorrow"]),
        ("Send my ID to the office", ["Send my ID", "office"]),
    ]:
        with pytest.raises(ValueError):
            evidence(Plan, {"quotes": quotes}, text)


def test_reply_translation_does_not_drop_english_negation():
    with pytest.raises(ValueError):
        evidence(
            Meaning,
            {
                "kind": "requires_action",
                "quotes": ["Do not pay."],
                "tamil": "கட்டணம் செலுத்தவும்.",
            },
            "Do not pay.",
        )
