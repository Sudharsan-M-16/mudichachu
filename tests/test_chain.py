import asyncio
import base64
import json
from contextlib import contextmanager

import httpx
import pytest
from fastapi.testclient import TestClient
from test_provider import audio

from app.fixtures import example, extract
from app.main import ORIGIN, create
from app.provider import Sarvam


def proposal():
    return extract({"text": example, "id": "s1"})


def completion(data):
    return {
        "choices": [{"message": {"content": json.dumps(data)}, "finish_reason": "stop"}]
    }


recipe = {
    "subject": "Certificate update",
    "body": "{{fact_1}}\n{{fact_2}}\nCould you share an update?",
}
caption = {"text": "சான்றிதழ் நிலை என்ன?\n{{fact_1}}\n{{fact_2}}"}


@contextmanager
def chain(tmp_path, answers):
    log = []
    ledger = tmp_path / "calls.json"
    ledger.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')

    def respond(r):
        assert r.url.host == "api.sarvam.ai"
        assert r.headers["api-subscription-key"] == "dummy"
        log.append(r)
        response = answers.pop(0)
        if isinstance(response, Exception):
            raise response
        return (
            response
            if isinstance(response, httpx.Response)
            else httpx.Response(200, json=response)
        )

    provider = Sarvam("dummy", ledger, httpx.MockTransport(respond))
    with TestClient(
        create(provider), base_url=ORIGIN, headers={"origin": ORIGIN}
    ) as client:
        state = client.get("/api/state").json()

        def post(action, status=200, file=None, **data):
            data["revision"] = state["revision"]
            args = (
                {"files": {"file": ("voice.wav", file)}, "data": data}
                if file
                else {"json": data}
            )
            r = client.post(
                "/api/" + action, headers={"x-nonce": state["nonce"]}, **args
            )
            assert r.status_code == status, r.text
            if status == 200:
                state.update(r.json())
            return r.json()

        yield state, post, log
    assert not answers


def prepare(p):
    p("interpret", text=example)
    p("confirm", include=["fact_1", "fact_2", "p3"])
    p("draft")


def test_spoken(tmp_path):
    voice = "Change the deadline to January 15"
    change = {
        "changes": [
            {
                "fact_id": "fact_2",
                "value": "2027-01-15",
                "quote": "January 15",
                "source_id": "s2",
            }
        ],
        "point_change": None,
        "question": None,
    }
    answers = [
        completion(proposal()),
        completion(recipe),
        {"transcript": voice},
        completion(change),
        completion(caption),
        {"audios": [base64.b64encode(audio()).decode()]},
    ]
    with chain(tmp_path, answers) as (s, p, log):
        prepare(p)
        old = s["items"][0]
        p("approve", digest=s["digest"], review=True)
        for raw in [b"oops", audio(320001)]:
            p(
                "hear",
                422,
                file=raw,
                language="ta-IN",
                purpose="correction",
                consent="yes",
            )
        p("hear", file=audio(), language="ta-IN", purpose="correction", consent="yes")
        assert not s["approved"] and s["heard"]["text"] == voice
        p("correct", spoken=True, text=voice)
        assert s["pending"]["spoken"] and s["pending"]["retained"]
        p("accept")
        assert old == s["items"][0] and "15 January 2027" in s["body"]
        p("speak", digest=s["digest"])
        assert s["audio"] and "15 January 2027" in s["caption"]
        p("speak", digest=s["digest"])
        assert len(log) == 6 and b"saaras:v4" in log[2].content
        assert b"15 January" not in log[4].content and b"sarvam-105b" in log[4].content
        assert json.loads(log[-1].content)["text"] == s["caption"]
        previous = s["digest"]
        p("approve", digest=previous, review=True)
        p("edit", subject="Updated enquiry", body=s["body"])
        assert not s["approved"] and not s["caption"] and not s["audio"]
        p("copy", 409, digest=previous)
        assert len(log) == 6


def test_tamil_fallback(tmp_path):
    with chain(
        tmp_path,
        list(
            map(
                completion,
                [
                    proposal(),
                    recipe,
                    {"text": "நாளை"},
                    {"text": caption["text"] + "\n{{fact_1}}"},
                ],
            )
        ),
    ) as (s, p, _log):
        prepare(p)
        p("speak", digest=s["digest"])
        assert not s["caption"]
        p("speak", digest=s["digest"])
        assert "facts only" in s["notice"] and "2027" in s["caption"]
        p("speak", 422, digest=s["digest"])


def test_invalid_audio(tmp_path):
    with chain(
        tmp_path,
        [
            {"transcript": None},
            completion(proposal()),
            completion(recipe),
            completion(caption),
            {"audios": [".?"]},
        ],
    ) as (s, p, _log):
        p("hear", 422, file=audio(), language="en-IN", purpose="source", consent="yes")
        prepare(p)
        p("speak", digest=s["digest"])
        assert s["caption"] and not s["audio"]


def test_untrusted(tmp_path):
    answers = [
        completion(proposal() | {"approved": True}),
        {"choices": []},
        {"choices": [{"message": {"content": "{"}, "finish_reason": "stop"}]},
        {"choices": [{"message": {"content": "{}"}, "finish_reason": "length"}]},
    ]
    for bad in [
        {"role": "amount"},
        {"value": "2026-02-30"},
        {"quote": "invented"},
        {"source_id": "wrong"},
    ]:
        obj = proposal()
        obj["facts"][0].update(bad)
        answers.append(completion(obj))
    with chain(tmp_path, answers) as (s, p, _log):
        while answers:
            p("interpret", 422, text=example)
        assert s["stage"] == "input"


def test_billing(tmp_path):
    with chain(tmp_path, [httpx.ReadTimeout("private"), httpx.Response(402)]) as (
        _s,
        p,
        log,
    ):
        for _ in range(3):
            assert "private" not in str(p("interpret", 503, text=example))
        assert len(log) == 2


def test_delayed(tmp_path):
    async def run():
        started, release = asyncio.Event(), asyncio.Event()

        async def handle(r):
            started.set()
            await release.wait()
            return httpx.Response(200, json=completion(proposal()))

        path = tmp_path / "calls.json"
        path.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')
        app = create(Sarvam("dummy", path, httpx.MockTransport(handle)))
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url=ORIGIN,
            headers={"origin": ORIGIN},
        ) as client:
            s = (await client.get("/api/state")).json()
            client.headers["x-nonce"] = s["nonce"]

            async def request():
                return await client.post(
                    "/api/interpret", json={"revision": 0, "text": example}
                )

            first = asyncio.create_task(request())
            await asyncio.wait_for(started.wait(), 2)
            assert (await request()).status_code == 429
            assert (
                await client.post("/api/reset", json={"revision": 0})
            ).status_code == 200
            release.set()
            assert (await first).status_code == 409
            assert not (await client.get("/api/state")).json()["items"]

    asyncio.run(run())


@pytest.mark.parametrize("bad", [{"subject": "{{fact_1}}"}, {"body": "By Friday"}])
def test_bad_draft_local_recovery(tmp_path, bad):
    with chain(
        tmp_path,
        [
            completion(proposal()),
            completion(recipe | bad),
        ],
    ) as (s, p, _log):
        p("interpret", text=example)
        p("confirm", include=["fact_1", "fact_2", "p3"])
        p("draft")
        assert s["stage"] == "confirmed" and not s["body"]
        p("draft", 422)
        p("recover", request=s["suggestion"])
        assert s["composition"] == "basic" and "12 December 2026" in s["body"]
        p("draft", 422)


def test_swapped_evidence(tmp_path):
    obj = proposal()
    obj["facts"][0]["role"], obj["facts"][1]["role"] = (
        "application_deadline",
        "request_date",
    )
    with chain(tmp_path, [completion(obj)]) as (_s, p, _log):
        p("interpret", 422, text=example)


def test_delayed_readback(tmp_path):
    async def run():
        started, release = asyncio.Event(), asyncio.Event()
        responses = iter([proposal(), recipe, caption])

        async def handle(request):
            data = next(responses)
            if data == caption:
                started.set()
                await release.wait()
            return httpx.Response(200, json=completion(data))

        path = tmp_path / "calls.json"
        path.write_text('{"stt":0,"llm":0,"tts":0,"blocked":false}')
        app = create(Sarvam("dummy", path, httpx.MockTransport(handle)))
        async with httpx.AsyncClient(
            transport=httpx.ASGITransport(app=app),
            base_url=ORIGIN,
            headers={"origin": ORIGIN},
        ) as client:
            s = (await client.get("/api/state")).json()
            client.headers["x-nonce"] = s["nonce"]

            async def mutate(action, **data):
                return await client.post(
                    "/api/" + action, json=dict(revision=s["revision"], **data)
                )

            for a, b in [
                ("interpret", {"text": example}),
                ("confirm", {"include": ["fact_1", "fact_2", "p3"]}),
                ("draft", {}),
            ]:
                s = (await mutate(a, **b)).json()
            pending = asyncio.create_task(mutate("speak", digest=s["digest"]))
            await asyncio.wait_for(started.wait(), 2)
            assert (
                await mutate("edit", subject="Updated", body=s["body"])
            ).status_code == 200
            release.set()
            assert (await pending).status_code == 409
            final = (await client.get("/api/state")).json()
            assert final["subject"] == "Updated" and not final["caption"]
            assert json.loads(path.read_text())["tts"] == 0

    asyncio.run(run())


def test_extraction_budget_exhaustion(tmp_path):
    truncated = {
        "choices": [{"finish_reason": "length", "message": {"content": None}}],
        "usage": {"prompt_tokens": 466, "completion_tokens": 2048},
    }
    with chain(tmp_path, [truncated]) as (s, p, log):
        result = p("interpret", 422, text=example)
        assert result["error"]["code"] == "INCOMPLETE_EXTRACTION"
        assert len(log) == 1 and s["stage"] == "input"
        assert json.loads(log[0].content)["max_tokens"] == 4096


def test_truncated_draft_preserves_confirmation(tmp_path):
    incomplete = {
        "choices": [{"finish_reason": "length", "message": {"content": ""}}],
        "usage": {"prompt_tokens": 365, "completion_tokens": 2048},
    }
    with chain(tmp_path, [completion(proposal()), incomplete]) as (s, p, log):
        p("interpret", text=example)
        p("confirm", include=["fact_1", "fact_2", "p3"])
        confirmed = s["items"]
        p("draft")
        assert s["stage"] == "confirmed" and s["items"] == confirmed
        assert not s["body"] and not s["approved"]
        assert len(log) == 2 and json.loads(log[-1].content)["max_tokens"] == 4096


@pytest.mark.parametrize("limit", [2048, 4096])
def test_draft_reasoning_and_length_stop(tmp_path, limit):
    exhausted = [
        {
            "choices": [{"finish_reason": "length", "message": {"content": ""}}],
            "usage": {"prompt_tokens": 365, "completion_tokens": limit},
        }
    ]
    with chain(tmp_path, [completion(proposal()), *exhausted]) as (s, p, log):
        p("interpret", text=example)
        p("confirm", include=["fact_1", "fact_2", "p3"])
        p("draft")
        assert len(log) == 2 and s["stage"] == "confirmed"
        p("draft", 422)
        p("recover", request=s["suggestion"])
        assert len(log) == 2 and s["composition"] == "basic"
        assert not s["approved"] and "10 January 2027" in s["body"]
        for request in log[1:]:
            assert json.loads(request.content)["reasoning_effort"] is None


def test_empty_explanation_never_synthesizes(tmp_path):
    for message in [{}, {"content": None}, {"content": ""}, {"content": "   "}]:
        empty = {"choices": [{"finish_reason": "stop", "message": message}]}
        with chain(tmp_path, [completion(proposal()), completion(recipe), empty]) as (
            s,
            p,
            log,
        ):
            prepare(p)
            p("speak", digest=s["digest"])
            assert s["attempts"] == 1 and not s["caption"] and not s["audio"]
            assert (
                len(log) == 3
                and json.loads(log[-1].content)["reasoning_effort"] is None
            )


def test_tamil_length_stop_and_structured_output(tmp_path):
    exhausted = {
        "choices": [{"finish_reason": "length", "message": {"content": ""}}],
        "usage": {
            "prompt_tokens": 272,
            "completion_tokens": 4096,
            "total_tokens": 4368,
        },
    }
    with chain(tmp_path, [completion(proposal()), completion(recipe), exhausted]) as (
        s,
        p,
        log,
    ):
        prepare(p)
        d = s["digest"]
        p("speak", digest=d)
        assert len(log) == 3 and not s["caption"] and not s["audio"]
        assert s["attempts"] == 1 and s["digest"] == d and not s["approved"]
        request = json.loads(log[-1].content)
        assert request["reasoning_effort"] is None and request["max_tokens"] == 4096
        fmt = request["response_format"]
        assert fmt["type"] == "json_schema" and fmt["json_schema"]["strict"] is True
        schema = fmt["json_schema"]["schema"]
        assert (
            schema["required"] == ["text"] and schema["additionalProperties"] is False
        )


def test_short_tamil_reply_cannot_discard_required_lines(tmp_path):
    # Representative 15-character JSON. The real response was not retained.
    short = completion({"text": "..."})
    with chain(tmp_path, [completion(proposal()), completion(recipe), short]) as (
        s,
        p,
        log,
    ):
        prepare(p)
        p("speak", digest=s["digest"])
        assert not s["caption"] and not s["audio"] and len(log) == 3
        messages = json.loads(log[-1].content)["messages"]
        packet = json.loads(messages[-1]["content"])
        assert packet["required_lines"] == ["{{fact_1}}", "{{fact_2}}"]
        assert '{"text":"..."}' not in messages[0]["content"]
        assert "2026" not in packet["body"]


def test_tamil_spoken_deadline_and_cancel(tmp_path):
    voice = "கடைசி தேதி February 18 ஆக மாற்றவும்"
    change = {
        "changes": [
            {
                "fact_id": "fact_2",
                "value": "2027-02-18",
                "quote": "February 18",
                "source_id": "s2",
            }
        ],
        "point_change": None,
        "question": None,
    }
    with chain(
        tmp_path,
        [
            completion(proposal()),
            completion(recipe),
            {"transcript": voice},
            completion(change),
        ],
    ) as (s, p, log):
        prepare(p)
        old = s["items"]
        p("hear", file=audio(), language="ta-IN", purpose="correction", consent="yes")
        p("correct", spoken=True, text=voice)
        assert s["pending"]["retained"] and s["pending"]["new"]["source_id"] == "s2"
        assert old == s["items"]
        p("cancel")
        assert s["items"] == old and not s["approved"] and len(log) == 4


@pytest.mark.parametrize(
    "voice",
    [
        "Deadline February 18 or March 19",
        "Actually February 18",
        "Deadline February 18 or next week",
        "Don't change the deadline to February 18",
        "Deadline February 18 வேண்டாம்",
        "Request date and deadline February 18",
    ],
)
def test_conflicting_speech_never_applied(tmp_path, voice):
    change = {
        "changes": [
            {
                "fact_id": "fact_2",
                "value": "2027-02-18",
                "quote": "February 18",
                "source_id": "s2",
            }
        ],
        "point_change": None,
        "question": None,
    }
    with chain(
        tmp_path,
        [
            completion(proposal()),
            completion(recipe),
            {"transcript": voice},
            completion(change),
        ],
    ) as (s, p, _log):
        prepare(p)
        old = s["items"]
        p("hear", file=audio(), language="ta-IN", purpose="correction", consent="yes")
        p("correct", spoken=True, text=voice)
        assert s["stage"] == "review" and not s["pending"] and s["items"] == old
        p("accept", 422)


@pytest.mark.parametrize("value", [300025, "300025"])
def test_tanglish_amount_change(tmp_path, value):
    from app.fixtures import refund

    voice = "Thogai ₹3,000.25 nu maathunga"
    change = {
        "changes": [
            {
                "fact_id": "fact_1",
                "value": value,
                "quote": "₹3,000.25",
                "source_id": "s2",
            }
        ],
        "point_change": None,
        "question": None,
    }
    with chain(
        tmp_path,
        [
            completion(extract({"text": refund, "id": "s1"})),
            completion({"subject": "Claim", "body": "{{fact_1}}\nPlease advise."}),
            {"transcript": voice},
            completion(change),
        ],
    ) as (s, p, _log):
        p("interpret", text=refund)
        p("confirm", include=["fact_1", "p2"])
        p("draft")
        p("hear", file=audio(), language="ta-IN", purpose="correction", consent="yes")
        p("correct", spoken=True, text=voice)
        assert s["pending"] and not s["pending"]["retained"]
        p("accept")
        assert "₹3,000.25" in s["body"] and s["items"][0]["source_id"] == "s2"


def test_invented_claim_requires_explicit_warning(tmp_path):
    for claim in (
        "I have attached the receipt.",
        "The office has approved my claim.",
        "I promise to pay.",
    ):
        with chain(
            tmp_path,
            [
                completion(proposal()),
                completion(recipe | {"body": recipe["body"] + "\n" + claim}),
            ],
        ) as (s, p, _log):
            prepare(p)
            assert s["warning"] and not s["issues"]
            p("approve", 422, digest=s["digest"], review=True)
            p("approve", digest=s["digest"], review=True, ack=True)


@pytest.mark.parametrize("status", [401, 403])
def test_access_failure_stops_dispatch(tmp_path, status):
    with chain(tmp_path, [httpx.Response(status, text="private")]) as (s, p, log):
        for _ in range(2):
            assert "private" not in str(p("interpret", 503, text=example))
        assert len(log) == 1 and s["stage"] == "input"


def test_rejected_evidence_has_safe_diagnostic(tmp_path):
    bad = proposal()
    bad["facts"][0]["quote"] = "private provider text"
    with chain(tmp_path, [completion({}), completion(bad)]) as (s, p, log):
        for code in ["EXTRACTION_SCHEMA", "EXTRACTION_EVIDENCE"]:
            result = p("interpret", 422, text=example)
            assert result["error"]["code"] == code and "private" not in str(result)
        assert not s["items"] and len(log) == 2


def test_no_change_request_stays_unapplied(tmp_path):
    patch = {"changes": [], "point_change": None, "question": "Which date?"}
    with chain(
        tmp_path,
        [
            completion(proposal()),
            completion(recipe),
            {"transcript": "Change it"},
            completion(patch),
        ],
    ) as (s, p, _):
        prepare(p)
        body = s["body"]
        p("hear", file=audio(), language="ta-IN", purpose="correction", consent="yes")
        p("correct", spoken=True, text="Change it")
        assert "Ambiguous" in s["notice"] and not s["pending"] and s["body"] == body


def test_general_fallback_does_not_invent_request(tmp_path):
    from app.fixtures import general

    with chain(
        tmp_path,
        [
            completion(extract({"text": general, "id": "s1"})),
            completion({}),
        ],
    ) as (s, p, _):
        p("interpret", text=general)
        p("confirm", include=["p1"])
        p("draft")
        p("recover", 422, request="")
        p("recover", 422, request="Please respond by Monday.")
        assert not s["body"] and not s["suggestion"]
        p("approve", 422, digest=s["digest"], review=True)


def test_reimbursement_diagnostics_are_specific_and_redacted(tmp_path):
    text = "Please check the processing status of my submitted claim for INR 682.40."
    fact = {
        "role": "amount",
        "kind": "amount",
        "value": 68240,
        "source_id": "s1",
        "quote": "INR 682.40",
        "label": "Claim",
    }
    proposal = {
        "state": "ready",
        "workflow": "reimbursement",
        "recipient": "office",
        "question": None,
        "points": [
            {
                "source_id": "s1",
                "quote": "processing status",
                "text": "Ask for processing status",
            }
        ],
    }
    cases = [
        ({"private_external_key": "sensitive"}, "schema", "facts.0.unknown"),
        ({"value": 682.4}, "schema", "facts.0.value"),
        *[
            ({"value": value}, "schema", "facts.0.value")
            for value in (
                "068240",
                " 68240",
                "+68240",
                "-68240",
                "68240.0",
                "6.824e4",
                "68,240",
                "６８２４０",
                "68240\n",
                True,
                False,
                "1000000000001",
            )
        ],
        ({"value": "68241"}, "evidence", "facts.0.value"),
        ({"quote": "sensitive"}, "evidence", "facts.0.quote"),
        ({"quote": "682.40"}, "evidence", "facts.0.quote"),
        ({"value": 682}, "evidence", "facts.0.value"),
        ({"role": "request_date"}, "semantic", "facts.0.role"),
    ]
    answers = [completion(dict(proposal, facts=[fact | bad])) for bad, _, _ in cases]
    answers.append(completion(dict(proposal, facts=[fact | {"value": "68240"}])))
    with chain(tmp_path, answers) as (s, p, log):
        for _, category, field in cases:
            err = p("interpret", 422, text=text)["error"]
            assert err["diagnostic"] == {
                "stage": "extract",
                "category": category,
                "field": field,
            }
            assert all(
                x not in str(err) for x in ("private_external_key", "sensitive", "682")
            )
        p("interpret", text=text)
        assert s["items"][0]["shown"] == "₹682.40" and len(log) == len(cases) + 1


def test_malformed_content_and_slot_failures(tmp_path):
    legacy = {"subject": "Update", "body": "{{fact_1}}\n{{fact_2}}\nPlease advise."}
    invalid = {
        "choices": [{"finish_reason": "stop", "message": {"content": "{private"}}]
    }
    with chain(
        tmp_path,
        [
            httpx.Response(200, content=b'{"private":'),
            invalid,
            completion(proposal()),
            completion(legacy | {"body": "{{fact_2}}\nPlease advise."}),
        ],
    ) as (s, p, _):
        envelope = p("interpret", 422, text=example)["error"]
        assert envelope["diagnostic"]["field"] == "response" and "private" not in str(
            envelope
        )
        err = p("interpret", 422, text=example)["error"]
        assert err["diagnostic"] == {
            "stage": "extract",
            "category": "malformed",
            "field": "content",
        }
        assert "private" not in str(err)
        prepare(p)
        assert s["diagnostic"] == {
            "stage": "draft",
            "category": "missing_slot",
            "field": "body",
        }
        p("recover", request=s["suggestion"])
        assert not s["diagnostic"] and not s["issues"]


def test_personal_endorsement_needs_review(tmp_path):
    with chain(
        tmp_path,
        [
            completion(proposal()),
            completion(
                recipe | {"body": recipe["body"] + "\nI deeply admire your expertise."}
            ),
        ],
    ) as (s, p, _):
        prepare(p)
        assert s["warning"]
        p("approve", 422, digest=s["digest"], review=True)


def test_provider_question_guard(tmp_path):
    unsafe = {
        "state": "clarify",
        "workflow": "general",
        "recipient": "professor",
        "facts": [],
        "points": [],
        "question": "Please provide your full name and student ID.",
    }
    with chain(tmp_path, [completion(unsafe)]) as (s, p, _):
        p("interpret", text="Please ask my professor something.")
        assert s["stage"] == "clarify" and "student ID" not in s["question"]
        assert "request" in s["question"]


def test_unexpected_failure_is_private_and_releases_request(tmp_path):
    with chain(tmp_path, [RuntimeError("sensitive"), completion(proposal())]) as (
        s,
        p,
        log,
    ):
        err = p("interpret", 500, text=example)["error"]
        assert err["diagnostic"]["category"] == "application"
        assert "sensitive" not in str(err) and err["retryable"] is False
        assert len(log) == 1
        p("interpret", text=example)
        assert s["stage"] == "ready"


def test_explanation_and_audio_report_different_failures(tmp_path):
    with chain(
        tmp_path,
        [
            completion(proposal()),
            completion(recipe),
            completion({"text": "சரி"}),
            completion(caption),
            httpx.Response(429),
        ],
    ) as (s, p, log):
        prepare(p)
        p("speak", digest=s["digest"])
        assert s["diagnostic"] == {
            "stage": "explain",
            "category": "missing_slot",
            "field": "text",
        }
        p("speak", digest=s["digest"])
        assert s["diagnostic"] == {
            "stage": "tts",
            "category": "provider",
            "field": "audios",
        }
        assert s["caption"] and not s["audio"] and len(log) == 5


def test_wrong_spoken_fact_cannot_replace_confirmed_value(tmp_path):
    voice = "Change the deadline to August 9"
    bad = {
        "changes": [
            {
                "fact_id": "fact_99",
                "value": "2027-08-09",
                "source_id": "s2",
                "quote": "August 9",
            }
        ],
        "point_change": None,
        "question": None,
    }
    with chain(
        tmp_path,
        [
            completion(proposal()),
            completion(recipe),
            {"transcript": voice},
            completion(bad),
        ],
    ) as (s, p, log):
        prepare(p)
        old = s["items"]
        p("hear", file=audio(), language="en-IN", purpose="correction", consent="yes")
        err = p("correct", 422, spoken=True, text=voice)["error"]
        assert err["diagnostic"] == {
            "stage": "correct",
            "category": "semantic",
            "field": "changes.fact_id",
        }
        p("accept", 422)
        assert len(log) == 4 and old == s["items"] and not s["approved"]


def test_amount_phrase_preserves_whole_quote_and_paise(tmp_path):
    quote = "₹1,028.50 reimbursement claim"
    text = "Office-la " + quote + " submit panninen. Status kelunga."
    proposed = {
        "state": "ready",
        "workflow": "reimbursement",
        "recipient": "office",
        "question": None,
        "facts": [
            {
                "kind": "amount",
                "role": "amount",
                "label": "Amount",
                "quote": quote,
                "value": 102850,
                "source_id": "s1",
            }
        ],
        "points": [
            {
                "quote": "Status kelunga.",
                "text": "Ask for the processing status",
                "source_id": "s1",
            }
        ],
    }
    response = {
        "body": "{{fact_1}}\nCould you please let me know the status?",
        "subject": "Claim status",
    }
    with chain(tmp_path, [completion(proposed), completion(response)]) as (s, p, log):
        p("interpret", text=text)
        assert s["items"][0]["quote"] == quote and s["items"][0]["shown"] == "₹1,028.50"
        p("draft", 422)
        p("confirm", include=["fact_1", "p2"])
        p("draft")
        assert "₹1,028.50." in s["body"] and not s["issues"] and not s["approved"]
        p("approve", digest=s["digest"], review=True)
        result = p("copy", digest=s["digest"])
        assert (
            result["copy"] == "Subject: " + s["subject"] + "\n\n" + s["body"]
            and len(log) == 2
        )


def test_spoken_length_stop_offers_manual_repair(tmp_path):
    voice = "Please move the deadline to August 12"
    stop = {"choices": [{"finish_reason": "length", "message": {"content": ""}}]}
    with chain(
        tmp_path,
        [completion(proposal()), completion(recipe), {"transcript": voice}, stop],
    ) as (s, p, log):
        prepare(p)
        original = s["items"][0]
        p("approve", review=True, digest=s["digest"])
        p("hear", file=audio(), purpose="correction", language="en-IN", consent="yes")
        error = p("correct", 422, spoken=True, text=voice)["error"]
        assert (
            error["code"] == "INCOMPLETE_CORRECTION"
            and error["diagnostic"]["category"] == "finish"
        )
        p("copy", 422, digest=s["digest"])
        p("correct", fact_id="fact_2", spoken=False, text="August 12")
        assert s["pending"]["retained"] and not s["pending"]["spoken"]
        p("accept")
        assert s["items"][0] == original and "12 August 2027" in s["body"]
        assert not s["approved"] and len(log) == 4


def test_inline_only_slot_is_diagnosed_before_fallback(tmp_path):
    resp = {"subject": "Update"} | {
        "body": "Please review. {{fact_1}} Then advise. {{fact_2}}"
    }
    with chain(tmp_path, [completion(proposal()), completion(resp)]) as (s, p, log):
        prepare(p)
        assert s["diagnostic"] == {
            "stage": "draft",
            "category": "inline_slot",
            "field": "body",
        }
        assert s["stage"] == "confirmed" and not s["body"] and len(log) == 2


def test_protected_draft_is_assembled_from_server_slots(tmp_path, monkeypatch):
    monkeypatch.setattr(Sarvam, "structured_tasks", frozenset({"draft"}))
    prose = {
        "subject": "Progress inquiry",
        "request": "Could you update me on my certificate?",
    }
    with chain(tmp_path, [completion(proposal()), completion(prose)]) as (s, p, log):
        prepare(p)
        packet = json.loads(log[-1].content)
        schema = packet["response_format"]["json_schema"]
        assert schema["strict"] and set(schema["schema"]["properties"]) == {
            "subject",
            "request",
        }
        assert packet["reasoning_effort"] is None
        assert json.loads(packet["messages"][1]["content"])["slots"] == [
            "request_date",
            "application_deadline",
        ]
        assert (
            s["body"]
            == "Dear Office Team,\n\nI requested a bonafide certificate on 12 December 2026.\nMy internship application deadline is 10 January 2027.\nCould you update me on my certificate?\n\nThank you."
        )
        p("copy", 422, digest=s["digest"])
        p("approve", review=True, digest=s["digest"])
        assert (
            p("copy", digest=s["digest"])["copy"]
            == "Subject: Progress inquiry\n\n" + s["body"]
        )


def test_empty_clarification_reports_missing_question(tmp_path):
    answer = proposal() | {"state": "clarify", "question": None}
    with chain(tmp_path, [completion(answer)]) as (s, p, log):
        err = p("interpret", 422, text=example)["error"]
        assert err["diagnostic"] == {
            "stage": "extract",
            "category": "semantic",
            "field": "question",
        }
        assert s["stage"] == "input" and not s["items"] and len(log) == 1


def test_quantity_in_candidate_prose_blocks_export_even_after_masking(
    tmp_path, monkeypatch
):
    monkeypatch.setattr(Sarvam, "structured_tasks", frozenset({"draft"}))
    extracted = proposal()
    extracted["points"][0]["text"] = (
        "Check the certificate requested on December 12, 2026."
    )
    reply = {
        "subject": "Office enquiry",
        "request": "Could you update me about December 12, 2026?",
    }
    with chain(tmp_path, [completion(extracted), completion(reply)]) as (s, p, log):
        prepare(p)
        assert s["stage"] == "confirmed" and not s["approved"] and not s["body"]
        assert s["diagnostic"] == {
            "stage": "draft",
            "category": "unprotected_quantity",
            "field": "request",
        }
        assert s["items"][0]["value"] == "2026-12-12"
        p("approve", 422, digest=s["digest"], review=True)
        p("copy", 422, digest=s["digest"])
        assert len(log) == 2 and b"2026" not in log[-1].content
