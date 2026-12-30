# Running and recovering Mudichachu

**Provider isolation.** Use the [voice preflight](PILOT.md#one-browser-conversation) and [read-only replacement plan](PICKUP-UPDATES.md#replacement-preflight) in the original private operator installation. Never move provider credentials, approval fingerprints, source recordings, references or ledgers into a preview or a Render service. Restore application code independently of spending counters. If a ledger is missing after a restore, stop and reconcile it before any dispatch.

**Render Free.** Use the [locked service instructions](RENDER.md). The [supervised Neon exercise](RENDER.md#supervised-postgresql-window) requires its own approved grant. The persistent volume and recovery steps below apply to a separately managed installation. Leave the connector paused for review.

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
3. Confirm, review the draft and tick the review box. Choose **Approve email** and **Save to My Desk**. Add a private task as a visibility control. Refresh the office profile and verify the inbox is empty. On the request choose **Review office submission**. Compare the subject, message and deadline. **Back** leaves it private. Only **Submit to north** creates the office ticket. The email and WhatsApp controls open separate apps.
4. In the clerk profile refresh the inbox, inspect the deadline and mark seen. Check that the private task is absent. Choose resolved and enter two lines, “Bring your student ID.” and “Collect your certificate.” Preview and explicitly share.
5. In the learner profile refresh My Desk, review the proposed checklist and save it. Check both steps after the fictional pickup and mark complete. Restart the server with the same path, sign back in and check the saved result. The editor starts fresh.

To remove access, run `uv run --offline python -m app.accounts revoke clerk` with the same database setting. After rechecking identity, `uv run --offline python -m app.accounts rotate clerk` writes a replacement key and preserves the assigned role and unit. A rotation invalidates previous access on the next guarded request. Revocation also hides an inactive student's tickets from the office until renewed. An operator with filesystem access controls provisioning.

For personal mode use `MUDICHACHU_WORKSPACE=personal` and a separate database. Direct Windows-to-WSL forwarding on port 8001 needs `MUDICHACHU_ORIGIN=http://127.0.0.1:8001` and a trusted loopback forward to port 8000. The exact Host and Origin must match. Do not disable the checks.

## Check an external draft without sending

In the [public example](https://sudharsan-m-16.github.io/mudichachu/), approve a new message and expand **Email or WhatsApp draft**. Check the subject and body. Change the destination app and confirm the optional contact field clears. Close the preview to stay on this device. For a test that opens no client, use the [intercepted browser exercise](../tests/browser-public-share.js). The [local account app](#two-local-accounts) has the additional checks below.

Use a fictional request and a device under your control. The public simulation and the authenticated office inbox have separate delivery paths. To share privately within the account app, use **Review office submission** and the named office's submit button.

1. In the local application, confirm details, review the full subject and body and approve. Leave contact fields empty to choose a recipient in the destination app. If entering one, use one ordinary mailbox or a phone number starting with `+` and the country code.
2. **Open in Gmail**, **Open mail app** and **Open in WhatsApp** disclose draft text to the selected client. They can leave entries in history or synchronized drafts. Only use fictional copy for testing. Check the subject, first and last lines, blank lines, dates, Tamil or Hindi, and signs such as `+`, `&` and `%`. Close the compose screen without sending.
3. If no handler is installed or a browser blocks the popup, use **Copy email**. For a real task, choose the recipient and review the full pasted text yourself before sending. Editing the draft invalidates approval. A follow-up also needs a fresh review.
4. When an external reply arrives, paste it on the right task and check its proposed actions. An app launch cannot tell Mudichachu whether the recipient received or answered a message.

## Try a private reply

Use **accounts** on loopback and a fresh saved approval that has no office ticket. This exercise stays on one computer. Choose either the assigned staff queue or this one-off guest route.

1. As the student, choose **Get a private reply link**. Check what the exact subject and wording would reveal. Consider an audio answer only with permission. Changing that option clears the agreement. Select the agreement and **Create one-use link**. Copy once, hide it, and never put it in screenshots, issue reports, logs or analytics.
2. In another private profile on the same computer open that URL. Review and submit one fictional answer. The receiver can see only this copy. Anyone with the URL has that power. A bearer link does not identify an office or its personnel.
3. Refresh the student desk. Read **Unverified reply link**. Listen and type what you heard, or explicitly keep only the written reply if one exists. The original and the transcript share a limit of 12 lines and 1,200 characters. Editing clears a text-only choice. Review each proposed step. A link reply cannot invoke inference. Saving or discarding drops the clip. Open **Check who wrote what** to compare the separate sources. Verify any dates before setting a reminder manually. Opening the used link again should fail.
4. On a different approved task issue a text-only link, choose **Revoke reply link** and check the old URL is unavailable. Also rotate or revoke the student credential if it may have been exposed. Revoke a lost link before issuing another. Revocation cannot retrieve a downloaded or copied message.

A link expires after 24 hours, with a maximum of eight openings and a single answer. The URL secret is briefly in the address bar and may leak through clipboard sync, extensions or browsing history. A permitted voice answer requires the receiver’s consent too. Only minimal private audio is stored, for up to 24 hours from submission, at most three recordings per owner and 64 in the installation. Reads check expiry directly. Cleanup also runs on restart and during operation. This is logical deletion on disk. A private volume and a retention policy are required. The supplied backup removes clip rows, openings and usable sign-in credentials from its copy. Reissue access after recovery.

## Test a conversation without credits

Open **My Desk** on one account and **Office Desk** on its assigned staff account. Use fictional data. Previewing a recording or loading a short compatible audio note is local. With processing off, use the editable text field. Keep the source available to check what you typed. Sharing a reply and approving its checklist are separate actions.

Use “Please send the signed form”, “If your dates change, contact HR”, and “We will reply by 6 May 2034” on separate lines. Review the three roles in the student account. Keep one step open while asking the office a question. Refresh both desks. A new answer should preserve unresolved steps. If a new instruction replaces one, explicitly supersede it. A future reminder suppresses unsolicited suggestions. Downloaded reminders require import.

For isolated browser verification, supply an existing Chromium executable. Each run uses disposable accounts and data. Only the staff comparison in the [evaluation](../eval/staff-reply.md) used real speech providers.

```sh
for scenario in thread link leave
do
  uv run --offline python -m scripts.browser_accounts --chromium "$CHROMIUM" --scenario "$scenario" || exit 1
done
```

## Restricted HTTPS rehearsal

Use a disposable checkout with OpenSSL, Playwright CLI and a Chromium executable. Replace the last argument with its absolute path. Run each scenario separately.

```sh
uv run --offline python -m scripts.browser_accounts --https --scenario pickup --chromium /path/to/chrome
uv run --offline python -m scripts.browser_accounts --https --scenario link --chromium /path/to/chrome
```

The harness issues temporary accounts and pins an ephemeral test certificate in an isolated browser. The test hostname resolves only in that browser to a loopback listener. It gives no other device access and does not modify system trust. Keep real records and API keys out of this exercise. See [release checks](../eval/visit.md) for the remaining physical and hosting gates.

## Account spending controls

The [account allowance](../app/allowance.py) is an optional server-side restriction tested with synthetic accounts and mock transports. It has no public setup route, price defaults, automatic replenishment or active deployment. The normal operator grant, consent checks and cumulative attempt limits remain mandatory. Keep inference disabled on the temporary desk.

- One pool covers one office and one service. Student pools can cover search, translation or Prism. Staff pools can cover Dictate. Each pool has a fixed roster, absolute expiry, per-person attempt limit, ceiling and maximum cost per request in the same positive integer subunits. Use only a verified upper bound. Never infer one from a displayed balance.
- The server charges a reservation before dispatch. Concurrent attempts share one ceiling. Rejection by the separate operator ledger, timeouts and failed calls do not refund reservations. Compare aggregate reservations with operator counts and provider receipts before any future grant. The reservation is an upper bound, not a bill.
- Withdrawal or rotation prevents a fresh reservation, including one from a previous preview. Already dispatched requests cannot be withdrawn. Closing a pool preserves the counters. The backup script closes copied pools. Keep prior operator ledgers in place across rollback or recovery.
- The legacy visitor budget charges a document once at submission. Status and result reads keep their separate operator limits. An account search allowance cannot poll a document job.

Run `uv run --offline pytest -q tests/test_allowance.py tests/test_budget.py tests/test_metering.py` for the isolated checks.

## Storage and recovery

For the optional database, use the [PostgreSQL operator guide](DATABASE.md) and its separate private profiles. Only the offline account service supports this adapter. Keep the default SQLite setup intact.

Keep the original provider counters, grant records and dashboard attempt record together in the private operator directory. Back them up separately from the account database. After restoration keep all live features disabled until the latest reservations and provider usage have been reconciled. The [dashboard route](PICKUP-UPDATES.md#dashboard-reconciliation) blocks the API for this replacement even if there is no usable result. A clean checkout, restored account or missing ledger confers no new allowance. Never include these records, keys or microphone files in a portable demo.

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

Build from a clean checkout. Keep recordings, configuration, exports and private data outside the source directories. The build permits specific runtime paths and file types. A matching filename alone cannot establish that a file is safe. The drill checks the exclusion rules on a disposable tree with dummy files and compares the served home and reply pages and two reply modules to the checkout.

This drill uses two disposable volumes, no externally exposed service, separate temporary test credentials and a loopback listener. It checks non-root execution, profile separation, restart, session expiry and recovery with replacement keys. It removes its containers and volumes. The image uses pinned base images, a locked environment, one worker and UID/GID 65532. Its default database path is `/data/tasks.sqlite3`. The filesystem must be writable there. Use a persistent volume, a read-only root filesystem, limited tmpfs, memory and process limits and no elevated capabilities. The drill is in [container_check.py](../scripts/container_check.py).

## Readiness and incidents

- `GET /health` checks process mode without inference. `GET /ready` also checks for an available account store in account mode. Readiness does not exercise upstream services or prove free disk space. Monitor disk capacity, process memory, errors, response time, private volume health and actual grant balances separately.
- A 401 or expired session needs sign-in. On 409 refresh and inspect the latest record before trying a new command. On 422 review the original input. On 429 wait for the window to clear. A failed AI operation may have consumed an attempt. Stop on a billing, authentication or allowance error. Keep the earlier work and use manual review.
- Sessions and limits assume one worker. There are at most 128 in-memory sessions. Hosted or account API traffic is limited to 90 requests per minute per observed peer, with a separate five-attempt login window. The supervised PostgreSQL desk deliberately shares one bucket across both profiles. The follow-up fix lets a signed-in user end their own session at the limit. If loading the new page returns 429, wait a minute before choosing **Reload desk**. Disable access logs, request-body capture, debug error pages and proxy caching.
- An ongoing account service requires separate approval, verified cost coverage, durable storage, TLS termination, an exact HTTPS origin and unchanged Host header, tested external rate limits, authenticated access and a verified restore. Public origins always reject live mode. The [supervised exercise](ACCEPTANCE.md#render-with-neon) used an existing Neon database. Its temporary login was removed and Render is closed.

## Earlier SQLite hosting decision · 29 December 2026

Keep inference and the connector local. The free web instance considered for the pilot [loses filesystem changes and cannot attach a persistent disk](https://render.com/docs/free). A restart there could lose the account database or consumption counters. This rules out that configuration for the current SQLite implementation. The isolated Neon exercise covered storage. A persistent hosted web application and external connector still require separate approval. Do not publish a tunnel or rely on a balance displayed for an unrelated service.

Before a hosted pilot, verify an explicit cost ceiling, durable private storage for the database and ledgers, restoration with replaced keys, revocation, exact HTTPS origin and secure cookies, isolated test accounts, server-only credentials and provider limits through a restart. Test login failures, denial across offices, stale writes and a complete fictional handoff on two separately authenticated devices. Keep GitHub Pages available independently.

## Publish and roll back

GitHub Pages uses [.github/workflows/pages.yml](../.github/workflows/pages.yml) and the explicit [asset list](../scripts/build_pages.py). Check the separate offline CI run before advancing main. Verify the HTTPS page at the project subpath, the workspace, tour, asset bytes, and the absence of API calls. Set only the approved captioned URL in [site/config.mjs](../site/config.mjs). YouTube loads after a click.

For a regression, stop publication, retain the failed SHA and evidence, and prepare a normal revert commit for the affected change. Recheck the previous known-good assets and tests, then use CI and a fast-forward update. Never rewrite history. For a local backend, stop traffic, preserve the current database, use the previous image and a compatible schema or a verified recovery copy. A previous image cannot automatically downgrade a newer schema. Check readiness, sign-in, the assigned office and isolation before reopening.
