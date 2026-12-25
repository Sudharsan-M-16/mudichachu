import json

from app.domain import Draft, Extraction, Patch
from eval.candidate import candidate


def test_candidate_does_not_change_production():
    for task, model in [("extract", Extraction), ("draft", Draft), ("correct", Patch)]:
        data = candidate(task)
        assert (
            data["response_format"]["json_schema"]["schema"]
            == model.model_json_schema()
        )
        assert data["reasoning_effort"] is None
        assert (
            data["max_tokens"] == (2048 if task == "correct" else 4096)
            and data["model"] == "sarvam-105b"
        )
        assert json.loads(json.dumps(data)) == data


def test_prose_cannot_select_slots_or_insert_numbers():
    import pytest

    from app.structured import assemble

    slots = [{"token": "{{fact_2}}"}, {"token": "{{fact_4}}"}]
    good = {"subject": "Claim status", "request": "Could you check the travel claim?"}
    assert assemble(good, slots)["body"] == "{{fact_2}}\n{{fact_4}}\n" + good["request"]
    assert assemble(good, [])["body"] == good["request"]
    for bad in (
        {"request": "inline {{fact_2}}"},
        {"subject": "₹12"},
        {"request": "By Friday."},
        {"request": " "},
        {"body": "extra"},
    ):
        with pytest.raises(ValueError):
            assemble(good | bad, slots)


def test_context_isolation_does_not_drop_or_guess_quantities():
    import pytest

    from app.domain import Fact, decorate
    from app.structured import masked_points

    date = decorate(
        Fact(
            kind="date",
            role="request_date",
            value="2032-03-11",
            quote="March 11, 2032",
            source_id="s1",
            label="Date",
        ),
        "fact_1",
    )
    claim = decorate(
        Fact(
            kind="amount",
            role="amount",
            value=43620,
            quote="INR 436.20",
            source_id="s1",
            label="Claim",
        ),
        "fact_2",
    )
    context = ["Ask about my certificate requested on March 11, 2032."]
    assert masked_points(context, [date]) == [
        "Ask about my certificate requested on the confirmed request date."
    ]
    assert context[0].endswith("March 11, 2032.")
    assert masked_points(["Status of INR 436.20."], [claim]) == [
        "Status of the confirmed amount."
    ]
    for unsafe in [
        "Check INR 436.201",
        "INR 436.20 and ₹500",
        "By Friday",
        "Discuss 3 claims",
    ]:
        with pytest.raises(ValueError):
            masked_points([unsafe], [claim])
    with pytest.raises(ValueError):
        masked_points(context, [date, date | {"role": "application_deadline"}])
