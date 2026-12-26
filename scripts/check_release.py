"""Check the Git index for known private paths and common credential formats."""

import re
import subprocess
import sys
from pathlib import PurePosixPath

credential = re.compile(
    rb"(?i)(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|"
    rb"(?:AKIA|ASIA)[0-9A-Z]{16}|sk-[a-zA-Z0-9_-]{32,}|gh[pousr]_[a-z0-9]{30,}|github_pat_[a-z0-9_]{40,}|"
    rb"(?:sarvam_api_key|api-subscription-key|authorization)[\"']?\s*[:=]\s*[\"']?(?:bearer )?[a-z0-9_./+~-]{16,})"
)
files = subprocess.check_output(["git", "ls-files", "-z"]).split(b"\0")[:-1]
for raw in files:
    name = raw.decode()
    path = PurePosixPath(name.lower())
    if (
        path.name.startswith((".env", "build.md", "build ("))
        or path.name
        in {
            "mudichachu-final-plan.md",
            "mudichachu-win-plan.md",
            "calls.json",
            "calls.lock",
            "calls.tmp",
        }
        or set(path.parts) & {".local", ".playwright-cli", "private"}
        or path.suffix
        in {
            ".db",
            ".sqlite",
            ".sqlite3",
            ".sqlite3-wal",
            ".sqlite3-shm",
            ".pem",
            ".key",
            ".wav",
            ".mp3",
            ".webm",
            ".mkv",
            ".mp4",
            ".m4a",
            ".log",
        }
        or credential.search(subprocess.check_output(["git", "show", ":" + name]))
    ):
        sys.exit(
            "Review restricted path or possible credential in index. No contents printed."
        )
print(
    f"Checked {len(files)} indexed files for restricted paths and credential patterns."
)
