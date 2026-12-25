import json

from app.domain import Draft, Extraction
from eval.candidate import candidate


def test_candidate_does_not_change_production():
    for task, model in [("extract", Extraction), ("draft", Draft)]:
        data = candidate(task)
        assert (
            data["response_format"]["json_schema"]["schema"]
            == model.model_json_schema()
        )
        assert data["reasoning_effort"] is None
        assert data["max_tokens"] == 4096 and data["model"] == "sarvam-105b"
        assert json.loads(json.dumps(data)) == data
