"""Score fixed synthetic inputs against the local desk and a fake translation transport."""

import asyncio
import hashlib
import json
import subprocess
from pathlib import Path

from app.translation import Mayura

FIXTURE = Path(__file__).with_name("release-cases.json")
DIGEST = "728a58c73aef8642de4816ab85ec7f305526221e21fb43d086b721a6e929c050"


class Response:
    """A fixed candidate sentence, never a call to Sarvam."""

    def __init__(self, wording):
        self.wording = wording

    async def send(self, *args, **kwargs):
        return {"translated_text": self.wording}


def evaluate():
    data = FIXTURE.read_bytes()
    assert hashlib.sha256(data).hexdigest() == DIGEST
    cases = json.loads(data)
    result = subprocess.run(
        ["node", "release_checks.mjs"],
        cwd=FIXTURE.parent,
        capture_output=True,
        input=data,
        check=True,
        timeout=15,
    )
    scores = json.loads(result.stdout)
    errors = []
    for index, (source, candidate, language, expect) in enumerate(
        cases["translations"], 1
    ):
        try:
            response = asyncio.run(
                Mayura(Response(candidate)).translate(
                    source, target_lang=language + "-IN"
                )
            )
            visible = not response["review_words"]
        except ValueError:
            visible = False
        if visible != expect:
            errors.append(index)
    scores["translation safeguards"] = {
        "total": len(cases["translations"]),
        "missed": errors,
    }
    print(json.dumps(scores, indent=2))
    # A lookup miss is reported. Never make a weak match authoritative.
    assert not scores["roles"]["missed"] and not errors


if __name__ == "__main__":
    evaluate()
