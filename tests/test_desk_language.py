"""Regression replay of the frozen supplied readings and draft labels."""

import asyncio
import hashlib
import json

import pytest

from eval.desk_language import DATA, DIGEST
from eval.finish_checks import advisory_scores, reading_scores


@pytest.mark.parametrize("split", ["development", "transfer"])
def test_replay_desk_decisions_without_inference(split):
    data = DATA.read_bytes()
    assert hashlib.sha256(data).hexdigest() == DIGEST
    cases = json.loads(data)[split]
    readings = asyncio.run(reading_scores(cases["readings"]))
    assert not readings["unsafe_suggestions"], readings
    assert not readings["unnecessary_holds"], readings
    claims = advisory_scores(cases["claims"])
    assert not claims["missed_or_extra_category"], claims
    assert not claims["missed_review"], claims
    assert not claims["extra_review"], claims
