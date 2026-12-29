"""Local operator entry point. Requires a new, explicit owner grant before use."""

import argparse
import json
import os
from pathlib import Path

from app import dubbing, provider
from app.domain import require


def application():
    """Pass to uvicorn with --factory. Never enabled by the main server."""
    from app.main import create

    replacement = os.getenv("MUDICHACHU_DUB_GRANT") == dubbing.REPLACEMENT_GRANT
    dubbing.authorized(provider.LEDGER, replacement=replacement)
    require(os.getenv("MUDICHACHU_WORKSPACE") == "accounts")
    pilot = dubbing.Pilot(os.environ["SARVAM_API_KEY"], replacement=replacement)
    require(pilot.enabled())
    return create(
        accounts=True, task_path=Path(os.environ["MUDICHACHU_DB"]), dub_provider=pilot
    )


def main():
    parser = argparse.ArgumentParser(
        description="Bind a single, explicitly authorized pickup dub"
    )
    parser.add_argument("--clip", type=Path, required=True)
    parser.add_argument("--transcript", type=Path, required=True)
    action = parser.add_mutually_exclusive_group()
    action.add_argument(
        "--plan-replacement",
        action="store_true",
        help="Read-only local estimate. No grant.",
    )
    action.add_argument(
        "--bind-replacement",
        action="store_true",
        help="Requires separate operator authorization.",
    )
    parser.add_argument("--staff")
    parser.add_argument("--ticket")
    parser.add_argument("--revision", type=int)
    params = parser.parse_args()
    if params.plan_replacement or params.bind_replacement:
        require("SARVAM_API_KEY" not in os.environ)
    if not params.plan_replacement:
        if not (
            params.staff and params.ticket and params.revision and params.revision > 0
        ):
            parser.error("Binding requires --staff, --ticket and a positive --revision")
        dubbing.authorized(provider.LEDGER, replacement=params.bind_replacement)
    require(params.clip.is_file() and params.transcript.is_file())
    require(
        params.clip.stat().st_size <= dubbing.MAX_SOURCE
        and params.transcript.stat().st_size <= 2048
    )
    text = params.transcript.read_text(encoding="utf-8").strip()
    data = params.clip.read_bytes()
    if params.plan_replacement:
        print(json.dumps(dubbing.replacement_plan(provider.LEDGER, text, data)))
        return
    dubbing.approve(
        provider.LEDGER,
        params.staff,
        params.ticket,
        params.revision,
        text,
        data,
        replacement=params.bind_replacement,
    )
    print("One preset Tamil dub bound for 15 minutes. No provider request made.")


if __name__ == "__main__":
    main()
