"""Offline regressions on the frozen fictional prompts, including browser parity."""

import pytest

from eval.office_precision import evaluate


@pytest.mark.parametrize("part", ["development", "transfer"])
def test_notice_precision(part):
    scores = evaluate(part)
    assert scores["web_server_agree"]
    for key in ("captions", "readings", "lookup"):
        assert not scores[key]["differences"], (key, scores[key])
