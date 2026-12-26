"""Atomic SQLite backup and integrity check helper for local Pending Desk data."""

import argparse
import os
import sqlite3
import tempfile
from contextlib import closing
from pathlib import Path

EXPECTED_SCHEMA = 1


def backup_sqlite(source: Path, dest: Path) -> dict:
    if not source.exists():
        raise FileNotFoundError(f"Task database not found: {source}")
    dest.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
    if dest.exists():
        raise FileExistsError("Choose an unused backup name")
    with tempfile.TemporaryDirectory(dir=dest.parent) as holder:
        tmp = Path(holder) / "snapshot"
        summary = _snapshot(source, tmp)
        os.link(tmp, dest)
        return summary


def _snapshot(source, dest):
    with closing(
        sqlite3.connect(source.resolve().as_uri() + "?mode=ro", uri=True)
    ) as src_db:
        version = src_db.execute("PRAGMA user_version").fetchone()[0]
        if version > EXPECTED_SCHEMA:
            raise RuntimeError(f"Unsupported schema version: {version}")
        check = src_db.execute("PRAGMA integrity_check").fetchone()[0]
        if check != "ok":
            raise RuntimeError(f"Source integrity check failed: {check}")
        with closing(sqlite3.connect(dest)) as dst_db:
            src_db.backup(dst_db)
            dst_check = dst_db.execute("PRAGMA integrity_check").fetchone()[0]
            if dst_check != "ok":
                raise RuntimeError(f"Backup integrity check failed: {dst_check}")
            rows = dst_db.execute(
                "SELECT count(*) FROM sqlite_master WHERE type='table' AND name='desks'"
            ).fetchone()[0]
            count = (
                dst_db.execute("SELECT count(*) FROM desks").fetchone()[0]
                if rows
                else 0
            )
    os.chmod(dest, 0o600)
    return {"schema_version": version, "integrity": "ok", "desk_rows": count}


def main():
    parser = argparse.ArgumentParser(
        description="Back up the local Mudichachu SQLite desk."
    )
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    result = backup_sqlite(args.source, args.destination)
    print(result)


if __name__ == "__main__":
    main()
