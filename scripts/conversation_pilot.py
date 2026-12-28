"""Private operator tools for a single approved, fictional browser conversation.

The service cannot allocate a grant. Keep the SDK tarball outside web and dist.
"""

import argparse
import getpass
import hashlib
import io
import json
import os
import tarfile
from pathlib import Path

from app import accounts, live_voice, provider, voice_agent
from app.domain import require

ARCHIVE = Path(".local/voice-agents-sdk-0.0.42.tgz")
ARCHIVE_HASH = "6ab31c7aad1d22678b5ee61dc77f64134656861a6aecec28cf356a69081547a9"
MODULE_HASH = "b1cd67205dff9b9c09d7170ae58c44285eb924a27cb0352f638a970a31178df1"


def modules(path=ARCHIVE):
    # No install, package scripts, dynamic CDN or general archive extraction.
    with path.open("rb") as stream:
        blob = stream.read(200001)
    require(hashlib.sha256(blob).hexdigest() == ARCHIVE_HASH)
    with tarfile.open(mode="r:gz", fileobj=io.BytesIO(blob)) as source:
        member = source.getmember("package/dist/interfaces/browser.js")
        require(member.isfile())
        code = source.extractfile(member).read()
    require(hashlib.sha256(code).hexdigest() == MODULE_HASH)
    # Serve the SDK's own processor as a same-origin module instead of widening CSP for blob/data.
    capture = code.split(b"const code = `", 1)[1].split(b"`;", 1)[0]
    require(b"registerProcessor('capture', Capture)" in capture)
    return {"sdk.js": code, "capture.js": capture}


def configuration():
    provider.check_pilot(
        provider.LEDGER, "MUDICHACHU_VOICE_GRANT", live_voice.Conversation.label
    )
    require(os.getenv("MUDICHACHU_WORKSPACE") == "accounts")
    require(
        os.getenv("MUDICHACHU_AGENT_POLICY") == "committed-v5-reviewed-60s-no-tools"
    )
    require(os.getenv("MUDICHACHU_AGENT_VERSION") == "5")
    require(
        os.getenv("MUDICHACHU_ORIGIN", "http://127.0.0.1:8000")
        == "http://127.0.0.1:8000"
    )
    return Path(os.environ["MUDICHACHU_DB"]), voice_agent.Deployment(
        os.environ["MUDICHACHU_AGENT_ORG"],
        os.environ["MUDICHACHU_AGENT_WORKSPACE"],
        os.environ["MUDICHACHU_AGENT_APP"],
        5,
        os.environ["MUDICHACHU_AGENT_ENDPOINT"],
    )


def prepare(index, version):
    path, spec = configuration()
    actor = accounts.lookup(
        path, getpass.getpass("Fictional student's local access key: ")
    )
    require(actor)
    review = live_voice.snapshot(path, actor, index, version)
    print(json.dumps(review.variables, indent=2, ensure_ascii=False))
    require(
        input(
            "Confirm owner approval, committed V5, 60 s provider limit, one promotional session and fictional context. Type ONE: "
        )
        == "ONE"
    )
    require(live_voice.snapshot(path, actor, index, version) == review)
    live_voice.approve(provider.LEDGER, spec, actor, review)
    print("One task bound for 15 minutes. No provider request made.")


def serve(audio):
    import uvicorn
    from websockets import __version__

    from app.main import create

    require(__version__ == "17.4")
    path, spec = configuration()
    pilot = live_voice.Conversation(os.environ["SARVAM_API_KEY"], spec)
    require(pilot.counts() == {"sign": 0, "socket": 0})
    pilot.modules = audio
    app = create(task_path=path, accounts=True, voice_provider=pilot)
    uvicorn.run(
        app,
        host="127.0.0.1",
        port=8000,
        access_log=False,
        proxy_headers=False,
        ws="websockets-sansio",
        ws_max_size=2048,
        ws_max_queue=4,
        ws_per_message_deflate=False,
    )


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("check-sdk", "prepare", "serve"))
    parser.add_argument("--index", type=int)
    parser.add_argument("--revision", type=int)
    args = parser.parse_args()
    audio = modules()
    if args.action == "check-sdk":
        print("Sarvam 0.0.42 browser audio and worklet verified offline.")
    elif args.action == "prepare":
        prepare(args.index, args.revision)
    else:
        serve(audio)


if __name__ == "__main__":
    main()
