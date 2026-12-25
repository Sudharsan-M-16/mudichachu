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
