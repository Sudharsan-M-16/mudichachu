"""Measure the offline desk. Test suggestions separately from provider outcomes."""

import argparse
import asyncio
import hashlib
import json
from pathlib import Path

from app.verification import interpret_probability
from eval.finish_checks import advisory_scores, lookup_scores, reading_scores

DATA = Path(__file__).with_name("desk-language.json")
DIGEST = "a7f7b534f2bd8ba5035789fc7df07828cc12240c806ca6f45d0e7089a7be6c5d"


def pilot_agreement():
    """Replay only the two paired observations published in integrated-pilot.md."""
    rows = [(False, 0.0248, 0.0235), (True, 0.9766, 0.9717)]
    deltas = [interpret_probability(max(p, a)) != "clear" for _, p, a in rows]
    return {
        "paired_drafts": len(rows),
        "extra_warnings": sum(
            not local and system
            for (local, _, _), system in zip(rows, deltas, strict=True)
        ),
        "warnings_lost": sum(
            local and not system
            for (local, _, _), system in zip(rows, deltas, strict=True)
        ),
    }


def evaluate(split):
    data = DATA.read_bytes()
    assert hashlib.sha256(data).hexdigest() == DIGEST
    all_cases = json.loads(data)
    for key in ("search", "readings", "claims"):
        dev, final = (
            {row[int(key == "search")].casefold() for row in all_cases[group][key]}
            for group in ("development", "transfer")
        )
        assert dev.isdisjoint(final)
    cases = all_cases[split]
    return {
        "split": split,
        "retrieval": lookup_scores(json.dumps(cases).encode(), cases["search"]),
        "supplied_translations": asyncio.run(reading_scores(cases["readings"])),
        "local_claims": advisory_scores(cases["claims"]),
        "prism_recorded_only": pilot_agreement(),
    }


if __name__ == "__main__":
    args = argparse.ArgumentParser(description=__doc__)
    args.add_argument("split", choices=("development", "transfer"))
    print(json.dumps(evaluate(args.parse_args().split), indent=2))
