"""Fictional, read-only controls. These do not measure real model accuracy."""

import argparse
import asyncio
import time

from app.domain import check
from app.fixtures import Offline, example, refund
from app.main import apply, facts, initial


async def run():
    for text in [example, refund]:
        s = initial()

        async def step(a, state=s, **b):
            state["revision"] += 1
            await apply(state, a, b, Offline(), lambda: True)

        start = time.perf_counter()
        await step("interpret", text=text)
        await step("confirm", include=[i["id"] for i in s["items"]])
        await step("draft")
        await step("speak")
        elapsed = (time.perf_counter() - start) * 1000
        rows = facts(s)
        lines = s["body"].splitlines()
        values = [i["shown"] for i in rows]
        changed = s["body"].replace(values[0], "@")
        if len(values) == 2:
            a, b = [lines.index(i["line"]) for i in rows]
            lines[a], lines[b] = lines[b], lines[a]
            changed = changed.replace(values[1], values[0]).replace("@", values[1])
        else:
            changed = changed.replace("@", "₹2,540")
        print(f"{s['workflow']} · offline fixture to caption {elapsed:.2f} ms")
        cases = [("original", s["body"], 0), ("planted", changed, len(values))]
        if len(values) == 2:
            cases.append(("reordered", "\n".join(lines), 0))
        for name, body, n in cases:
            issues, warning, _ = check(s["subject"], body, rows)
            print(name, len(issues), "conflicts", *issues, sep=" | ")
            if len(issues) != n or (not n and warning):
                raise SystemExit("Control failed")


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--offline", required=True, action="store_true")
    parser.parse_args()
    asyncio.run(run())
