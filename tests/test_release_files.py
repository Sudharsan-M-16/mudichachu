"""Release hygiene for the public repository and the static Pages artifact."""

import json
import subprocess
import sys
from pathlib import Path

import pytest

from scripts import check_release

ROOT = Path(__file__).resolve().parents[1]


def checked(tmp_path, *paths):
    subprocess.run(["git", "init", "-q"], cwd=tmp_path, check=True)
    for name in paths:
        file = tmp_path / name
        file.parent.mkdir(parents=True, exist_ok=True)
        file.write_text("synthetic-only", encoding="utf-8")
    subprocess.run(["git", "add", "--", *paths], cwd=tmp_path, check=True)
    return subprocess.run(
        [sys.executable, str(ROOT / "scripts/check_release.py")],
        cwd=tmp_path,
        check=False,
        timeout=10,
        capture_output=True,
        text=True,
    )


def test_permitted_public_assets(tmp_path):
    assert (
        checked(tmp_path, "docs/STATUS.md", "web/icon.svg", "eval/pilot.md").returncode
        == 0
    )


def test_extension_ledger_and_credentials_are_private(tmp_path):
    for i, name in enumerate(
        [
            "calls.extensions.json",
            "private-backup/desk.db-wal",
            "invitations/tester.txt",
            "launch/record.m4v",
            "copy.sqlite-journal",
            "unrelated/neon-runtime.json",
            "neon-admin.json",
            "neon-runtime.json.pending",
            ".neon/profile",
        ]
    ):
        d = tmp_path / str(i)
        d.mkdir()
        result = checked(d, name)
        assert result.returncode, name
        assert "synthetic-only" not in result.stderr and name not in result.stderr


def test_renamed_postgres_profile_and_url_never_appear_in_diagnostics():
    marker = "synthetic-only"
    for value in (
        "postgresql://" + "example:" + marker + "@database.invalid/desk",
        json.dumps({"dbname": "sample", "password": marker, "user": "example"}),
        "npg_" + "a" * 20,
    ):
        with pytest.raises(SystemExit) as exc:
            check_release.check_blob(value.encode())
        assert marker not in str(exc.value)
