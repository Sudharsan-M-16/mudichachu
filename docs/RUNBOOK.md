# Running and recovering Mudichachu

[Public experience](https://sudharsan-m-16.github.io/mudichachu/) · [Architecture and threat boundaries](ARCHITECTURE.md) · [Live controls](PILOT.md)

The public release is a static, keyless browser application. The backend runs separately. Do not point a public proxy at the local live pilot. These commands use fictional records and offline mode.

## Two local accounts

Use a private Linux or WSL checkout. Install Python 3.12 and uv. Use an unused database path for this exercise. Keep unrelated credentials out of the environment.

```sh
umask 077
uv sync --locked
export MUDICHACHU_MODE=offline
export MUDICHACHU_WORKSPACE=accounts
export MUDICHACHU_DB="$PWD/.local/office-demo.sqlite3"
uv run --offline python -m app.accounts issue learner --role student --unit north
uv run --offline python -m app.accounts issue clerk --role staff --unit north
uv run --offline uvicorn app.main:app --host 127.0.0.1 --port 8000 --workers 1 --no-proxy-headers --no-access-log
```

The issuer prints a path to a mode-0600 invitation in `.local/invitations/`. Transfer each key privately to its intended test user and remove the temporary copy once stored securely. Never place a key in a URL, command argument, issue, screenshot or source control. A handle and unit are public to the assigned office. Use aliases. Keys default to seven days, configurable with `--days` from 1 to 30. A key is a reusable bearer credential until expiry or revocation.

1. Open [the local app](http://127.0.0.1:8000) in two separate profiles. Tabs in one profile share a session. Sign in as learner and clerk respectively.
2. In the student profile inspect the fictional certificate details. Choose **Check a notice** and paste “Internship application deadline: 19 January 2027”. Analyze, compare and choose the notice date. Check the request date independently.
3. Confirm, review the draft, tick the review box, approve and save to My Desk. **Review office submission** shows what north will receive. Submit that copy. Add a private task as a visibility control.
4. In the clerk profile refresh the inbox, inspect the deadline and mark seen. Check that the private task is absent. Choose resolved and enter two lines, “Bring your student ID.” and “Collect your certificate.” Preview and explicitly share.
5. In the learner profile refresh My Desk, review the proposed checklist and save it. Check both steps after the fictional pickup and mark complete. Restart the server with the same path, sign back in and check the saved result. The editor starts fresh.

To remove access, run `uv run --offline python -m app.accounts revoke clerk` with the same database setting. After rechecking identity, `uv run --offline python -m app.accounts rotate clerk` writes a replacement key and preserves the assigned role and unit. A rotation invalidates previous access on the next guarded request. Revocation also hides an inactive student's tickets from the office until renewed. An operator with filesystem access controls provisioning.

For personal mode use `MUDICHACHU_WORKSPACE=personal` and a separate database. Direct Windows-to-WSL forwarding on port 8001 needs `MUDICHACHU_ORIGIN=http://127.0.0.1:8001` and a trusted loopback forward to port 8000. The exact Host and Origin must match. Do not disable the checks.

## Storage and recovery

- Working sessions last 30 minutes or until a restart. Save to My Desk before leaving. Saved desks expire 30 days after the last desk write. Cleanup is opportunistic on desk operations. Account rows and operator-managed backups have separate lifetimes. In a personal workspace, losing the browser cookie loses the normal access path.
- **Settings** exports task text and history as sensitive JSON. This is a readable copy, not a trusted database import. Deleting tasks also removes their shared ticket from this installation. It cannot retract existing handoffs, backups, clipboard text, calendar imports or provider copies. Clear sample history and the desk separately on Pages.
- Keep the database and its parent private on encrypted storage. SQLite is not encrypted by the app. Keep only necessary backups, restrict access and apply a retention window no longer than your consent allows. Use separate private storage for provider accounting. Never recover older usage counters over newer ones.
- Stop the server before recovery. Use the following with a trusted source only, in a private directory and with unused destination names. Backups are integrity-checked copies. Repeating the copy step also sanitizes an older unsanitized account database.

```sh
umask 077
uv run --offline python scripts/backup_tasks.py "$MUDICHACHU_DB" "$HOME/desk-snapshot.sqlite3"
uv run --offline python scripts/backup_tasks.py "$HOME/desk-snapshot.sqlite3" "$HOME/desk-recovered.sqlite3"
export MUDICHACHU_DB="$HOME/desk-recovered.sqlite3"
```

**Restored account keys are disabled.** This prevents an old snapshot from reactivating a key revoked after the backup. On the recovered database rotate keys only for independently reconfirmed users. Until a credential is active, account readiness returns 503. Check for records deleted or revoked after backup before reopening. The helper retains personal-mode ownership hashes, so personal backups also require strict protection. Preserve the original database until a fresh profile has verified the expected data.

## Rehearse the container

```sh
docker build -t mudichachu:office-check .
uv run --offline python scripts/container_check.py
```

This drill uses two disposable volumes, no externally exposed service, separate temporary test credentials and a loopback listener. It checks non-root execution, profile separation, restart, session expiry and recovery with replacement keys. It removes its containers and volumes. The image uses pinned base images, a locked environment, one worker and UID/GID 65532. Its default database path is `/data/tasks.sqlite3`. The filesystem must be writable there. Use a persistent volume, a read-only root filesystem, limited tmpfs, memory and process limits and no elevated capabilities. The drill is in [container_check.py](../scripts/container_check.py).

## Readiness and incidents

- `GET /health` checks process mode without inference. `GET /ready` also checks for an available account store in account mode. Readiness does not exercise upstream services or prove free disk space. Monitor disk capacity, process memory, errors, response time, private volume health and actual grant balances separately.
- A 401 or expired session needs sign-in. On 409 refresh and inspect the latest record before trying a new command. On 422 review the original input. On 429 wait for the window to clear. A failed AI operation may have consumed an attempt. Stop on a billing, authentication or allowance error. Keep the earlier work and use manual review.
- Sessions and limits assume one worker. There are at most 128 in-memory sessions. Hosted or account API traffic is limited to 90 requests per minute per observed peer, with a separate five-attempt login window. A reverse proxy can make multiple people share that limit. Forwarding headers are untrusted. Disable access logs, request-body capture, debug error pages and proxy caching.
- A public backend would require separate owner approval and verified cost coverage. Use one host with a private persistent disk, TLS termination, an exact HTTPS origin and unchanged Host header, tested external rate limiting, authenticated access and encrypted recoverable storage. A public origin always rejects live mode. No public inference service, cloud database or paid infrastructure is deployed. The existing optional sample script is not a persistent account deployment.

## Publish and roll back

GitHub Pages uses [.github/workflows/pages.yml](../.github/workflows/pages.yml) and the explicit [asset list](../scripts/build_pages.py). Check the separate offline CI run before advancing main. Verify the HTTPS page at the project subpath, the workspace, tour, asset bytes, and the absence of API calls. Set only the approved captioned URL in [site/config.mjs](../site/config.mjs). YouTube loads after a click.

For a regression, stop publication, retain the failed SHA and evidence, and prepare a normal revert commit for the affected change. Recheck the previous known-good assets and tests, then use CI and a fast-forward update. Never rewrite history. For a local backend, stop traffic, preserve the current database, use the previous image and a compatible schema or a verified recovery copy. A previous image cannot automatically downgrade a newer schema. Check readiness, sign-in, the assigned office and isolation before reopening.
