"""Reproducible developer checks. No network, model simulation or external data."""

import asyncio
import hashlib
import json
import subprocess
from pathlib import Path

from app.domain import Violation
from app.translation import Mayura
from app.verification import deterministic_advisory
from eval.release_checks import Response

FIXTURE = Path(__file__).with_name("finish-cases.json")
DIGEST = "75460920fb7748371983dd804eb179e2284c12419a834fa6fc0c304fadbcac13"
CONTINUATION = "eef2ffadb17b85c1e774d7aa0a382ef0f67b1f3111418fbe97dd72512a92b139"


def lookup_scores(data, rows):
    probe = """
        import {matches} from './web/core/source-find.mjs'
        import {readFileSync} from 'node:fs'
        const {sources,search}=JSON.parse(readFileSync(0,'utf8'))
        console.log(JSON.stringify(search.map(([name,question]) =>
          (matches(sources[name],question)[0] ?? -1)+1)))
    """
    run = subprocess.run(
        ["node", "--input-type=module", "-e", probe],
        cwd=FIXTURE.parent.parent,
        capture_output=True,
        input=data,
        check=True,
        timeout=10,
    )
    paired = list(zip(rows, json.loads(run.stdout), strict=True))
    return {
        "total": len(rows),
        "correct_first": sum(want == got > 0 for (_, _, want), got in paired),
        "correct_abstain": sum(want == got == 0 for (_, _, want), got in paired),
        "unsupported_highlight": sum(
            not want and got > 0 for (_, _, want), got in paired
        ),
        "missed": [
            [i, want, got]
            for i, ((_, _, want), got) in enumerate(paired, 1)
            if want != got
        ],
    }


async def reading_scores(rows):
    ordinary, cautious, errors = [], [], []
    for i, (source, candidate, language, ordinary_ok) in enumerate(rows, 1):
        try:
            result = await Mayura(Response(candidate)).translate(
                source, target_lang=language + "-IN"
            )
            show = not result["review_words"]
        except Violation:
            show = False
        if ordinary_ok != show:
            errors.append(i)
        (ordinary if show else cautious).append(ordinary_ok)
    return {
        "total": len(rows),
        "appropriate_suggestions": sum(ordinary),
        "unsafe_suggestions": ordinary.count(False),
        "unnecessary_holds": sum(cautious),
        "appropriate_holds": cautious.count(False),
        "missed": errors,
    }


def advisory_scores(rows):
    errors, missed, extra = [], [], []
    for i, (body, promise, attachment) in enumerate(rows, 1):
        result = deterministic_advisory("Request update", body)
        flags = [
            result["checks"][name]["verdict"] == "warning"
            for name in ("added_promise", "added_attachment")
        ]
        if flags != [promise, attachment]:
            errors.append(i)
        if (promise or attachment) and not result["requires_ack"]:
            missed.append(i)
        if not (promise or attachment) and result["requires_ack"]:
            extra.append(i)
    return {
        "total": len(rows),
        "missed_or_extra_category": errors,
        "missed_review": missed,
        "extra_review": extra,
    }


def evaluate(fixture=FIXTURE, digest=DIGEST):
    data = fixture.read_bytes()
    assert hashlib.sha256(data).hexdigest() == digest
    cases = json.loads(data)
    scores = {
        "local_source": lookup_scores(data, cases["search"]),
        "translation_guard": asyncio.run(reading_scores(cases["readings"])),
        "local_advisory": advisory_scores(cases["claims"]),
    }
    print(fixture.name, json.dumps(scores, indent=2))
    assert not scores["local_source"]["missed"]
    assert not scores["translation_guard"]["missed"]
    assert not scores["local_advisory"]["missed_review"]
    assert not scores["local_advisory"]["missed_or_extra_category"]


if __name__ == "__main__":
    evaluate()
    evaluate(FIXTURE.with_name("continuation-cases.json"), CONTINUATION)
