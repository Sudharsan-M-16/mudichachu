"""Local operator only. Open or retire one isolated, time-limited Neon exercise.

No uploader, Render API, permanent login handoff or production data import.
"""

import argparse
import datetime as dt
import json
import logging
import os
import secrets
import sqlite3
import time
from pathlib import Path

from app import accounts, postgres, tasks
from app.domain import require
from scripts import postgres_store, render_host, render_neon


def verified_project(db):
    require(db.conn.pgconn.ssl_in_use)
    return db.execute("SELECT current_setting('neon.project_id',true)").fetchone()[0]


def write(path, text):
    with open(path, "x", opener=lambda p, f: os.open(p, f, 0o600)) as stream:
        stream.write(text)
        stream.flush()
        os.fsync(stream.fileno())


def outside(directory):
    require(not directory.is_symlink())
    require(not directory.resolve().is_relative_to(Path(__file__).resolve().parents[1]))
    require(not any((p / ".git").exists() for p in directory.resolve().parents))


def permissions(conn, schema, role, *, remove=False):
    from psycopg import sql

    # No membership in the persistent login, no grant tables or guest uploads.
    rules = [
        "USAGE ON SCHEMA {}",
        "SELECT ON {}.accounts, {}.desk_schema",
        "SELECT,INSERT,UPDATE,DELETE ON {}.desks, {}.request_rates",
        "SELECT,DELETE ON {}.reply_audio",
        "EXECUTE ON FUNCTION {}.purge_expired()",
    ]
    verb, target = ("REVOKE ", " FROM ") if remove else ("GRANT ", " TO ")
    for rule in reversed(rules) if remove else rules:
        names = [sql.Identifier(schema)] * rule.count("{}")
        conn.execute(
            sql.SQL(verb + rule + target + "{}").format(*names, sql.Identifier(role))
        )


def prepare(admin, directory, host, revision, project):
    from psycopg import sql

    outside(directory)
    require(admin.operator and not directory.exists())
    require(
        render_host.HOST.fullmatch(host) and render_neon.REVISION.fullmatch(revision)
    )
    require(render_neon.PROJECT.fullmatch(project))
    conf = postgres.settings(admin.path)
    require(conf["host"] == "127.0.0.1" or conf["port"] == 5432)
    fields = {k: conf[k] for k in ("host", "port", "dbname")}
    if conf["host"] == "127.0.0.1":
        # Local test fixture only. Render rejects both local addresses and CA overrides.
        fields["sslrootcert"] = conf["sslrootcert"]
    tag = secrets.token_hex(8)
    role = "mudhost_" + tag
    expires = int(time.time()) + render_neon.MAX_SECONDS
    deadline = dt.datetime.fromtimestamp(expires, dt.UTC)
    keys = {r: secrets.token_urlsafe(32) for r in ("student", "staff")}
    with admin.transaction(write=True) as db:
        require(verified_project(db) == project)
        for table in (
            "accounts",
            "desks",
            "reply_openings",
            "reply_audio",
            "pilot_pools",
            "pilot_members",
        ):
            require(not db.execute("SELECT 1 FROM " + table + " LIMIT 1").fetchone())
        require(
            not db.execute(
                "SELECT 1 FROM pg_roles WHERE rolname ~ '^mudhost_[a-f0-9]{16}$'"
            ).fetchone()
        )
        directory.mkdir(mode=0o700)
        require(directory.stat().st_mode & 0o077 == 0)
        secret = postgres_store.private_login(db.conn, role)
        db.conn.execute(
            sql.SQL("ALTER ROLE {} CONNECTION LIMIT 8 VALID UNTIL {}").format(
                sql.Identifier(role), sql.Literal(deadline.isoformat())
            )
        )
        permissions(db.conn, admin.schema, role)
        owners = {}
        for name, key in keys.items():
            accounts.provision(
                db, tag + name, name, "sample", tasks.identity(key), expires
            )
            owners[name] = db.execute(
                "SELECT owner FROM accounts WHERE handle=?", (tag + name,)
            ).fetchone()[0]
            write(directory / (name + ".key"), key + "\n")
        meta = {
            "host": host,
            "project": project,
            "revision": revision,
            "expires": expires,
        }
        write(
            directory / "retire.json",
            json.dumps(meta | {"owners": owners, "role": role}),
        )
        write(
            directory / "desk-access.json.pending",
            json.dumps(
                meta | {"profile": fields | {"user": role, "password": secret}},
                separators=(",", ":"),
            ),
        )
    # Leave a pending file to reconcile manually if COMMIT isn't confirmed.
    os.link(directory / "desk-access.json.pending", directory / "desk-access.json")
    (directory / "desk-access.json.pending").unlink()
    return deadline


def close(admin, directory, project):
    from psycopg import sql

    outside(directory)
    require(admin.operator and directory.stat().st_mode & 0o077 == 0)
    require(directory.stat().st_uid == os.getuid())
    meta = json.loads(postgres.private_read(directory / "retire.json"))
    role = meta["role"]
    require(meta["project"] == project and render_neon.ROLE.fullmatch(role))
    require(
        set(meta["owners"]) == {"student", "staff"}
        and len(set(meta["owners"].values())) == 2
    )
    with admin.transaction(write=True) as db:
        require(verified_project(db) == project)
        # Verify the exact generated account identities before touching either.
        for name, owner in meta["owners"].items():
            record = db.execute(
                "SELECT handle,role,unit FROM accounts WHERE owner=? FOR UPDATE",
                (owner,),
            ).fetchone()
            require(record == (role[8:] + name, name, "sample"))
        saved = db.execute(
            "SELECT extract(epoch FROM rolvaliduntil),rolsuper,rolcreaterole,rolcreatedb FROM pg_roles WHERE rolname=?",
            (role,),
        ).fetchone()
        require(saved == (meta["expires"], False, False, False))
        db.conn.execute(sql.SQL("ALTER ROLE {} NOLOGIN").format(sql.Identifier(role)))
        permissions(db.conn, admin.schema, role, remove=True)
        for owner in meta["owners"].values():
            db.execute("DELETE FROM desks WHERE owner=?", (owner,))
            require(
                db.execute("DELETE FROM accounts WHERE owner=?", (owner,)).rowcount == 1
            )
        db.conn.execute(sql.SQL("DROP ROLE {}").format(sql.Identifier(role)))
    with admin.transaction() as db:
        require(verified_project(db) == project)
        require(
            not db.execute("SELECT 1 FROM pg_roles WHERE rolname=?", (role,)).fetchone()
        )
        for owner in meta["owners"].values():
            require(
                not db.execute(
                    "SELECT 1 FROM accounts WHERE owner=?", (owner,)
                ).fetchone()
            )
    for file in (
        "student.key",
        "staff.key",
        "desk-access.json",
        "desk-access.json.pending",
    ):
        (directory / file).unlink(missing_ok=True)
    write(directory / "closed", "Temporary login and account removal verified.\n")


def main():
    import psycopg

    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("action", choices=("prepare", "close"))
    parser.add_argument("--admin", type=Path, required=True)
    parser.add_argument("--directory", type=Path, required=True)
    parser.add_argument("--project", required=True)
    parser.add_argument("--host")
    parser.add_argument("--revision")
    args = parser.parse_args()
    os.umask(0o077)
    logging.getLogger("psycopg.pool").setLevel(logging.CRITICAL)
    admin = postgres.Postgres(args.admin, operator=True)
    try:
        require(postgres.settings(args.admin)["host"] != "127.0.0.1")
        if args.action == "prepare":
            until = prepare(
                admin, args.directory, args.host, args.revision, args.project
            )
            print("Prepared one private access file. Expires", until.isoformat())
        else:
            close(admin, args.directory, args.project)
            print("Temporary database login and both accounts removed.")
    except (
        OSError,
        ValueError,
        KeyError,
        TypeError,
        RuntimeError,
        sqlite3.Error,
        psycopg.Error,
    ):
        raise SystemExit(
            "Operation stopped. Check the target, approvals and private recovery state. Do not retry an uncertain commit."
        ) from None
    finally:
        admin.close()


if __name__ == "__main__":
    main()
