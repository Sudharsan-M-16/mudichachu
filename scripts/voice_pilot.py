"""Operator-only preparation for one approved Voice Agent question. No agent creation."""

import argparse
import os
from pathlib import Path

from app import provider, voice_agent
from app.domain import require


def deployment():
    provider.check_pilot(provider.LEDGER, "MUDICHACHU_VOICE_GRANT", "one-question")
    require(os.getenv("MUDICHACHU_WORKSPACE") == "accounts")
    require(os.getenv("MUDICHACHU_AGENT_POLICY") == "routing-only-reviewed")
    return voice_agent.Deployment(
        os.environ["MUDICHACHU_AGENT_ORG"],
        os.environ["MUDICHACHU_AGENT_WORKSPACE"],
        os.environ["MUDICHACHU_AGENT_APP"],
        int(os.environ["MUDICHACHU_AGENT_VERSION"]),
        os.environ["MUDICHACHU_AGENT_ENDPOINT"],
    )


def application():
    """Explicit uvicorn factory. The standard local and public modes never call this."""
    from websockets import __version__

    from app.main import create

    require(__version__ == "17.4")
    spec = deployment()
    pilot = voice_agent.Pilot(os.environ["SARVAM_API_KEY"], spec)
    require(pilot.counts() == {"sign": 0, "socket": 0})
    return create(
        accounts=True, task_path=Path(os.environ["MUDICHACHU_DB"]), voice_provider=pilot
    )


def main():
    parser = argparse.ArgumentParser(
        description="Bind one approved fictional question to a student task"
    )
    parser.add_argument("--question", type=Path, required=True)
    parser.add_argument("--student", required=True)
    parser.add_argument("--index", type=int, required=True)
    parser.add_argument("--revision", type=int, required=True)
    args = parser.parse_args()
    spec = deployment()
    require(
        args.question.is_file() and args.question.stat().st_size <= voice_agent.MAX_WAV
    )
    voice_agent.approve(
        provider.LEDGER,
        spec,
        args.student,
        args.index,
        args.revision,
        args.question.read_bytes(),
    )
    print("One voice question bound for 15 minutes. No provider request made.")


if __name__ == "__main__":
    main()
