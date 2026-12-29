# Render Free operator guide

Use the [public desk](https://sudharsan-m-16.github.io/mudichachu/) for the walkthrough. Use Render only for a supervised exercise with fictional records. The first deployment shows a closed desk and a health check. It has no invitations, provider keys or accounts. An operator must approve each later step separately.

## First deployment

Use **New Web Service** for `Sudharsan-M-16/mudichachu`. Check that the latest main revision contains `scripts/render_desk.py`. A previous image used a local-only startup command. Do not import both service definitions or open the MCP service.

| Render field | Account rehearsal | Separate connector, leave undeployed |
| --- | --- | --- |
| Name | `mudichachu` | `mudichachu-office` |
| Branch, runtime, region | `main`, Docker, Oregon (US West) | Same |
| Instance | One Free, 0.1 CPU, 512 MB | One Free only if separately approved |
| Root Directory | Leave empty | Leave empty |
| Dockerfile Path | `./Dockerfile` | `./Dockerfile.office` |
| Docker Build Context | `.` | `.` |
| Docker Command, build override, pre-deploy | Leave empty | Leave empty |
| Auto-Deploy and previews | Off | Off |
| Health Check Path | `/health` | Leave empty for TCP |
| Environment, secrets, groups, disks, databases | None on first deployment | No shared environment. Requires its own authorized, expiring `office.json` secret file before boot |
| Reference settings | [Account service](../deploy/render-desk.yaml) | [Connector](../deploy/render-office.yaml) |

Confirm Free and check workspace hours, bandwidth and pipeline minutes. Keep the workspace without a payment method. Stop on any payment prompt, upgrade or insufficient quota. Only the owner clicks **Deploy Web Service**. Use the exact assigned HTTPS origin from the dashboard. A chosen service name does not guarantee a particular hostname. Never post a dashboard URL, invitation, signed URL or environment file.

| Signed-out GET | First boot | Separately approved exercise |
| --- | --- | --- |
| `/health` | 200, `{"ok":true,"mode":"offline","window":"closed"}` | 200, `window` is `open` |
| `/ready` | 503 by design | 200 while storage and access are available |
| `/` | 403, closed message | 200, practice desk sign-in |
| `/api/state` | 403, no session cookie | 200, new anonymous session, no task records |

Never set `/ready` as Render's check. An intentionally closed desk must be healthy. A platform loading page is not evidence of a working API. Confirm the certificate, active commit and JSON body without following redirects. If a check disagrees, leave access closed and inspect the deployment. Do not relax the origin or forwarded-header checks.

## Two separate devices

The [completed hosted exercise](ACCEPTANCE.md#hosted-practice-desk) used v1.0.4 and is closed. Do not reuse its temporary invitations. On this service **Restart** retained the old configuration. The owner applied the saved setting with **Save and deploy** on the existing reviewed build. Use the same procedure to remove the variable. Check the deployment and the four signed-out responses before considering the desk locked.

Proceed only after checking the locked origin and receiving explicit access approval. This step starts an absolute 90-minute window, including deployment time. Use a private Linux directory outside any checkout. Run once from the matching clean release, with no live environment loaded.

```sh
umask 077
uv sync --locked --no-build
uv run --offline python -m scripts.render_desk prepare --directory "$HOME/mud-practice-01"
```

1. Enter only the one-line content of `render-window.txt` into a service environment variable called `DESK_WINDOW`. This contains two hashes and an expiry. Keep it private. [Render passes environment values to Docker builds](https://render.com/docs/docker). Never enter either invitation or a provider key. Confirm the reviewed revision before applying the change.
2. Verify `/health` and `/ready`. In separate profiles or devices, open the assigned HTTPS URL. Transfer `student.key` to the student and `staff.key` to the staff member privately. Paste the corresponding key only into the sign-in prompt on that origin. Do not type the file name. No user can register or choose a role. Cookies are scoped to the host.
3. **Student on Android.** Create one private task. In the certificate example choose **Check details →**, compare the two dates and select **Confirm & draft →**. Edit and check the English wording, tick the review box and choose **Approve email**. On the v1.0.4 image, scroll below the email and reminder controls to **Save approved snapshot to My Desk**. This branch labels it **Save to My Desk**. Check that staff still see neither item. On the saved request choose **Review office submission**, compare the copy and press **Submit to sample**. Wait for **Shared with sample**. Opening a mail app, copying text or saving a draft cannot deliver this ticket.
4. **Office on Windows.** Choose **Refresh inbox**. Compare the one approved message and deadline. Stop if the private task appears. Choose **Mark as seen**, enter a fictional reply, select the decision, then **Preview reply** and **Share reply with student**. On the phone choose **Refresh desk**, **Review office checklist** and **Confirm and save**. The task should stay open. Rehearse [changing the counter](PICKUP-UPDATES.md#try-it-without-a-key), confirm applicability and recheck the bag. Confirm collection only after simulating pickup. Reload to verify history. Record any confusion or assistance without capturing credentials, personal details or recordings.
5. Sign out on both devices. For early revocation, suspend the service immediately, remove `DESK_WINDOW` and deploy the reviewed locked version. Verify the closed responses above and remove the temporary local files. Do not roll back to a deployment containing an old window. Never restore a revoked grant or assume sleep revokes the invitations.

Each session lasts up to 30 minutes. The window can expire sooner. Access stops at expiry. Restart or sleep clears tasks and sessions. A restart within the window creates an empty desk and accepts the same invitations until their original expiry. Stop the service to dispose of the temporary filesystem. Exported checklists remain with their recipients. Never use personal data here.

## Security and cost boundaries

The [launcher](../scripts/render_desk.py) binds one non-root worker to `0.0.0.0:$PORT`, normally port 10000 on Render. The image command is `.venv/bin/python -m scripts.render_desk serve`. [Render supplies the web host and URL](https://render.com/docs/environment-variables). The application requires the exact origin and HTTPS forwarding indicator, trusts no client IP header and rejects live mode, provider variables and unrelated application configuration. Render-specific startup cannot enable inference. The default local container still uses port 8000 and supports a private volume.

The student and staff clients run on the account host. The public GitHub Pages sample has its own browser storage. There is **no cross-origin API or CORS allowlist**, no public AI, guest reply link or voice processing for the rehearsal. Use the assigned HTTPS site directly. No API requests are needed to connect Pages. The [API guard](../app/main.py) checks sessions, role, unit, request size, origin and nonce. Only public script, font, image and style responses can cache privately for 60 seconds. Account responses and markup stay uncached.

One worker handles up to 32 connections with eight application requests in flight. The existing per-peer windows limit API requests to 90 per minute and login failures to five per minute. Proxy peers may be shared. These controls cannot guarantee availability. Public logging uses operation names and statuses. Do not enable access logs or include personal data in URLs. Platform logs remain outside the app's retention controls.

[Render Free](https://render.com/docs/free) sleeps after 15 idle minutes, can take about a minute to wake and loses local files on restart. There are 750 shared instance hours per workspace per month. Two always-on services exceed that allowance. Without a payment method, exhausting included bandwidth can suspend services and build limits can disable builds. Free services cannot attach a persistent disk. Free Postgres expires after 30 days and has no managed backup. This code uses SQLite and cannot use Postgres by setting `DATABASE_URL`.

Keep durable records on a [private installation](RUNBOOK.md#storage-and-recovery) with persistent storage, verified backups and access revocation. A production pilot needs approved hosting, trusted TLS termination, encrypted durable storage, persistent rate and budget controls, independent recovery tests and retention approval. Never put a provider ledger on ephemeral storage. No such host or live inference deployment is claimed.

## Connector separation

Follow [Cowork review](COWORK.md). The connector uses its own Dockerfile, one worker, no desk data, no provider keys and no shared environment. It has no browser frontend. Its only accepted path is an authenticated POST to `/mcp`. A registration is already blocked. Wait for provider remediation and owner authorization before hosting, changing registration, issuing a data grant or starting a managed-agent turn. A restart changes the connector challenge and invalidates its old key.

## Storage decision for a future pilot

See the [database comparison and owner setup](DATABASE.md) before considering durable hosting. It requires a separate decision. Do not add a connection string to the closed practice desk.

The temporary desk stays closed. [Render Free](https://render.com/docs/free) cannot keep SQLite files across restarts. Its free Postgres offering expires after 30 days. Neither can anchor a continuing pilot with persistent spending records.

[Neon Free](https://neon.com/pricing) is a candidate for a separate fictional pilot. Its [plan comparison](https://neon.com/docs/introduction/plans) lists 100 compute hours in CU-hours per month, 1 GB of database storage and 5 GB of egress per project. Restore history covers at most six hours or 1 GB of changes. Confirm eligibility, region and quotas in the actual account before any provisioning. Stop on a payment prompt or automatic upgrade. No account, database, secret, hosting change or live inference is required for this release.

Before any approved trial, port SQLite transactions, revision checks and the file-based usage controls together. Use an application role with limited privileges, [verified TLS](https://neon.com/docs/connect/connect-securely) and a small bounded connection pool. The [pooler's client limit](https://neon.com/docs/connect/connection-pooling) of 10,000 is not a safe concurrent query target. Keep the database private to the server. Staff credentials must remain separate from student credentials. The connector must have no path to this database.

Prove that two workers cannot both consume the same final allowance, that a failed operation stays reserved across restart and that revocation takes effect before the next dispatch. Use a separate direct connection for encrypted backups and test restoration on fictional data. Apply the [retention rules](RUNBOOK.md#storage-and-recovery), invalidate sessions, close restored grants and compare reservations before reopening. Until these checks and an explicit deployment decision, use only the local persistent installation.

## Reproduce locally

Use trusted local images and the installed Chromium executable. The browser harness pins a throwaway certificate, maps the test hostname to loopback and runs the real Docker entrypoints. No cloud account or provider call is involved.

```sh
uv sync --locked --no-build
docker build -t mudichachu:office-check .
docker build -f Dockerfile.office -t mudichachu:mcp-check .
uv run --offline python -m scripts.render_check mudichachu:office-check
uv run --offline python -m scripts.render_check mudichachu:office-check --chromium "$CHROMIUM"
uv run --offline python -m scripts.render_check mudichachu:office-check --chromium "$CHROMIUM" --phone-student
uv run --offline python -m scripts.render_check mudichachu:mcp-check --office discover
uv run --offline python -m scripts.render_check mudichachu:mcp-check --office fictional
uv run --offline python scripts/container_check.py
```

The last drill checks a separate volume-backed local deployment. Its backup and restart results do not apply to Render Free.
