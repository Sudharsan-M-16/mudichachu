"""Operator-only PostgreSQL provisioning and portable, deauthorized snapshots."""

import argparse
import json
import os
import secrets
import sqlite3
import tempfile
import time
from pathlib import Path

from app import accounts, postgres
from app.allowance import Allowance

# Names are fixed. Only the schema and runtime login are composed as SQL identifiers.
DDL = """
CREATE TABLE desk_schema(version integer PRIMARY KEY);
CREATE TABLE accounts(owner text PRIMARY KEY,handle text UNIQUE NOT NULL,
 role text NOT NULL CHECK(role IN ('student','staff')),unit text NOT NULL,
 credential text UNIQUE, expires double precision NOT NULL,generation bigint NOT NULL DEFAULT 1);
CREATE INDEX account_unit ON accounts(unit,role);
CREATE TABLE desks(owner text PRIMARY KEY REFERENCES accounts,version bigint NOT NULL,
 items text NOT NULL CHECK(jsonb_typeof(items::jsonb)='array'), expires double precision NOT NULL);
CREATE TABLE pilot_pools(name text PRIMARY KEY,unit text NOT NULL,kind text NOT NULL,
 expires bigint NOT NULL,per_person bigint NOT NULL CHECK(per_person>0),price bigint NOT NULL CHECK(price>0),
 ceiling bigint NOT NULL CHECK(ceiling>=price),closed integer NOT NULL DEFAULT 0 CHECK(closed IN (0,1)));
CREATE TABLE pilot_members(pool text NOT NULL REFERENCES pilot_pools,owner text NOT NULL REFERENCES accounts,
 generation bigint NOT NULL,attempts bigint NOT NULL DEFAULT 0 CHECK(attempts>=0),
 revoked integer NOT NULL DEFAULT 0 CHECK(revoked IN (0,1)),PRIMARY KEY(pool,owner));
CREATE TABLE request_rates(bucket text PRIMARY KEY,attempts integer NOT NULL,expires timestamptz NOT NULL);
CREATE TABLE reply_audio(clip_id text PRIMARY KEY,owner text NOT NULL REFERENCES accounts,
 expires bigint NOT NULL,body bytea NOT NULL CHECK(octet_length(body)<=640044));
CREATE TABLE reply_openings(link text NOT NULL,permit text PRIMARY KEY,expires bigint NOT NULL);
CREATE INDEX opening_link ON reply_openings(link);
CREATE INDEX audio_expiry ON reply_audio(expires);
CREATE INDEX opening_expiry ON reply_openings(expires);
CREATE INDEX desk_expiry ON desks(expires);
ALTER TABLE desks ENABLE ROW LEVEL SECURITY;
CREATE POLICY unexpired ON desks AS RESTRICTIVE USING (expires>extract(epoch from now()));
CREATE POLICY assigned ON desks USING (
 owner=nullif(current_setting('mud.reply_owner',true),'') OR
 EXISTS(SELECT 1 FROM accounts a JOIN accounts s ON a.unit=s.unit
 WHERE a.owner=current_setting('mud.actor',true) AND s.owner=desks.owner
 AND a.generation::text=current_setting('mud.generation',true)
 AND a.credential IS NOT NULL AND a.expires>extract(epoch from clock_timestamp())
 AND s.role='student' AND s.credential IS NOT NULL AND s.expires>extract(epoch from clock_timestamp())
 AND (a.owner=s.owner OR a.role='staff'))
 OR EXISTS(SELECT 1 FROM jsonb_array_elements(items::jsonb) e
 WHERE e->'link'->>'key_hash'=nullif(current_setting('mud.link',true),''))
) WITH CHECK (owner=current_setting('mud.actor',true)
 OR owner=current_setting('mud.reply_owner',true)
 OR EXISTS(SELECT 1 FROM accounts a JOIN accounts s ON a.unit=s.unit
 WHERE a.owner=current_setting('mud.actor',true) AND s.owner=desks.owner AND a.role='staff'));
ALTER TABLE reply_audio ENABLE ROW LEVEL SECURITY;
CREATE POLICY clip_read ON reply_audio FOR SELECT USING (
 expires>extract(epoch from clock_timestamp()) AND owner=current_setting('mud.actor',true)
 AND EXISTS(SELECT 1 FROM accounts a WHERE a.owner=reply_audio.owner AND a.role='student'
 AND a.generation::text=current_setting('mud.generation',true)
 AND a.credential IS NOT NULL AND a.expires>extract(epoch from clock_timestamp())));
CREATE POLICY clip_write ON reply_audio FOR INSERT WITH CHECK (
 owner=current_setting('mud.reply_owner',true) AND current_setting('mud.link',true)<>'');
CREATE POLICY clip_remove ON reply_audio FOR DELETE USING (owner=current_setting('mud.actor',true));

-- Only these two narrow operations need to see across desks. Their trusted
-- search path is pinned at creation. Neither returns an identifier or a body.
CREATE FUNCTION clip_counts() RETURNS TABLE(total bigint, mine bigint)
 LANGUAGE sql STABLE SECURITY DEFINER SET search_path FROM CURRENT AS $$
 SELECT count(*),count(*) FILTER(WHERE owner=current_setting('mud.reply_owner',true))
 FROM reply_audio WHERE expires>extract(epoch from now())
$$;
CREATE FUNCTION purge_expired() RETURNS void
 LANGUAGE sql SECURITY DEFINER SET search_path FROM CURRENT AS $$
 DELETE FROM reply_audio WHERE expires<=extract(epoch from now());
 DELETE FROM reply_openings WHERE expires<=extract(epoch from now());
 DELETE FROM desks WHERE expires<=extract(epoch from now());
$$;
REVOKE ALL ON FUNCTION clip_counts(),purge_expired() FROM PUBLIC;

-- The app handles request policy. Even a faulty update must never roll
-- back an earlier debit or increase the allowance of any participant.
CREATE FUNCTION guard_attempt() RETURNS trigger
 LANGUAGE plpgsql SET search_path FROM CURRENT AS $$
 BEGIN
   IF NEW.attempts<>OLD.attempts+1 OR OLD.revoked<>0 OR
      OLD.owner IS DISTINCT FROM current_setting('mud.actor',true) OR
      OLD.generation::text IS DISTINCT FROM current_setting('mud.generation',true) OR
      NOT EXISTS(
       SELECT 1 FROM pilot_pools p JOIN accounts a ON a.unit=p.unit
       WHERE p.name=OLD.pool AND p.closed=0 AND p.expires>extract(epoch from clock_timestamp())
        AND a.owner=OLD.owner AND a.generation=OLD.generation AND a.credential IS NOT NULL
        AND a.expires>extract(epoch from clock_timestamp()) AND OLD.attempts<p.per_person
        AND (SELECT sum(attempts) FROM pilot_members WHERE pool=OLD.pool)<p.ceiling/p.price
      ) THEN
     RAISE EXCEPTION 'Allowance unavailable';
   END IF;
   RETURN NEW;
 END
$$;
CREATE TRIGGER increment_only BEFORE UPDATE OF attempts ON pilot_members
 FOR EACH ROW EXECUTE FUNCTION guard_attempt();
"""


def private_login(conn, role):
    """Neon requires an unhashed password. Keep it out of every client statement."""
    if not conn.pgconn.ssl_in_use:
        raise ValueError("Operator TLS required.")
    permitted = conn.execute(
        """SELECT current_setting('log_statement')='none'
          AND coalesce(current_setting('pg_stat_statements.track',true),'none') IN ('top','none')
          AND coalesce(current_setting('auto_explain.log_nested_statements',true),'off')='off'
          AND coalesce(current_setting('pgaudit.log',true),'none')='none'
          AND NOT EXISTS(SELECT 1 FROM pg_catalog.pg_extension WHERE extname='pgaudit')"""
    ).fetchone()
    if permitted != (True,):
        raise ValueError("Cannot safely provision a login with these logging settings.")
    # Session-only, invoker rights. The random value never appears in function
    # source, query parameters or client-side DDL. Do not change logging settings.
    conn.execute(
        """CREATE FUNCTION pg_temp.create_desk_role(wanted name) RETURNS text
        LANGUAGE plpgsql SET search_path TO pg_catalog,pg_temp AS $$
        DECLARE
            secret text := replace(gen_random_uuid()::text,'-','') ||
               '!M4' || upper(replace(gen_random_uuid()::text,'-',''));
        BEGIN
            EXECUTE format('CREATE ROLE %I LOGIN NOINHERIT PASSWORD %L', wanted, secret);
            RETURN secret;
        EXCEPTION WHEN OTHERS THEN
            RAISE EXCEPTION 'Could not provision database role';
        END
        $$"""
    )
    return conn.execute(
        "SELECT pg_temp.create_desk_role(%s::name)", (role,)
    ).fetchone()[0]


def initialize(admin_file, runtime_file, schema=postgres.SCHEMA):
    import psycopg
    from psycopg import sql

    conf = postgres.settings(admin_file)
    pending = runtime_file.with_name(runtime_file.name + ".pending")
    if (
        not postgres.NAME.fullmatch(schema)
        or os.path.lexists(runtime_file)
        or os.path.lexists(pending)
    ):
        raise ValueError("Choose a new profile and a dedicated schema.")
    role = schema + "_app"
    ns = sql.Identifier(schema)
    ident = sql.Identifier(role)
    with psycopg.connect(**conf) as conn:
        conn.execute(sql.SQL("CREATE SCHEMA {}").format(ns))
        conn.execute(
            sql.SQL("SET LOCAL search_path TO {}, pg_catalog, pg_temp").format(ns)
        )
        if conf["host"] == "127.0.0.1":
            key = secrets.token_urlsafe(36)
            verifier = conn.pgconn.encrypt_password(
                key.encode(), role.encode(), b"scram-sha-256"
            ).decode()
            conn.execute(
                sql.SQL("CREATE ROLE {} LOGIN NOINHERIT PASSWORD {}").format(
                    ident, sql.Literal(verifier)
                )
            )
        else:
            key = private_login(conn, role)
        conn.execute(DDL)
        conn.execute("INSERT INTO desk_schema VALUES(%s)", (postgres.VERSION,))
        conn.execute(sql.SQL("REVOKE ALL ON SCHEMA {} FROM PUBLIC").format(ns))
        conn.execute(sql.SQL("GRANT USAGE ON SCHEMA {} TO {}").format(ns, ident))
        for grant in (
            "SELECT ON accounts,desk_schema,pilot_pools,pilot_members",
            "UPDATE(attempts) ON pilot_members",
            "SELECT,INSERT,DELETE,UPDATE ON desks,request_rates",
            "SELECT,INSERT,DELETE ON reply_audio,reply_openings",
            "EXECUTE ON FUNCTION clip_counts(),purge_expired()",
        ):
            conn.execute(sql.SQL("GRANT " + grant + " TO {}").format(ident))
        details = {k: conf[k] for k in ("host", "port", "dbname")}
        if conf["host"] == "127.0.0.1":
            details["sslrootcert"] = conf["sslrootcert"]
        with os.fdopen(
            os.open(pending, os.O_CREAT | os.O_EXCL | os.O_WRONLY, 0o600), "w"
        ) as f:
            json.dump(dict(details, user=role, password=key), f)
            f.flush()
            os.fsync(f.fileno())
    # An uncertain COMMIT leaves a private recovery file, never an active profile.
    os.link(pending, runtime_file)
    pending.unlink()
    return postgres.Postgres(admin_file, schema, operator=True)


FIELDS = {
    "accounts": "owner,handle,role,unit,credential,expires,generation",
    "desks": "owner,version,items,expires",
    "pilot_pools": "name,unit,kind,expires,per_person,price,ceiling,closed",
    "pilot_members": "pool,owner,generation,attempts,revoked",
}


def copy_rows(src, dst, *, from_sqlite):
    counts = {}
    for table, fields in FIELDS.items():
        if (
            from_sqlite
            and table.startswith("pilot_")
            and not src.execute(
                "SELECT 1 FROM sqlite_master WHERE type='table' AND name=?", (table,)
            ).fetchone()
        ):
            continue
        count = 0
        for row in src.execute(f"SELECT {fields} FROM {table}"):
            row = list(row)
            if table == "accounts":
                row[4:] = [None, 0, row[6] + 1]
            elif table == "desks":
                if row[3] <= time.time():
                    continue
                items = json.loads(row[2])
                if not isinstance(items, list) or len(items) > 40:
                    raise ValueError("Unsupported task data.")
                for item in items:
                    item.pop("link", None)
                    external = item.get("external") or {}
                    external.pop("clip_id", None)
                    external.pop("voice_until", None)
                row[2] = json.dumps(items, ensure_ascii=False)
            elif table == "pilot_pools":
                row[-1] = 1
            else:
                row[-1] = 1
            marks = ",".join("?" for _ in row)
            dst.execute(f"INSERT INTO {table}({fields}) VALUES({marks})", tuple(row))
            count += 1
        counts[table] = count
    return counts


def migrate(source, admin):
    if not admin.operator:
        raise ValueError("Operator access required.")
    from contextlib import closing

    with closing(
        sqlite3.connect(source.resolve(strict=True).as_uri() + "?mode=ro", uri=True)
    ) as src:
        src.execute("PRAGMA trusted_schema=OFF")
        src.execute("BEGIN")
        if src.execute("PRAGMA user_version").fetchone() != (1,) or src.execute(
            "PRAGMA integrity_check"
        ).fetchall() != [("ok",)]:
            raise ValueError("Unsupported source.")
        with admin.transaction(write=True) as dst:
            if any(
                dst.execute(f"SELECT 1 FROM {table} LIMIT 1").fetchone()
                for table in FIELDS
            ):
                raise ValueError("Destination is not empty.")
            return copy_rows(src, dst, from_sqlite=True)


def backup(admin, destination):
    if not admin.operator or destination.exists():
        raise ValueError("Use operator access and an unused file.")
    with tempfile.TemporaryDirectory(dir=destination.parent) as folder:
        path = Path(folder) / "snapshot.sqlite3"
        with (
            admin.transaction() as src,
            accounts.database(path, initialize=True) as dst,
        ):
            Allowance._sqlite_tables(dst)
            counts = copy_rows(src, dst, from_sqlite=False)
            if dst.execute("PRAGMA integrity_check").fetchall() != [("ok",)]:
                raise ValueError("Snapshot check failed.")
        os.link(path, destination)
    return counts


def check_runtime(store):
    """Open the limited login, validate TLS and RLS, and check the schema without writes."""
    if store.operator:
        raise ValueError("Use the restricted application profile.")
    with store.transaction() as cx:
        if cx.execute("SELECT count(*) FROM desks").fetchone() != (0,):
            raise ValueError("Unscoped data is visible.")


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("action", choices=("init", "backup", "import", "check"))
    p.add_argument(
        "profile",
        type=Path,
        help="Runtime profile for check, operator profile otherwise",
    )
    p.add_argument("file", type=Path, nargs="?")
    args = p.parse_args()
    if (args.action == "check") != (args.file is None):
        p.error("Choose a profile or snapshot file for init, backup or import.")
    pg = None
    try:
        pg = postgres.Postgres(args.profile, operator=args.action != "check")
        if args.action == "init":
            initialize(args.profile, args.file)
            print("Created private application profile.")
        elif args.action == "check":
            check_runtime(pg)
            print("PostgreSQL schema, restricted role, row security and TLS verified.")
        else:
            print(
                backup(pg, args.file)
                if args.action == "backup"
                else migrate(args.file, pg)
            )
    except Exception:  # noqa: BLE001 — sanitize operator errors, including driver failures
        raise SystemExit(
            "Storage operation failed. Verify the profile, schema and destination."
        ) from None
    finally:
        if pg is not None:
            pg.close()


if __name__ == "__main__":
    main()
