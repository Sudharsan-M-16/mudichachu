"""Local operator entry point. Requires a new, explicit owner grant before use."""

import argparse
import os
from pathlib import Path

from app import dubbing, provider
from app.domain import require


def application():
    """Pass to uvicorn with --factory. Never enabled by the main server."""
    from app.main import create

    dubbing.authorized(provider.LEDGER)
    require(os.getenv("MUDICHACHU_WORKSPACE") == "accounts")
    pilot = dubbing.Pilot(os.environ["SARVAM_API_KEY"])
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
    parser.add_argument("--staff", required=True)
    parser.add_argument("--ticket", required=True)
    parser.add_argument("--revision", type=int, required=True)
    params = parser.parse_args()
    dubbing.authorized(provider.LEDGER)
    require(params.clip.is_file() and params.transcript.is_file())
    require(
        params.clip.stat().st_size <= dubbing.MAX_SOURCE
        and params.transcript.stat().st_size <= 2048
    )
    dubbing.approve(
        provider.LEDGER,
        params.staff,
        params.ticket,
        params.revision,
        params.transcript.read_text(encoding="utf-8").strip(),
        params.clip.read_bytes(),
    )
    print("One preset Tamil dub bound for 15 minutes. No provider request made.")


if __name__ == "__main__":
    main()
