"""Runtime-only half of one supervised, offline Render account window."""

import json
import logging
import os
import re
import sqlite3
import stat
import time
from pathlib import Path

from app import postgres, provider
from app.domain import require

SECRET = Path("/etc/secrets/desk-access.json")
MAX_SECONDS = 3600
ROLE = re.compile(r"mudhost_[0-9a-f]{16}")
REVISION = re.compile(r"[0-9a-f]{40}")
PROJECT = re.compile(r"[a-z][a-z0-9-]{4,80}")


def read(env, host):
    """A missing or expired mount is closed. Malformed or mixed modes fail boot."""
    try:
        SECRET.lstat()
    except FileNotFoundError:
        return None
    try:
        require("DESK_WINDOW" not in env)
        require(not any(k.startswith(("PG", "NEON_")) for k in env))
        path = SECRET.resolve(strict=True)
        require(path.is_relative_to(SECRET.parent) and path.is_file())
        with os.fdopen(
            os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb"
        ) as f:
            info = os.fstat(f.fileno())
            require(stat.S_ISREG(info.st_mode) and 0 < info.st_size <= 16384)
            data = provider.strict(f.read(16385).decode("utf-8"))
        require(data.keys() == {"host", "revision", "project", "expires", "profile"})
        require(data["host"] == host and PROJECT.fullmatch(data["project"]))
        require(REVISION.fullmatch(data["revision"]))
        require(data["revision"] == env.get("RENDER_GIT_COMMIT"))
        require(
            type(data["expires"]) is int
            and 0 < data["expires"] <= time.time() + MAX_SECONDS
        )
        profile = data["profile"]
        require(
            type(profile) is dict
            and profile.keys() == {"host", "port", "user", "password", "dbname"}
        )
        require(
            ROLE.fullmatch(profile["user"])
            and postgres.IDENT.fullmatch(profile["dbname"])
        )
        require(
            type(profile["password"]) is str and 16 <= len(profile["password"]) <= 1024
        )
        require(
            postgres.HOST.fullmatch(profile["host"])
            and "-pooler." not in profile["host"]
        )
        require(type(profile["port"]) is int and profile["port"] == 5432)
        return data if data["expires"] > time.time() else None
    except (OSError, RuntimeError, ValueError, TypeError, KeyError):
        raise ValueError("Invalid private desk file.") from None


class WindowStore(postgres.Postgres):
    """No operator profile, no credit access and only the selected pair of users."""

    def __init__(self, path, grant, schema=postgres.SCHEMA):
        self._role = grant["profile"]["user"]
        require(ROLE.fullmatch(self._role))
        self.hosted_until = grant["expires"]
        self.hosted_origin = "https://" + grant["host"]
        self._project = grant["project"]
        super().__init__(path, schema)

    @property
    def login_role(self):
        return self._role

    def permitted(self, user):
        return (
            time.time() < self.hosted_until
            and user.unit == "sample"
            and user.handle == self._role[8:] + user.role
            and user.generation == 1
        )

    def _verify_connection(self, conn):
        super()._verify_connection(conn)
        allowed = conn.execute(
            """SELECT current_setting('neon.project_id',true)=%s
                  AND session_user=current_user AND NOT rolinherit
                  AND extract(epoch FROM rolvaliduntil)=%s AND rolvaliduntil>clock_timestamp()
                  AND NOT has_table_privilege(current_user,%s,'SELECT')
                  AND NOT has_column_privilege(current_user,%s,'attempts','UPDATE')
                  AND NOT has_table_privilege(current_user,%s,'INSERT')
                  AND NOT EXISTS (SELECT 1 FROM pg_auth_members WHERE member=pg_roles.oid)
               FROM pg_catalog.pg_roles WHERE rolname=current_user""",
            (
                self._project,
                self.hosted_until,
                self.schema + ".pilot_pools",
                self.schema + ".pilot_members",
                self.schema + ".reply_audio",
            ),
        ).fetchone()
        if allowed != (True,):
            raise sqlite3.DatabaseError("Invalid supervised storage grant.")


def connect(folder, grant):
    # Render's read-only mount need not be mode 0600. Copy only the short-lived
    # runtime fields to an exclusive file in this process's private temp directory.
    require(folder.stat().st_mode & 0o077 == 0)
    path = folder / "runtime.json"
    with open(path, "x", opener=lambda name, flags: os.open(name, flags, 0o600)) as f:
        json.dump(grant["profile"], f)
    logging.getLogger("psycopg.pool").setLevel(logging.CRITICAL)
    store = WindowStore(path, grant)
    try:
        with store.transaction() as db:
            users = db.execute(
                "SELECT handle,role,unit,generation,expires,credential IS NOT NULL FROM accounts"
            ).fetchall()
            require(
                len(users) == 2
                and set(users)
                == {
                    (
                        store.login_role[8:] + role,
                        role,
                        "sample",
                        1,
                        grant["expires"],
                        True,
                    )
                    for role in ("student", "staff")
                }
            )
            require(db.execute("SELECT count(*) FROM desks").fetchone() == (0,))
        return store
    except (ValueError, TypeError, OSError, sqlite3.Error):
        store.close()
        raise ValueError("Check the private desk database grant.") from None
