"""Aggregate a small private student trial. Never upload or print individual responses."""

import argparse
import csv
import json
import re
from collections import Counter
from pathlib import Path
from statistics import median

HEADER = "code,consent,problem,noticed,completed,actions,seconds,hints,confidence,explanation,reuse,barrier"
OPINION = {"yes", "no", "unsure"}
BARRIERS = {"none", "capture", "review", "language", "office", "steps", "other"}


def valid(row):
    limits = {
        "actions": (0, 1000),
        "seconds": (1, 3600),
        "hints": (0, 100),
        "confidence": (1, 5),
    }
    return (
        len(row) == len(HEADER.split(","))
        and all(isinstance(value, str) for value in row.values())
        and re.fullmatch("P[0-9]{2,3}", row["code"])
        and row["consent"] == "yes"
        and row["problem"] in OPINION
        and row["noticed"] in {"yes", "no"}
        and row["completed"] in {"yes", "no"}
        and row["reuse"] in OPINION
        and row["barrier"] in BARRIERS
        and row["explanation"] in {"na", "1", "2", "3", "4", "5"}
        and all(
            re.fullmatch(r"[0-9]{1,4}", row[field]) and low <= int(row[field]) <= high
            for field, (low, high) in limits.items()
        )
    )


def summarize(stream):
    records = csv.DictReader(stream, strict=True)
    if records.fieldnames != HEADER.split(","):
        raise ValueError("Use the unmodified template header.")
    seen, rows = set(), []
    for number, row in enumerate(records, 2):
        if not valid(row) or row["code"] in seen:
            raise ValueError(
                f"Check row {number} for consent, duplicates and permitted values."
            )
        seen.add(row["code"])
        rows.append(row)
    if len(rows) < 3:
        return {"consenting_trials": len(rows), "report": "pending"}
    finished = [r for r in rows if r["completed"] == "yes"]
    ratings = [int(r["explanation"]) for r in rows if r["explanation"] != "na"]
    return {
        "consenting_trials": len(rows),
        "completed": len(finished),
        "unassisted_completions": sum(int(r["hints"]) == 0 for r in finished),
        "noticed_wrong_date": sum(r["noticed"] == "yes" for r in rows),
        "completed_seconds_median": median(int(r["seconds"]) for r in finished)
        if finished
        else None,
        "actions_median": median(int(r["actions"]) for r in rows),
        "hints_total": sum(int(r["hints"]) for r in rows),
        "confidence_median": median(int(r["confidence"]) for r in rows),
        "explanation": {
            "rated": len(ratings),
            "median": median(ratings) if ratings else None,
        },
        **{
            key: dict(Counter(r[key] for r in rows))
            for key in ("problem", "reuse", "barrier")
        },
    }


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    group = parser.add_mutually_exclusive_group(required=True)
    group.add_argument(
        "--blank", action="store_true", help="Print only the blank CSV header."
    )
    group.add_argument("--input", type=Path, help="Local private CSV from the study.")
    options = parser.parse_args()
    if options.blank:
        print(HEADER)
        return
    try:
        with options.input.open(encoding="utf-8-sig", newline="") as stream:
            report = summarize(stream)
    except (OSError, csv.Error, UnicodeError):
        parser.error(
            "Cannot read the local study file. Check permissions and CSV format."
        )
    except ValueError as error:
        parser.error(str(error))
    print(json.dumps(report, indent=2, sort_keys=True))


if __name__ == "__main__":
    main()
