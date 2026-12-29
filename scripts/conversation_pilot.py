"""Private operator tools for a single approved, fictional browser conversation.

The service cannot allocate a grant. Keep the SDK tarball outside web and dist.
"""

import argparse
import getpass
import hashlib
import io
import json
import os
import re
import stat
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


def workspace_key():
    """Read a single literal assignment in this process only. Never source a shell."""
    folder = Path.home() / ".config" / "mudichachu"
    try:
        directory = os.open(folder, os.O_RDONLY | os.O_NOFOLLOW | os.O_DIRECTORY)
        try:
            parent = os.fstat(directory)
            require(parent.st_uid == os.getuid() and not parent.st_mode & 0o077)
            fd = os.open(
                "voice-agents.env",
                os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK,
                dir_fd=directory,
            )
        finally:
            os.close(directory)
        try:
            info = os.fstat(fd)
            require(
                stat.S_ISREG(info.st_mode)
                and stat.S_IMODE(info.st_mode) == 0o600
                and info.st_uid == os.getuid()
                and info.st_nlink == 1
                and 0 < info.st_size <= 4096
            )
            raw = os.read(fd, 4097)
            require(len(raw) == info.st_size)
        finally:
            os.close(fd)
        match = re.fullmatch(
            rb"""SARVAM_API_KEY=(['"]?)([A-Za-z0-9._~+/=-]+)\1(?:\r?\n)?""", raw
        )
        require(match)
        return match[2].decode("ascii")
    except (ValueError, OSError):
        raise ValueError("Voice Agents credential unavailable") from None


def check_local():
    """No approval, grant creation, authentication request or upstream traffic."""
    require(os.getenv("MUDICHACHU_MODE") == "offline" and "SARVAM_API_KEY" not in os.environ)
    provider.check_base_ledger(provider.LEDGER)
    require(not os.path.lexists(provider.LEDGER.with_suffix(".voice-agent.json")))
    workspace_key()


def deployment():
    """Check operator settings locally. This cannot establish provider ownership."""
    # V5 has native KB, language, voicemail and end-interaction features.
    # No transfer, external action or upstream tool request is permitted.
    require(
        os.getenv("MUDICHACHU_AGENT_POLICY")
        == "committed-v5-reviewed-60s-no-external-actions"
    )
    require(os.getenv("MUDICHACHU_AGENT_VERSION") == "5")
    spec = voice_agent.Deployment(
        os.getenv("MUDICHACHU_AGENT_ORG", ""),
        os.getenv("MUDICHACHU_AGENT_WORKSPACE", ""),
        os.getenv("MUDICHACHU_AGENT_APP", ""),
        5,
        os.getenv("MUDICHACHU_AGENT_ENDPOINT", ""),
    )
    # The published telephony and speech examples are not browser sessions.
    require(not spec.endpoint.startswith((
        "wss://apps.sarvam.ai/api/app-runtime/channels/smartflo/",
        "wss://apps.sarvam.ai/api/app-runtime/channels/intalk",
        "wss://api.sarvam.ai/text-to-speech/",
        "wss://api.sarvam.ai/speech-to-text",
    )))
    return spec


def configuration():
    provider.check_pilot(
        provider.LEDGER, "MUDICHACHU_VOICE_GRANT", live_voice.Conversation.label
    )
    require(os.getenv("MUDICHACHU_WORKSPACE") == "accounts")
    require(
        os.getenv("MUDICHACHU_ORIGIN", "http://127.0.0.1:8000")
        == "http://127.0.0.1:8000"
    )
    return Path(os.environ["MUDICHACHU_DB"]), deployment()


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
    require("SARVAM_API_KEY" not in os.environ)
    pilot = live_voice.Conversation(workspace_key(), spec)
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
    parser.add_argument(
        "action", choices=("check-sdk", "check-local", "check-target", "prepare", "serve")
    )
    parser.add_argument("--index", type=int)
    parser.add_argument("--revision", type=int)
    args = parser.parse_args()
    if args.action == "check-target":
        try:
            deployment()
        except ValueError:
            parser.error("Check V5 settings and the provider-confirmed unsigned browser endpoint.")
        print("V5 target syntax checked offline. No provider verification, credential read or grant.")
        return
    audio = modules()
    if args.action == "check-sdk":
        print("Sarvam 0.0.42 browser audio and worklet verified offline.")
    elif args.action == "check-local":
        from websockets import __version__

        require(__version__ == "17.4")
        check_local()
        print("Local SDK, dedicated key file and unused allowance checked. No remote authentication or call.")
    elif args.action == "prepare":
        check_local()
        prepare(args.index, args.revision)
    else:
        serve(audio)


if __name__ == "__main__":
    main()
