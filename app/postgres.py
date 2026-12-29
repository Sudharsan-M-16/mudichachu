"""Optional authenticated PostgreSQL desk. No dotenv discovery or implicit fallback."""

import hashlib
import json
import os
import re
import sqlite3
import stat
import threading
import time
from contextlib import contextmanager
from pathlib import Path

SCHEMA = "mudichachu"
VERSION = 2
# Binary libpq may use a private OpenSSL build whose default directory does
# not include the distribution's root certificates, including on Ubuntu WSL.
DISTRO_CA = Path("/etc/ssl/certs/ca-certificates.crt")
NAME = re.compile(r"(?:mudichachu|mudtest_[a-f0-9]{10})")
HOST = re.compile(r"ep-[a-z0-9-]+(?:\.[a-z0-9-]+){1,4}\.neon\.tech")
IDENT = re.compile(r"[A-Za-z_][A-Za-z0-9_-]{0,62}")


def private_read(path):
    """Never include filenames, connection strings or driver diagnostics in errors."""
    try:
        with os.fdopen(
            os.open(path, os.O_RDONLY | os.O_NOFOLLOW | os.O_NONBLOCK), "rb"
        ) as f:
            st = os.fstat(f.fileno())
            if (
                stat.S_ISREG(st.st_mode)
                and st.st_uid == os.getuid()
                and not st.st_mode & 0o077
                and st.st_size <= 16384
            ):
                return f.read(16384).decode()
    except (OSError, ValueError, TypeError):
        pass
    raise ValueError("A private owner-only storage profile is required.")


def settings(path):
    try:
        # libpq otherwise accepts routing, startup commands and extra credentials
        # from the operator's shell even when a profile names the correct host.
        if any(
            key in os.environ
            for key in (
                "PGSERVICE",
                "PGSERVICEFILE",
                "PGHOSTADDR",
                "PGOPTIONS",
                "PGSSLCERT",
                "PGSSLKEY",
                "PGPASSFILE",
                "PGSSLNEGOTIATION",
            )
        ):
            raise ValueError
        obj = json.loads(private_read(path))
        local = obj["host"] == "127.0.0.1"
        fields = {"host", "port", "dbname", "user", "password"}
        if (
            set(obj) == (fields | {"sslrootcert"} if local else fields)
            and IDENT.fullmatch(obj["user"])
            and IDENT.fullmatch(obj["dbname"])
            and type(obj["port"]) is int
            and 0 < obj["port"] < 65536
            and isinstance(obj["password"], str)
            and 16 <= len(obj["password"]) <= 1024
            and "\x00" not in obj["password"]
            and (
                (
                    local
                    and Path(obj["sslrootcert"]).is_absolute()
                    and Path(obj["sslrootcert"]).is_file()
                )
                or (
                    HOST.fullmatch(obj["host"])
                    and "-pooler." not in obj["host"]
                    and obj["port"] == 5432
                )
            )
        ):
            return dict(
                obj,
                sslmode="verify-full",
                sslrootcert=obj.get(
                    "sslrootcert", str(DISTRO_CA) if DISTRO_CA.is_file() else "system"
                ),
                connect_timeout=8,
                application_name="mudichachu",
                prepare_threshold=None,
                client_encoding="UTF8",
            )
    except (OSError, ValueError, KeyError, TypeError):
        pass
    raise ValueError("Invalid PostgreSQL profile.")


def target(path):
    if isinstance(path, (str, Path)) and str(path).lower().startswith(
        ("postgres:", "postgresql:")
    ):
        raise ValueError("Use a private PostgreSQL profile instead of a database URL.")
    return path if isinstance(path, Postgres) else Path(path)


class Transaction:
    """Adapter for the domain's fixed, parameterized statements."""

    def __init__(self, conn):
        self.conn = conn

    def execute(self, sql, params=()):
        return self.conn.execute(sql.replace("?", "%s"), params or None)

    def executemany(self, sql, rows):
        with self.conn.cursor() as c:
            c.executemany(sql.replace("?", "%s"), rows)


class Postgres:
    """A small bounded pool per process. The app never holds a migration login."""

    hosted_until = None
    hosted_origin = None

    @property
    def login_role(self):
        return self.schema + "_app"

    def __init__(self, path, schema=SCHEMA, *, operator=False):
        if not NAME.fullmatch(schema):
            raise ValueError("Invalid storage namespace.")
        self.path = Path(path)
        self.schema = schema
        self.operator = operator
        if not operator and settings(self.path)["user"] != self.login_role:
            raise ValueError("Use the restricted application role.")
        self._pool = None
        self._lock = threading.Lock()

    def _verify_connection(self, conn):
        # Check the TLS connection actually used by libpq, including when a
        # provider terminates TLS at its proxy, and the role at the server.
        if not conn.pgconn.ssl_in_use:
            raise sqlite3.DatabaseError("Verified TLS is required.")
        conn.execute(
            """SELECT set_config('search_path',%s,false),
                      set_config('lock_timeout','4s',false),
                      set_config('statement_timeout','8s',false)""",
            ("pg_catalog," + self.schema + ",pg_temp",),
        )
        if self.operator:
            return
        allowed = conn.execute(
            """SELECT current_user=%s AND NOT rolsuper AND NOT rolbypassrls
                   AND NOT rolcreaterole AND NOT rolcreatedb
                   AND pg_catalog.row_security_active(%s::regclass)
                   AND pg_catalog.row_security_active(%s::regclass)
                   AND NOT pg_catalog.has_schema_privilege(current_user,%s,'CREATE')
                   AND NOT pg_catalog.has_table_privilege(current_user,%s,'INSERT,UPDATE,DELETE,TRUNCATE')
                   FROM pg_catalog.pg_roles WHERE rolname=current_user""",
            (
                self.login_role,
                self.schema + ".desks",
                self.schema + ".reply_audio",
                self.schema,
                self.schema + ".accounts",
            ),
        ).fetchone()
        if allowed != (True,):
            raise sqlite3.DatabaseError("Restricted database access required.")

    @staticmethod
    def _check_idle(conn):
        # Do not pay for an extra inter-region ping before every query.
        # Connections idle long enough for a cutoff get a fresh probe.
        from psycopg_pool import ConnectionPool

        if time.monotonic() - getattr(conn, "_desk_last_used", time.monotonic()) > 15:
            ConnectionPool.check_connection(conn)

    def pool(self):
        from psycopg_pool import ConnectionPool

        with self._lock:
            if self._pool is None:
                # Validate the exact data supplied to the driver, including after
                # a pool restart or a profile replacement between init and use.
                try:
                    conf = settings(self.path)
                except ValueError:
                    raise sqlite3.DatabaseError(
                        "Unavailable storage profile."
                    ) from None
                if not self.operator and conf["user"] != self.login_role:
                    raise sqlite3.DatabaseError("Restricted profile required.")
                self._pool = ConnectionPool(
                    kwargs=dict(conf, autocommit=True),
                    min_size=0,
                    max_size=4,
                    timeout=10,
                    max_waiting=12,
                    max_idle=45,
                    reconnect_timeout=10,
                    configure=self._verify_connection,
                    check=self._check_idle,
                    open=True,
                    name="desk",
                )
            return self._pool

    def close(self):
        with self._lock:
            if self._pool is not None:
                self._pool.close()
                self._pool = None

    @contextmanager
    def _connection(self):
        import psycopg
        from psycopg_pool import PoolClosed, PoolTimeout, TooManyRequests

        try:
            with self.pool().connection() as conn:
                yield conn
                conn._desk_last_used = time.monotonic()
            return
        except psycopg.IntegrityError:
            error = sqlite3.IntegrityError("Storage constraint violation.")
        except (psycopg.Error, PoolClosed, PoolTimeout, TooManyRequests):
            error = sqlite3.DatabaseError("PostgreSQL storage unavailable.")
        raise error

    def active(self, account):
        # One fresh, standalone SELECT. No cached grant or task data.
        with self._connection() as conn:
            return account.active(Transaction(conn))

    def _start(self, conn, write, actor=None, link=""):
        if not write:
            conn.execute("SET TRANSACTION ISOLATION LEVEL REPEATABLE READ READ ONLY")
        conn.execute(
            """SELECT set_config('mud.actor',%s,true),set_config('mud.generation',%s,true),
                      set_config('mud.link',%s,true)""",
            (getattr(actor, "owner", ""), str(getattr(actor, "generation", 0)), link),
        )
        if write:
            # Preserve order even when pipelined. The next statement gets a
            # fresh snapshot after the previous writer commits.
            key = int.from_bytes(
                hashlib.sha256(self.schema.encode()).digest()[:4], signed=True
            )
            conn.execute("SELECT pg_advisory_xact_lock(138132,%s::int)", (key,))
        return conn.execute(
            "SELECT version, purge_expired() FROM desk_schema"
            if write and not self.operator
            else "SELECT version FROM desk_schema"
        )

    @staticmethod
    def _verify_schema(cursor):
        rows = cursor.fetchall()
        if len(rows) != 1 or rows[0][0] != VERSION:
            raise sqlite3.DatabaseError("Unsupported PostgreSQL desk.")

    @contextmanager
    def transaction(self, *, write=False, actor=None, link=""):
        with self._connection() as conn, conn.transaction():
            with conn.pipeline():
                version = self._start(conn, write, actor, link)
            self._verify_schema(version)
            yield Transaction(conn)

    def limited(self, key, *, limit=90):
        """Fixed one-minute buckets. Persist the charge even on denied operations."""
        with self._connection() as conn, conn.transaction():
            with conn.pipeline():
                version = self._start(conn, True)
                conn.execute(
                    "DELETE FROM request_rates WHERE expires<=clock_timestamp()"
                )
                row = Transaction(conn).execute(
                    """INSERT INTO request_rates(bucket,attempts,expires)
                SELECT ?,1,clock_timestamp()+interval '60 seconds'
                WHERE (SELECT count(*) FROM request_rates)<2048
                    OR EXISTS(SELECT 1 FROM request_rates WHERE bucket=?)
                ON CONFLICT(bucket) DO UPDATE SET attempts=request_rates.attempts+1
                WHERE request_rates.attempts<? RETURNING attempts""",
                    (hashlib.sha256(key.encode()).hexdigest(),) * 2 + (limit,),
                )
            self._verify_schema(version)
            return row.fetchone() is None
