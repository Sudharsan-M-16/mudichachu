"""Scan the Git index, optionally also reachable blobs and the Pages output.

These are bounded pattern and path checks, not a guarantee that text is safe.
Manually inspect changed content and images before publishing them.
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path, PurePosixPath

credential = re.compile(
    rb"(?i)(?:-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----|"
    rb'"seed"\s*:\s*"[a-z0-9_-]{43}"|'
    rb"\bnpg_[a-z0-9_-]{12,}|postgres(?:ql)?://[^\s/:@]+:[^\s/@]+@|"
    rb"(?:AKIA|ASIA)[0-9A-Z]{16}|sk-[a-zA-Z0-9_-]{32,}|gh[pousr]_[a-z0-9]{30,}|github_pat_[a-z0-9_]{40,}|"
    rb"(?:sarvam_api_key|api-subscription-key|authorization|access[_-]?key)[\"']?\s*[:=]\s*[\"']?(?:bearer )?[a-z0-9_./+~-]{16,})"
)
PRIVATE_TYPES = re.compile(
    r"\.(?:db|sqlite3?)(?:-wal|-shm|-journal)?$|"
    r"\.(?:pem|key|wav|mp3|webm|mkv|mp4|m4[av]|ogg|flac|mov|log|ndjson|bak|zip)$"
)
PUBLIC_TYPES = {".html", ".css", ".mjs", ".png", ".webp", ".svg", ".woff2", ".txt"}


def restricted(name):
    path = PurePosixPath(name.lower())
    return bool(
        path.name.startswith(
            (
                ".env",
                "build.md",
                "build (",
                "calls.",
                "neon-admin.json",
                "neon-runtime.json",
                "desk-access.json",
                "retire.json",
            )
        )
        or path.name.endswith(".json.pending")
        or path.name
        in {
            "mudichachu-final-plan.md",
            "mudichachu-win-plan.md",
            "office.json",
            "shared-key",
            "render-window.txt",
        }
        or set(path.parts)
        & {".local", ".neon", ".playwright-cli", "private", "invitations"}
        or PRIVATE_TYPES.search(path.name)
    )


def check_blob(blob):
    database_profile = (
        b'"dbname"' in blob
        and b'"password"' in blob
        and re.search(rb'"password"\s*:\s*"[^"]+"', blob)
        and re.search(rb'"dbname"\s*:\s*"[^"]+"', blob)
    )
    if credential.search(blob) or database_profile:
        sys.exit("Review possible credential. No contents printed.")


def git(*args):
    return subprocess.check_output(["git", *args], timeout=20)


def index():
    names = git("ls-files", "-z").split(b"\0")[:-1]
    for raw in names:
        name = raw.decode()
        if restricted(name):
            sys.exit("Review restricted path in index. No contents printed.")
        check_blob(git("show", ":" + name))
    print(
        f"Checked {len(names)} indexed files for restricted paths and credential patterns."
    )


def history():
    count = 0
    for line in git("rev-list", "--objects", "HEAD").splitlines():
        obj, _, _ = line.partition(b" ")
        if git("cat-file", "-t", obj).strip() == b"blob":
            check_blob(git("cat-file", "blob", obj))
            count += 1
    print(f"Checked {count} reachable Git blobs for credential patterns.")


def pages():
    root = Path("dist/mudichachu")
    if not (root / "index.html").is_file() or root.resolve() != root.absolute():
        sys.exit("Build the Pages site into a local, unlinked directory first.")
    count = 0
    for asset in root.rglob("*"):
        if asset.is_symlink():
            sys.exit("Unexpected symlink in Pages artifact.")
        if asset.is_dir():
            continue
        if restricted(asset.as_posix()) or asset.suffix not in PUBLIC_TYPES:
            sys.exit("Review restricted Pages file.")
        data = asset.read_bytes()
        check_blob(data)
        if asset.suffix in {".html", ".css", ".mjs"}:
            for ref in re.findall(
                r"""(?:href="|src="|url\(|from ['"])([^"')]+)""", data.decode()
            ):
                if ref.startswith(("#", "https://", "data:")):
                    continue
                to = (asset.parent / ref.split("#")[0]).resolve()
                if not to.is_relative_to(root.resolve()) or not to.is_file():
                    sys.exit(f"Review local reference in {asset.relative_to(root)}.")
        count += 1
    print(
        f"Checked {count} Pages files for paths, credential patterns and local references."
    )


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--history", action="store_true")
    parser.add_argument("--pages", action="store_true")
    args = parser.parse_args()
    index()
    if args.history:
        history()
    if args.pages:
        pages()
