"""Score protective handling of synthetic provider proposals without a provider."""

import asyncio
import json
from dataclasses import dataclass
from pathlib import Path

from app.insights import infer


@dataclass
class Fixture:
    kind: str
    tamil: str

    async def chat(self, _op, data):
        return {"kind": self.kind, "quotes": [data["source"]], "tamil": self.tamil}


async def run():
    cases = json.loads(Path(__file__).with_name("reply-scope.json").read_text())
    records = []
    for i, (kind, text, tamil, expected) in enumerate(cases, 1):
        meta = {}
        result = await infer(Fixture(kind, tamil), "suggest", text, meta)
        assert result["quotes"] == [text]
        assert not (result.get("needs_clarification") and result.get("tamil"))
        if result["kind"] == "unclear":
            actual = "clarify"
        else:
            actual = "retain" if result["tamil"] else "withhold"
        records.append(expected == actual)
        print(i, expected, actual, meta.get("detail", "-"))
    print(sum(records), "/", len(records))
    return all(records)


if __name__ == "__main__":
    raise SystemExit(0 if asyncio.run(run()) else 1)
