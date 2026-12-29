"""Measure local checks on fixed synthetic pairs, with no API calls or live scores."""

import argparse
import hashlib
import json
import subprocess
from pathlib import Path

from app.dubbing import captions
from app.reply_checks import verify_summary

ROOT = Path(__file__).resolve().parents[1]
DIGEST = "dff3afa73c67b61318956117ea06ff803420a1197f26ae767fe03f045a249937"


def accepted(check, *args):
    try:
        check(*args)
    except ValueError:
        return False
    return True


def evaluate(part):
    data = (ROOT / "eval/office-precision.json").read_bytes()
    if hashlib.sha256(data).hexdigest() != DIGEST:
        raise ValueError("The evaluation inputs changed")
    cases = json.loads(data)[part]
    browser = json.loads(
        subprocess.run(
            ["node", "eval/office_precision.mjs"],
            cwd=ROOT,
            input=json.dumps(cases),
            text=True,
            capture_output=True,
            check=True,
            timeout=10,
        ).stdout
    )
    decisions = {
        "captions": [
            accepted(
                captions,
                ("1\n00:00:00,000 --> 00:00:04,000\n" + line).encode(),
                cases["move"],
                5,
            )
            for line, _ in cases["captions"]
        ],
        "readings": [
            accepted(verify_summary, source, candidate)
            for source, candidate, _ in cases["readings"]
        ],
        "lookup": browser["lookup"],
    }
    report = {}
    for group, observed in decisions.items():
        incorrect = []
        false_accepts = 0
        for i, (row, got) in enumerate(zip(cases[group], observed, strict=True), 1):
            expected = row[-1]
            if got != expected:
                incorrect.append([i, expected, got])
                false_accepts += int(bool(got))
        report[group] = {
            "correct": len(observed) - len(incorrect),
            "total": len(observed),
            "unsafe_or_wrong_line": false_accepts,
            "missed": len(incorrect) - false_accepts,
            "differences": incorrect,
        }
    report["web_server_agree"] = decisions["captions"] == browser["captions"]
    return report


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("partition", choices=["development", "transfer"])
    args = parser.parse_args()
    print(json.dumps(evaluate(args.partition), ensure_ascii=False))
