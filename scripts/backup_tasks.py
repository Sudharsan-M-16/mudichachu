"""Create a private desk snapshot with account access disabled in the copy."""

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
            # An older database must never revive a key revoked after the backup.
            # Work only on the private copy, before it is linked at its final name.
            disabled = 0
            if dst_db.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name='accounts'"
            ).fetchone():
                dst_db.execute("PRAGMA secure_delete=ON")
                with dst_db:
                    # A restore must never revive a bearer session or a recording.
                    if dst_db.execute(
                        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='pilot_pools'"
                    ).fetchone():
                        dst_db.execute("UPDATE pilot_pools SET closed=1")
                    for name in ("reply_openings", "reply_audio"):
                        if dst_db.execute(
                            "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?",
                            (name,),
                        ).fetchone():
                            dst_db.execute("DELETE FROM " + name)
                    disabled = dst_db.execute(
                        "UPDATE accounts SET credential=NULL, expires=0, generation=generation+1"
                        " WHERE credential IS NOT NULL"
                    ).rowcount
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
    return {
        "schema_version": version,
        "integrity": "ok",
        "desk_rows": count,
        "disabled_logins": disabled,
    }


def main():
    parser = argparse.ArgumentParser(
        description="Back up the trusted local SQLite desk. Restored accounts need fresh keys."
    )
    parser.add_argument("source", type=Path)
    parser.add_argument("destination", type=Path)
    args = parser.parse_args()
    result = backup_sqlite(args.source, args.destination)
    print(result)


if __name__ == "__main__":
    main()
