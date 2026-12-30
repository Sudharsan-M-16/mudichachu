# PostgreSQL for a private account desk

The [account application](../app/postgres.py) can use a direct Neon connection. The [first exchange](ACCEPTANCE.md#neon-storage-trial) ran FastAPI on a laptop. The [supervised Render exercise](RENDER.md#supervised-postgresql-window) uses a distinct, time-limited login for two fictional accounts. The public sample stays in browser storage. The default installation stays on SQLite. Permanent database profiles stay on the operator's machine.

## Options checked on 29 December 2026

| Service | Cost and continuity | Recovery and connections |
|---|---|---|
| [Neon Free](https://neon.com/pricing) | Explicitly card-free with no fixed time limit. 1 GB of database storage, 100 CU-hours and 5 GB of public transfer per project each month. Idle compute sleeps and wakes on connection. Exhausting compute can suspend access until reset. | [Up to six hours or 1 GB of changes, one manual snapshot](https://neon.com/docs/introduction/plans). Use [verified TLS](https://neon.com/docs/connect/connect-securely). The [10,000 pooled client ceiling](https://neon.com/docs/connect/connection-pooling) shares a much smaller set of database connections. |
| [Supabase Free](https://supabase.com/pricing) | 500 MB database, 5 GB egress. Free projects can pause after a week of inactivity. [In-place restoration is limited to 90 days after pausing](https://supabase.com/changelog/27497-paused-free-plan-projects-are-restorable-for-90-days). Card-free eligibility for this particular account is unconfirmed. | Plan for [independent exports](https://supabase.com/docs/guides/platform/backups). Enforce [TLS and certificate checks](https://supabase.com/docs/guides/platform/ssl-enforcement). [Nano](https://supabase.com/docs/guides/platform/compute-and-disk) lists 60 database connections and 200 pooler clients. Row policies are useful, but the existing app already has identities. |
| [Render Free Postgres](https://render.com/docs/free) | 1 GB, expires at 30 days. A further 14 days allows a paid upgrade before deletion. The existing Free web service does not extend this period. | No managed free backups. [External TLS and connection limits](https://render.com/docs/postgresql-creating-connecting) include 100 connections below 8 GB RAM. A temporary database cannot be the sole record of spending authorization. |

The owner confirmed the Free selection during local setup. The SQL session verified the intended Neon project, endpoint and Oregon region. A database login cannot independently establish billing status. Check the dashboard for the current quota before a session. Stop on any payment or upgrade prompt.

## Reproduce without a cloud account

Use Python 3.12, uv, Docker on a trusted local host and OpenSSL. The script requires the pinned PostgreSQL 17 image. Pull it once if absent. All test data and credentials are generated locally. The container publishes a random port only on loopback, uses memory-backed storage and stops in cleanup.

```sh
uv sync --locked --no-build --extra postgres
docker pull "$(python -c 'from scripts.postgres_check import IMAGE; print(IMAGE)')"
uv run --offline --extra postgres python -m scripts.postgres_check
```

With Playwright CLI installed, append `--chromium /absolute/path/to/chrome` to exercise accounts, guest reply links and announcement review over local HTTPS. The test harness rejects hosted profiles. See [test cases](../tests/optional_postgres.py) and [initial failures](ACCEPTANCE.md#neon-storage-trial).

## Operator setup for an approved project

1. Use a dedicated empty database. Check the exact project and organization, plan, allowed region and direct endpoint in the [Neon dashboard](https://neon.com/docs/connect/connect-from-any-app). Keep connection pooling off. This adapter maintains its own small pool. Never paste a connection string into a command, browser app, issue, chat or log.
2. In a private directory outside the repository, use an owner-only JSON file named `neon-admin.json`. It takes exactly `host`, `port` (the integer 5432), `user`, `password` and `dbname`. The operator needs permission to create a schema and role. Use mode 0700 for the directory and 0600 for each profile. Keep the operator file off all application hosts. Use a dedicated operating-system identity when deploying.
3. Run the initialization command **once for a new target**. Skip it on an initialized installation. The owner’s project has already been initialized. Schema version 2 and a restricted login are created in one transaction. The application profile is published locally only after commit. A leftover `.pending` file indicates uncertain completion. Secure it, check schema and role existence with the operator and reconcile before taking further action. Never reinitialize over an existing schema.
4. Run the runtime check. It requires a verified certificate and hostname, the restricted role, active row policies and no visibility of desks without a signed-in user. It does not provision accounts or call Sarvam.

```sh
umask 077
dir="$HOME/.config/mudichachu"
unset MUDICHACHU_DB MUDICHACHU_PG_FILE SARVAM_API_KEY
# New targets only
uv run --offline --extra postgres python -m scripts.postgres_store init "$dir/neon-admin.json" "$dir/neon-runtime.json"
# Existing installations start here
uv run --offline --extra postgres python -m scripts.postgres_store check "$dir/neon-runtime.json"
```

The [Neon role rules](https://neon.com/docs/manage/roles) reject pre-hashed passwords at commit. The direct path generates a random login secret inside a session-local function and returns it over [verified TLS](https://neon.com/docs/connect/connect-securely). It checks statement logging, nested tracking and auditing settings before proceeding. The credential stays out of client statements and arguments. No logging controls are disabled. The separate disposable local cluster uses a SCRAM verifier.

## Run on loopback

For a separately authorized exercise, follow [two local accounts](RUNBOOK.md#two-local-accounts) with `uv run --offline --extra postgres python -m app.accounts` and append `--postgres-admin "$dir/neon-admin.json"` to each issue, rotate or revoke command. Use fictional handles and the same unit for both roles. Share invitations privately. Keep the runtime configuration separate.

```sh
unset MUDICHACHU_DB SARVAM_API_KEY MUDICHACHU_ORIGIN MUDICHACHU_PG_SCHEMA
MUDICHACHU_MODE=offline MUDICHACHU_WORKSPACE=accounts \
MUDICHACHU_PG_FILE="$HOME/.config/mudichachu/neon-runtime.json" \
uv run --offline --extra postgres uvicorn app.main:app --workers 1 \
  --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Open [the local desk](http://127.0.0.1:8000/) in separate profiles. Offline mode disables provider inference. PostgreSQL still uses the network. The process needs a fresh sign-in after restart. Use `/health` for process checks. The `/ready` check needs an active account and reaches the database, so continuous polling can keep a free compute awake. Remove access, stop the process and remove temporary invitations after the exercise.

## Recovery

Use a trusted, stopped account database for import. The source must use SQLite account schema 1. Personal browser exports are unsupported. Import accepts only an empty target. Keep an encrypted copy of the original and protect the destination directory. The portable snapshot itself is plaintext. These commands require separate approval before moving any existing data.

```sh
umask 077
uv run --offline --extra postgres python -m scripts.postgres_store backup "$dir/neon-admin.json" "$dir/desk-snapshot.sqlite3"
# Use a different initialized, empty destination when testing restore
uv run --offline --extra postgres python -m scripts.postgres_store import "$dir/recovery-admin.json" "$dir/desk-snapshot.sqlite3"
```

The snapshot retains unexpired tasks, account assignments and spending totals. It disables access keys, removes guest authorizations and recording references, excludes audio, sessions and transient request counters, closes spending pools and revokes participant grants. Reconcile against the separate operator ledger before any future grant. Rotate keys only after identity verification. A recovery test does not authorize live inference.

To return to SQLite, stop writes and reconcile changes before switching. Start the original installation with `MUDICHACHU_PG_FILE` and `MUDICHACHU_PG_SCHEMA` unset and the original private SQLite path. No automatic synchronization or fallback occurs. The account server, Render practice service and Cowork connector must stay separate.
