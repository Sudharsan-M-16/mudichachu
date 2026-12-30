# Acceptance ledger

## Public release checks

30 December 2026 · [v1.0.6 walkthrough](RELEASE-1.0.6.md) · [Public application change](https://github.com/Sudharsan-M-16/mudichachu/commit/a1afb8f84149d4897805cab661f77728c8344765) · [Release receipt and CI](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.6)

| Check | Observation |
| --- | --- |
| Public browser | Isolated Chromium exercised the illustrated return, keyboard navigation, microphone refusal and discard, editable follow-ups, office reply, source lookup, changed counter, packing check and completion after reload. The [layout exercise](../tests/browser-signature.js) covered nine widths from 320 to 2240 CSS pixels. |
| Drafts | The [public composer test](../tests/browser-public-share.js) intercepted all three destinations. At 320, 390 and 1440 px the approved copy preserved Tamil, Hindi, line breaks, plus addressing and punctuation. A stale approval or edit prevented opening. No message was sent. |
| Announcements | The first public check found only one file input. [Paired playback](../tests/browser-bulletin-review.js) then passed at three widths with synthetic silence. The initial test text omitted the service name and appropriately held the change. The complete certificate text permitted comparison. Both cases are retained. Genuine private listening is recorded [separately](PICKUP-UPDATES.md#dashboard-reconciliation). |
| Accessibility | axe reported zero violations in 36 public scans and 39 signed-in scans. These covered 12 public states and 13 account states at three widths, including an invalid recipient, busy response and reply review. No measured horizontal overflow. Keyboard checks covered focus, edit, approval and recovery. Assistive technology and independent participant trials remain outstanding. |
| Saved tasks | The same browser profile opened a task in v1.0.5 and the updated build. The serialized task stayed identical across version switches. A reviewed reply survived reload and the task could be completed and reopened. This checks the exercised workflow only. |
| Exposure | The Pages allowlist grew from 86 to 88 files with the two draft modules. The public exercise accepted static requests only. Recording files, credentials, invitations, database profiles and private receipts remain outside the build. A version-specific [PyPI metadata](https://docs.pypi.org/api/json/) check found no active listed advisories for the 31 locked third-party packages at review time. This is a point-in-time check. |

For the [browser sample](https://sudharsan-m-16.github.io/mudichachu/), a user can choose to open another app after checking the wording. That choice discloses the approved text and any recipient. Testing stopped before external navigation. The authenticated application has a [separate approval check](#external-drafts-and-sign-out).

## Render with Neon

30 December 2026 UTC · [Hosted code](https://github.com/Sudharsan-M-16/mudichachu/commit/ff303c71d6f86c9993e0d4db5269bfab77cae247) · [CI](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52600936017) · [Operator guide](RENDER.md#supervised-postgresql-window)

The owner deployed the reviewed Docker build and installed a one-hour, two-account grant on the existing Free service. No permanent database profile or inference key went to Render. The anonymous health check matched the approved revision before sign-in. A separate readiness check verified an available store.

| Stage | Evidence |
| --- | --- |
| Hosted exchange | Two isolated Chromium profiles, 390 and 1440 px, finished in 43.106 seconds including sign-out. Both had Secure, HttpOnly, SameSite Strict session cookies. Both attempts to read the other role’s list returned 403. |
| Approval and privacy | Staff saw an empty inbox after private approval. Explicit submission produced one ticket with the exact approved subject and body. The second, private student note stayed out of the office response. |
| Review and completion | The office resolved its part at Window 3. The task still awaited the student. A revised Window 5 notice required comparison and confirmation. Both steps were checked before explicit student completion. Reload preserved the result. |
| Restart | One restart was planned. The owner reported three. Fresh sign-ins and checks took 22.164 seconds after the last restart. The two lists still denied cross-role access. A separate read-only TLS check on both sides of the restart sequence found the same byte-level digest of the saved desk at version 11. Neither the intermediate restart states nor the number of restarts was independently observed. |
| Cleanup | Both profiles signed out in both runs. At 04:40 UTC the operator verified removal of the temporary database role and both accounts and removed the private login files. A fresh read at 04:41 found zero accounts, desks, reply permits, audio rows, spending pools, participant grants or active rate buckets. |
| Closure | The owner removed the temporary Render secret file and applied the change. At 04:42:14 UTC the [health endpoint](https://mudichachu.onrender.com/health) confirmed the pinned build, offline mode, a closed window and storage `none`. Readiness returned 503 as designed. Both the desk and `/api/state` returned 403. The probes issued no cookies. |

These were automated hosted interactions with fictional records. The earlier [physical device acceptance](#android-and-windows-over-usb) used a laptop server. Storage recovery and transaction-limit tests are recorded [separately](#neon-storage-trial). No automated external delivery or hosted inference took place. Free quotas and no payment methods were owner-confirmed. No paid resources were provisioned.

## External drafts and sign-out

30 December 2026 IST · [Draft controls](../web/core/handoff.mjs) · [Round trips](../tests/handoff.test.mjs) · [Browser checks](../tests/browser-delivery.js) · [Session checks](../tests/test_accounts.py)

The original controls opened an untargeted draft. They also kept the previous approval on screen when another tab edited the message and the server rejected the old copy. The revised browser requests a fresh server check, verifies the returned copy, then checks the destination again. An intervening edit or a new follow-up requires another review. An invalid contact now retains its own warning while the other field is edited.

| Check | Observed result |
| --- | --- |
| Desktop and mobile | Chromium at 1440 px and Android touch emulation at 390 and 320 px preserved the subject, lines, blank line, Tamil, Hindi, emoji, literal percent, hash, ampersand and plus. The test intercepted the final handoffs. No external app received a message. |
| Windows | Installed Chrome and Edge in headless, isolated profiles each passed three checks. Each decoded the three types of compose link and opened both the standalone desktop preview and the phone frame. The phone frame renders the same fictional sample. |
| Recipients | The Gmail and mail app tests retained one address with a plus tag. WhatsApp used the international number and the full approved copy. Blank fields left the choice to the client. Malformed destinations, extra headers and multiple addresses were rejected. |
| Approval | The browser blocked a changed recipient during validation, an edit in the same tab and a stale approval across tabs. A blocked popup offered copy as a fallback. |
| Accessibility | Nine account states at 320, 390 and 1440 px produced 27 axe scans. Three more checked recovery after a busy response. No reported axe violations or horizontal overflow. These checks exclude native compose screens and screen reader usability. |
| Sign-out | Rapid automation after a container restart reached HTTP 429 during the final login-screen check. Removing redundant status reads let both profiles complete and sign out. A separate regression reproduced 429 on logout itself. The follow-up fix permits only the authenticated, nonce-checked logout and keeps the shared request bucket full. Both SQLite and disposable PostgreSQL checks passed. |

Opening a draft does not establish which client a device chooses, how it handles a long URL, whether the user sent anything or what a recipient received. There is no automatic inbox import. The prior Android microphone and USB tests cover different actions.

### Local release checks

The [follow-up code](https://github.com/Sudharsan-M-16/mudichachu/commit/6001fdf7716891b5122ce0ee24055acfb06bb209) passed 645 default Python tests, 191 JavaScript tests, one separate socket simulation and 12 disposable PostgreSQL tests. The application coverage report, with branches enabled, showed 92%. Starlette emitted a test-client dependency deprecation warning. The separate HTTPS browser suites exercised accounts, reply links and pickup announcements. No provider service was used for these checks.

In a constrained Docker rehearsal at 0.1 CPU and 512 MiB, the closed image started in 7.41 seconds and peaked at 41.4 MiB. The PostgreSQL image started in 8.73 seconds and peaked at 53.6 MiB. Its replacement started in 9.09 seconds and recovered both tasks. The operator test removed both accounts and the generated login. These single local measurements do not predict Render latency.

The [signed-out site](https://sudharsan-m-16.github.io/mudichachu/) served all 86 files from the v1.0.5 build byte for byte (5,441,575 bytes). The root request took 0.289 seconds in this run. The branch preview changes `index.html`, `core/announcement-ui.mjs` and `core/desk-ui.mjs`. The separate offline preview passed voice panel, zoom, approval, simulated office, saved-task recovery and phone pickup checks without external requests.

## Android and Windows over USB

30 December 2026 IST · [Account application](https://github.com/Sudharsan-M-16/mudichachu/commit/bb8d528aa3243043376dc573559f1251dce0a1b0) · [Database checks](#neon-storage-trial)

The owner tried both roles with step-by-step guidance. Android Chrome used the student login and Windows Chrome used the office login. The phone reached FastAPI on the laptop over USB. The server listened only on loopback and used the existing Neon database. Access was limited to 15 minutes with two fictional accounts. Render stayed closed and Sarvam inference was off.

The owner saw an empty inbox and then one request after explicit submission. Read-only checks compared the texts without logging them.

| Stage | Observed in the database |
|---|---|
| Submitted | One saved item and one received ticket. The office copy matched the approved message. The student task was still open. |
| Seen | Staff marked the request seen. The student task remained open. |
| Final state | The ticket was resolved and contained Window 5. The student had no review pending, both checklist items were checked and the task was marked completed. |

At expiry the service removed the USB mapping, stopped the local server, deleted the invitation files and retired the two temporary identities and their test data. A separate TLS check found zero accounts, desks, reply permits, audio records, spending pools, participant grants or active rate buckets. The database schema and restricted runtime role remain. The original SQLite desk was outside the exercise.

One owner performed the assisted exchange. The final state confirms the fictional completion was saved. Device reload and manual sign-out were not independently observed during this exercise. The automated checks below cover reload, process restart, isolation and recovery. Independent participants have yet to try the workflow.

## Neon storage trial

29 December 2026 UTC · [Application code](https://github.com/Sudharsan-M-16/mudichachu/commit/bb8d528aa3243043376dc573559f1251dce0a1b0) · [Setup and recovery](DATABASE.md) · [Local database suite](../tests/optional_postgres.py)

The owner confirmed Free during setup. A read-only SQL probe matched the requested project and endpoint in Oregon on PostgreSQL 18. The client verified the hostname and certificate chain. A separate handshake negotiated TLS 1.3. The backend view reported no TLS on its own connection, so the transport evidence covers the client to the Neon endpoint only. The application used a restricted runtime role. The database was live, FastAPI listened on loopback, and inference stayed off.

| Check | Observed result |
|---|---|
| Migration | A fresh fictional SQLite fixture supplied four accounts and a private desk. Its source digest stayed unchanged. Old keys failed. The existing user installation was excluded. |
| Exchange | Isolated 390 px student and 1440 px staff Chromium profiles completed the flow in 102.196 seconds. Approval alone left the inbox empty. Only an explicit submission delivered the copy. The office received no private scholarship note. The student reviewed the reply, checked both steps and confirmed collection before reload and sign-out. |
| New server process | Fresh sign-in recovered two student items including the completed Window 5 task. The other office saw an empty queue. Each role was denied the other route with HTTP 403. |
| Limits | A one-request bucket still rejected a second request after the pool reopened. Five concurrent simulated reservations took three slots at three units apiece under a ten-unit limit. No model transport ran. |
| Restore | A private snapshot restored four accounts, two desks and three debits to a disposable local PostgreSQL instance. Old logins stayed disabled. A new login recovered the completed task and could not reopen the closed spending pool. |
| Cleanup | A fresh check found zero accounts, desks, reply permits, clips, spending pools, participant grants and active rate buckets. The schema and restricted role remain for a future authorized exercise. |

**Measurements.** A single-query read transaction had a median warm time of 1,832 ms before batching and 1,099 ms after, with three observations each. The browser run had 38 successful API responses with a median of 2,441 ms and a nearest-rank 95th percentile of 4,852 ms. This is one network path from a laptop to Oregon. The multi-second delay is a limitation. It is not a production capacity estimate.

**Failures retained.** Initial browser authorization expired. The owner supplied the direct profile through a hidden local prompt. The driver's default certificate directory caused a verification failure. Using the distribution CA bundle resolved it without relaxing TLS. Neon rejected a pre-hashed role password at commit. A read-only check showed both schema and role absent before the corrected setup. Earlier local tests exposed expired clip visibility, overbroad access during the quota check, a resettable counter, profile substitution, inherited connection overrides and accidental use of a database URL as a file path. The regression suite covers these cases.

This was automated browser and database evidence. The earlier supervised Render trial used a separate temporary store. A continuously hosted account application, independent human trials and hosted inference remain open.

## Office submission and reading review

29 December 2026 · [Branch after v1.0.5](https://github.com/Sudharsan-M-16/mudichachu/tree/redesign/finish-it) · [Cases and misses](../eval/report.md#document-choices-and-responsibility) · [Provider evidence](FINAL-ACCEPTANCE.md)

| Check | Evidence |
|---|---|
| Student and office | Two local profiles covered approval, **Save to My Desk**, **Review office submission**, explicit delivery, the approved title and message, a reply and pickup. Saving alone left the staff inbox empty. A private note stayed private. Separate flows covered a linked reply, follow-up edits, thread changes and a simulated conversation at two widths. |
| Private announcement | [Original and dashboard WAVs](PICKUP-UPDATES.md#dashboard-reconciliation) both finished playing. Only reviewed text crossed profiles. The student saw the hold, confirmed Window 5, checked the bag again and confirmed collection separately. A reload retained the decision. The owner verified clarity and direction independently of browser playback events. |
| Accessibility | Automated scans found no violations across 27 general and 15 focused sample views, 24 student views, nine follow-up views and three office audio views. The comparison fitted 320, 390 and 1280 px. Automated scans cannot measure spoken comprehension or replace assistive technology trials. |
| Boundaries | Account, office, budget and session tests used fictional inputs. An isolated V5 preflight checked local prerequisites. No signing, provider socket, API dub or new inference. Existing recordings, dashboard evidence and credentials stay private. |
| Deployment | A signed-out comparison matched 86 published files against a clean build of `f8f0182`. The locked v1.0.4 Render desk returned HTTP 200 offline/closed on `/health`, 503 on `/ready` and 403 at the desk and account state. No hosted exchange was repeated. The earlier [hosted result](#hosted-practice-desk) used automated profiles after the owner checked both sign-ins. |

**Mobile timings.** [Browser measurements](../tests/browser-performance.js) on cold, cache-disabled Chromium at 390 px, 4× CPU slowdown, 150 ms latency and 200 kB/s download. Medians of three runs per build on the same local HTTP/1.1 server.

| Build | Typing available | Voice available | Other tools available | Largest contentful paint | Layout shift |
|---|---:|---:|---:|---:|---:|
| Published source | 1,595 ms | 1,621 ms | 4,870 ms | 1,624 ms | 0.00024 |
| Review branch | 1,593 ms | 1,620 ms | 4,902 ms | 1,608 ms | 0.00024 |

Some earlier local runs missed the first-use controls at the observation point on both builds. Their diagnostic logs were retained. Repeating with persistent HTTP connections loaded all modules. The small timing differences do not establish an improvement. Full tools still took about five seconds under this throttle. These are lab results, separate from the owner’s Windows and Android recording, playback and discard checks. The independent reader and full physical handoff exercises remain outstanding.

On the actual signed-out v1.0.5 website, a separate three-run check at the same mobile settings measured 957 ms median to typing and voice, 2,665 ms to the other tools and 1,908 ms to largest contentful paint. Different delivery and transfer sizes preclude a branch speed comparison.

The following release entries are historical snapshots.

## Release freeze

29 December 2026 · [Implementation 869b814](https://github.com/Sudharsan-M-16/mudichachu/commit/869b814) · [Evaluation and misses](../eval/report.md#search-and-reading-decisions) · [Previous release](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.4)

| Check | Observation |
|---|---|
| Clean checkout | Locked offline dependencies, 626 Python tests, an additional optional WebSocket test, 187 JavaScript tests and 11 offline evaluation programs passed. Combined Python statement and branch coverage was 94%. There was one Starlette TestClient deprecation warning. The dependency audit reported no known vulnerabilities in 27 packages. |
| Focused checks | 162 Python and 50 JavaScript tests passed. These overlap the full suite. The [account limit checks](../tests/test_allowance.py) exercised concurrent reservations, blocked access after a preview, wrong role and office, expiry, rotation, restart, failed dispatch and restoration with closed grants. All provider transports were simulated. |
| Corrections | A visitor document job initially returned 503 during polling. The [regression](../tests/test_budget.py) verifies one visitor charge and separate operator counters for submission, status and results. A Hindi conjunction also allowed a signature to change documents. [Tests](../tests/test_reading_fidelity.py) exercise the repair and preserve the existing missing-term warnings after an intermediate duplicate warning. |
| Public sample | [Search](../tests/browser-study.js) verified both rankings at 320, 390, 768 and 1440 px. Additional browser checks covered nine typed and nine example drafts, local voice correction, denial, explicit submission, replies, changed pickup instructions, completion and reopening. Moving between the v1.0.4 and candidate builds retained the stored task bytes through handoff and completion. Only the source matcher changed among the 86 published asset paths. |
| Accessibility | 27 general axe scans, 15 targeted search, notice and receipt scans and nine account scans reported no violations. The first combined run expected a translated receipt with the guide still on English. After explicitly choosing Tamil or Hindi all checks completed. These automated scans cannot measure fluent comprehension or assistive technology usability. |
| Private browser checks | Isolated profiles exercised accounts, threads, reply links, leave, pickup, announcements, voice questions and both conversation layouts on loopback. Speech and agent transport were simulated. The portable desktop and 390 px preview loaded all 12 tour images, opened the voice panel, exercised approval and resumed a saved task with zero remote requests. |
| Local containers | At 0.1 CPU and 512 MiB, the locked desk, two simulated TLS profile layouts and the separate connector discovery and fictional handover checks started in 7.68–8.53 s. Peak memory across the five runs was 45.6 MiB. A separate volume drill passed restart, invalidation of prior sessions and backup recovery with replacement keys. These are local measurements. |
| Data boundaries | The release checks covered 425 tracked files, 1,581 reachable blobs at implementation time and 86 public assets. All five operator ledger digests remained unchanged. No signing call, inference, new dubbing attempt, managed-agent execution or account provisioning on a hosted system was part of this freeze. |

## Hosted practice desk

On 29 December the owner ran the restricted v1.0.4 image on Render Free with inference disabled. The HTML matched the reviewed build. Anonymous list requests returned 401. Both accounts could read their own lists, and each received 403 for the other role. The owner confirmed the expected Android and Windows role views and an empty inbox.

With owner approval, two isolated Chromium profiles (390 px student and 1440 px office) performed the fictional exchange over HTTPS in 44.209 seconds. The office saw neither the private note nor the approved draft before submission. After submission it saw exactly one ticket with the approved subject and body. Office resolution left the student's task open. A Window 3 to Window 5 bulletin paused readiness. The clarification stayed unsent. Both sources remained available. The student selected the revised instructions, checked the ID again and explicitly recorded completion.

A reload and a fresh authenticated read confirmed two student records, one shared ticket, two checked steps and the completion record. One recognized handover requirement is a separate count from the number of tickets. It does not establish how many documents a person still lacks. Both automated clients signed out.

The owner removed `DESK_WINDOW` and redeployed the existing build. Signed-out HTTPS checks at 12:39 and 16:31 UTC bracketed the original 13:36 UTC expiry. Both found `/health` 200 with offline mode and a closed window, `/ready` 503, and `/` and `/api/state` 403. Responses were non-cacheable, with no session cookie, redirect or cross-origin allowance. Early closure was observed. Expiry itself is covered by [local tests](../tests/test_render_desk.py). The full hosted exchange was automated. No independent physical end-to-end trial, durable hosted storage or real administrative delivery is claimed.

## Reviewing office instructions

29 December 2026 · [Application revision](https://github.com/Sudharsan-M-16/mudichachu/commit/a517814) · [Public release checks](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.4) · [Operator guide](RENDER.md)

| Check | Result |
| --- | --- |
| Clean clone with locked offline dependencies | 603 Python tests, one additional optional WebSocket test, 181 JavaScript tests, 11 offline evaluation programs, lint and syntax checks passed. Combined statement and branch coverage of the Python application was 94%. One Starlette TestClient deprecation warning. The locked dependency audit found no known vulnerabilities among 27 packages. |
| [Preservation checks](../eval/report.md#office-instructions) | 28/46 to 46/46 development and 13/28 to 28/28 transfer on developer-authored cases. A separate earlier check failed on an amount due, then passed after separating price and date cues. The [old four-question set](../eval/source-search.md#current-replay) fell from one local match to zero. |
| [Notice review](../tests/browser-notice-tasks.js) | Reproduced a hidden prohibition, a clipped exception and an ignored conflict beyond the eighth date. Verified both receipt instructions, an explicit incomplete-preview warning and a blocked shortcut. Mock page responses with missing usage, inconsistent counts or hidden separators left the draft unchanged. |
| [Office receipt](../tests/browser-staff-check.js) and [search comparison](../tests/browser-study.js) | Verified at 320, 390, 768 and 1440 px. Editing removes the previous reading and approval. Replay compares all four historical rankings with current search and never sends a question. |
| [Browser profiles](../scripts/browser_accounts.py) | Passed account separation, threads, reply links, leave, pickup, revised announcement, single voice question and two conversation layouts. Voice transport was simulated. A separate local five-second English video echo at 390 and 1440 px exercised text-only staff review, changed instructions and repacking. No dubbed audio was produced. |
| Accessibility | 18 general public, 15 targeted receipt, search and reading, and 9 sign-in and account axe scans returned no violations. An extra combined script stopped on a draft replacement prompt and later expected a translation with the language still on English. The individual flows select a language and run the checks in context. Automated scans cannot establish human usability. |
| [Cold loads](../tests/browser-performance.js) | Three local, uncompressed 390 px loads at 4× CPU slowdown, 150 ms latency and 200,000 bytes/s. Median text 1.61 s, voice 1.64 s, largest paint 1.63 s and full desk 4.87 s. Single-trial extra preload options saved little initial time and delayed the full desk. The loading order stayed unchanged. See the release receipt for signed-out host timings. |
| Isolated Docker checks | At 0.1 CPU and 512 MiB the closed desk, two account layouts, separate connector discovery and fictional reader took 7.04–8.71 s to start locally and peaked at 45.2 MiB. An additional sign-in accessibility run reached 45.5 MiB. These timings exclude Render scheduling and builds. |
| Privacy and recovery | The five existing account ledgers were unchanged. The dedicated key check used only the isolated local pilot process. No signing request, grant creation, paid inference, external connector or hosting change. The [portable review](../tests/browser-private-preview.js) opened offline with 12 tour screens, zoom, approval, simulated office, saved task recovery and phone layout. |

The [previous release](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.3) records the first closed deployment rehearsal. The sections below preserve the earlier results.

## Isolated service rehearsal

29 December 2026 · [Implementation 56cfe80](https://github.com/Sudharsan-M-16/mudichachu/commit/56cfe80) · [Reproduction](RENDER.md#reproduce-locally) · [Prior release](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.2)

| Local check | Observation |
| --- | --- |
| Docker, one worker at 0.1 CPU, 512 MiB, read-only root and non-root UID | Closed 40.4 MiB peak. Two browser runs reached 44.7 and 45.0 MiB. The local service responded after 7.73 and 8.10 seconds. Local startup excludes cloud scheduling and build time. |
| Student and staff | Independent Chromium profiles at 1440 and 390 px, then 320 and 1440 px. Checked conflict, approved submission, private note isolation, staff keyboard focus, reply, review, checklist export, completion and sign-out. Temporary HTTPS terminated on loopback. |
| Separate connector | Local discovery and fictional grant reached 41.3 and 43.6 MiB. Eight read-only tools, anonymous denial and exact equality with the two-ticket report. No remote Cowork invocation. |
| Security and recovery | Closed boot, exact origin, no CORS, login limits, API concurrency, role checks, stale edits, expiry, revocation and protected cookies. Separate local persistent volume restored saved work with replacement keys and denied prior keys. |
| Public desk | At 320, 390 and 1440 px the returning illustration, exact stored records, editable examples, date selection and approved copy passed. Eighteen automated accessibility scans reported no violations in the tested views. |
| Failures retained | Copied code initially inherited owner-only file modes. The image omitted the scene artwork. Two simultaneous logins could exhaust the connection limit while loading modules. Fixed code permissions, included the exact image, separated request slots and allowed short private caching of static assets. No cloud result or participant evidence inferred. |

## Returning to the desk

29 December 2026 · [v1.0.2 release and deployment evidence](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.2) · [Changes since v1.0.1](https://github.com/Sudharsan-M-16/mudichachu/compare/v1.0.1...v1.0.2) · [Local evaluations](../eval/report.md#returning-to-the-desk)

| Check | Evidence |
| --- | --- |
| Clean application revision `992a328` | 564 Python tests, one optional socket test, 172 JavaScript tests and 11 offline evaluation programs passed. Application coverage including branches was 94%. One Starlette test client deprecation warning. The dependency audit found no known vulnerabilities or adverse statuses across 27 packages. |
| [Returning welcome](../tests/browser-welcome.js) | The earlier site hid the illustration after two saves. At 1440, 390 and 320 px the fixed homepage displayed it, retained both tasks byte for byte and preserved an unfinished Tamil note across navigation. Opening My tasks, using the keyboard and moving back and forward kept the correct view. |
| [Cold mobile timing](../tests/browser-draft-timing.js) | Three local Chromium loads at 390 × 844 px with cache disabled, 4× CPU slowdown, 150 ms latency and 200,000 bytes/s download. First visible wording took 1,638–1,661 ms from navigation. The full desk became available at 4,769–4,812 ms. The [standalone preview](../tests/browser-private-preview.js) exercised the desk, restored a task and opened pickup in its phone view with zero external requests. |
| [Draft and handoff](../tests/browser-local-dates.js) | Three widths, nine individual date choices and three approved submissions. The simulated office received the edited message. The original Tamil note and earlier English suggestion stayed out of its inbox. Other checks covered multilingual examples, voice denial, late permission, editing, role separation, revised pickup and persistence. Eighteen automated accessibility scans reported no violations in the views tested. |
| Authenticated application | Separate local profiles exercised student and staff handoff, a reply link, leave, pickup and a revised bulletin over loopback TLS. A separate offline voice question and two [SDK conversation rehearsals](../tests/browser-conversation.js) used simulated services. Both phone and desktop rehearsals supplied reviewed Window 5, the original ID and the conditional letter. |
| [Live boundaries](COMPETITION.md#live-boundaries) | Owner-reported Windows Chrome recording, clear playback and discard of natural Tanglish on v1.0.1. Dedicated credential file readable only through the private pilot check during this review. No credential authentication, signing or new provider trial. No Android or independent reader result. |
| Failures retained | Earlier relative dates and combined quantities missed their intended behavior. An older test expected four missing-document warnings and now also needs the actor warning. An initial release scan flagged the dummy credential in a test. The test now generates the assignment from a fictional constant. The unmodified scanner passed the clean checkout. |

The [release receipt](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.2) records the final revision, CI, public files and signed-out checks separately from the local results.

## Follow-up release

29 December 2026 · [v1.0.1 deployment and CI receipt](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.1) · [Changes from the preserved baseline](https://github.com/Sudharsan-M-16/mudichachu/compare/v1.0.0...v1.0.1) · [Paired evaluation](../eval/report.md#follow-up-checks)

| Scope | Observed evidence |
| --- | --- |
| Application `253f664` | A clean checkout with no operator environment passed 516 Python tests, one optional socket test and 168 JavaScript tests. Python app coverage including branches was 94%. One Starlette test-client deprecation warning. Dependency audit reported no known vulnerabilities or adverse statuses in 27 packages. |
| Browser | Nine example reviews and nine typed examples, voice correction, denial, late permission, approval, staff handoff, revised instructions and persistence. [Role changes](../tests/browser-role-switch.js) hide the private task count and clear previous status. [12 source searches](../tests/browser-source-evidence.js) preserved the original lines and browser state at 1440, 390 and 320 px. Eighteen automated accessibility scans found no violations in the tested views. |
| Local account app | Separate profiles exercised a thread, guest link, pickup, changed announcement and leave over local TLS. A simulated voice question played locally and required fresh consent. A delayed advisory was discarded on edit. Five local Chromium page loads at widths from 320 to 1440 px took 91–101 ms. These timings exclude public network latency. |
| Initial failures | The clean conversation fixture lacked its pinned SDK archive. A Chromium network change interrupted login. A later voice-question run timed out after submitting the question. A direct loopback check passed with additional assertions for unknown pickup, clearing the answer on reload and preventing another turn. The verified SDK archive enabled desktop and mobile simulated conversations. |
| Office connector `23c2d4d` | 29 local checks passed. The isolated [registration preview](COWORK.md) exposed only eight read-only tool definitions to a separate HTTPS client. Registration, data access and a provider-generated handover are distinct checks. |
| Registration outcome | The owner saw a blocked connector after a save error. All nine requests before revocation were operator checks. No additional request reached the tunnel. A final revoked-key check returned 401, then the tunnel closed. No Cowork read of application records. |
| Isolated hosting rehearsal `50359fd` | 38 connector and handover checks passed. Four offline container boots with no external network matched the two-request staff view, refused the previous credential after restart and refused operation 41. Discovery had no records. No Render service was created. |
| Regressions preserved | A midnight change affected a reviewed report, a queued operation could outlive the operator's approval and credential files could be created under the checkout. All three cases now fail closed. An offline image build missed its dependency cache with private file modes. A clean Git archive built from the pinned layers. |

The linked release receipt is the record for the final commit, clean build, public asset comparison and signed-out interaction checks. Earlier results below retain their original scopes. No live voice, independent language assessment or competition credit follows from the simulated checks.

## Competition release

29 December 2026 · [Release receipt](https://github.com/Sudharsan-M-16/mudichachu/releases/tag/v1.0.0) · [Source changes](https://github.com/Sudharsan-M-16/mudichachu/compare/e22d188...bfe5d12) · [User journey](COMPETITION.md)

The clean local build at `d2cb37e` ran without the operator’s environment, accounts or ledgers. The website copy and five desktop and mobile screenshots followed at `bfe5d12`. The release receipt identifies the final revision, independent CI and deployment checks. Keep these observations separate from earlier pilots.

| Check | Result |
|---|---|
| First clean checkout | 475 Python tests, 1 optional socket test and 158 JavaScript tests passed. 94% combined statement and branch coverage for the Python app. One Starlette test-client deprecation warning. Ruff, syntax, history scan, Pages reference checks and ten offline evaluation programs passed. |
| Signed-out sample on loopback | [Nine example reviews and nine typed cases](../tests/browser-languages.js) at 1440, 390 and 320 px. [Reviewed voice](../tests/browser-voice-followup.js), [delayed loading](../tests/browser-voice-loading.js), [notice language changes](../tests/browser-notice-reading.js), [simulation](../tests/browser-public-request.js), [pickup](../tests/browser-update.js) and both tours passed. Speech and microphones used doubles. |
| Accessibility | 18 axe scans across three widths reported zero violations in the selected states. Keyboard, focus, zoom, mobile reflow and cancellation were exercised in Chromium. One test wrapper returned 143 on cleanup. All nine individual browser results were present, and the browser and loopback server had stopped. |
| Cold-load observations | 390 × 844, DPR 2, cold cache, 4× CPU slowdown, 150 ms latency and 200,000 B/s down. Three-run medians in ms were 1,612 for typing, 1,645 for voice, 1,632 for LCP and 4,772 for all tools. CLS 0.00024. A [separate run](../tests/browser-draft-timing.js) showed suggested wording at 1,653 ms median. These figures precede the copy-only website change. |
| Server | [Disposable accounts](../scripts/browser_accounts.py) exercised separate profiles, thread, private link, leave, collection and revised announcements over local TLS. The voice question and reviewed conversation used isolated doubles. Real provider audio remains untested. |
| Recovery | [Docker drill](../scripts/container_check.py) verified allowed files, a non-root worker, restart, restored data, rejected stale sessions and replacement keys. With networking disabled, image construction failed to retrieve an uncached wheel. The normal locked dependency build succeeded and the service ran in offline mode. |
| Limits | [Release probes](../eval/report.md#competition-release) include five local lookup misses. No physical phone, natural speech, independent participant or hosted office result follows from scripted checks. |

## Voice-first release checks · 28 December 2026

Application `09378f8249aebc231e60c4783f3941aac4bb94c6` on `redesign/finish-it`. [Scope and remaining acceptance](COMPETITION.md). These are local engineering checks unless explicitly labeled.

- A fresh clone with no credentials passed 452 Python tests, one optional socket test and 153 JavaScript tests. Combined statement and branch coverage was 94%. The FastAPI test client emitted one Starlette deprecation warning about httpx. Ruff, JS syntax, six JS evaluations, the three offline Python evaluations and the release scan including history passed. The build contained 86 Pages files.
- [Chrome voice and handoff](../tests/browser-voice-followup.js) at 320, 390 and 1440 px verified correction before save, preservation of both dates, review before approval, separate submission, private source isolation and return to the desk. The language suite exercised nine reviewed examples and nine separately typed cases. Nine widths passed navigation and layout checks. Eighteen local axe scans reported no violations across the home screen, open voice panel, editor, review, simulated office and notice. This does not establish full accessibility.
- The first regression showed a private calendar edit appearing in the simulated office. [The ticket now snapshots a reviewed deadline](../tests/public-request.test.mjs) from the approved message only. [Slow module loading](../tests/browser-voice-loading.js) exposed an inert save action, and combined notes over 1,200 characters had no visible explanation. Both failures were reproduced and the corrected paths passed. The voice panel offers one stop action during recording. Interrupted dictation, denied or late microphone permission, discard and local playback used synthetic input. No installed pack or natural conversation is claimed.
- [Cold browser probe](../tests/browser-performance.js) with an empty cache at 390 × 844, DPR 2, 4× CPU slowdown, 150 ms latency and 200,000 bytes/s down. Three-run medians were 1,598 ms to typing, 1,628 ms to voice controls, 1,624 ms LCP, 4,746 ms to all tools and 0.00024 CLS. A separate [three-run probe](../tests/browser-draft-timing.js) reached suggested wording at 1,659 ms median. These are lab observations.
- [Direct file check](../tests/browser-private-preview.js) verified desktop and phone, all 12 tour screens, image zoom, focus, pickup, local storage and zero remote requests. An earlier frame refused automatic focus. Explicit dialog focus passed. The portable review package played all three films, loaded 43 master caption cues and fit 15 reader card layouts. Independent reader sessions remain unmeasured.
- The [account browser harness](../scripts/browser_accounts.py) exercised isolated profiles, thread, guest link, leave, pickup, revised announcement, voice question and synthetic conversation. The [TLS comparison](../tests/test_connector_tls.py) matched all eight tool results to scoped fictional records and the staff handover. [Conversation checks](../tests/browser-conversation.js) covered reviewed Window 5, the original ID, conditional letter and cancellation. No hosted Cowork request, live conversation or dubbed output was used.
- Signed-out baseline `e22d188` matched 85/85 published assets. The public language and notice journeys passed before the branch update. This is evidence for that baseline only.

## Delivery checks · 28 December

380 Python tests passed with one Starlette deprecation warning. One optional loopback socket test and 130 JS tests passed. Local TLS isolated-profile browser scenarios passed for pickup, Reply Link, announcement and leave. The announcement scenario also checked the revised source in Shift handover. The voice-question browser used an isolated local double. No new live calls. Six new dubbing failure cases and an interrupt regression failed before repair and passed afterwards.

Three Chromium cold visits per version at 390 × 844, DPR 2, CPU slowdown 4, 150 ms latency, 200,000 bytes/s down. The [in-page timing probe](../tests/browser-draft-timing.js) pastes the same fictional certificate note and selects the first available wording action. At `3189283`, editable wording appeared in 4281, 4270 and 4269 ms. At `6e4e748`, read-only wording appeared in 1576, 1581 and 1577 ms. The desk finished at 4280, 4291 and 4292 ms. This measures earlier visibility only. A separate no-input probe measured median voice availability at 1549 → 1550 ms and full controls at 4167 → 4307 ms. The latter remains a regression to watch. An earlier locator-based timing run waited for navigation and missed the preview. The new probe measures from inside the page on both builds.

Chromium at 320, 390 and 1440 px checked Escape, hidden sensitive examples, unchanged editable copy, date review, no auto-save, proxy questions, decision uncertainty and stale-answer recovery. The preview dialog had zero axe violations in those three scans. These are scripted checks. Physical hardware and human language assessment remain open.

## Signature follow-up · 28 December 2026

GitHub [CI](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52278353359) and [Pages](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52278353356) passed for the initial Signature release at `0d3ac8d`.

The next local build passed 126 JavaScript tests and 38 targeted backend tests for announcements, dubbing and pilot restrictions. Chromium exercised navigation, follow-up editing, saved source text, explicit date replacement, approval and separate handoff, bulletin conflict, desk recovery and notice selection. The follow-up flow passed at 320, 390 and 1440 px. No participant or fluent-language result is inferred.

A five-second fictional English bulletin returned “Certificate pickup has moved from window 3 to window 5.” Saaras v4 took 417 ms in this one test. The separate Tamil dubbing pilot stopped at job creation. The local gateway returned 422. The upstream reason and billing are unknown. One creation attempt, zero uploads, starts, polls, exports or downloads. No retry and no Tamil output.

## Signature review · 28 December UTC

[Review the design](SIGNATURE.md) on `redesign/signature`. Application `c38e24c` follows `f5cece9`. This entry covers offline fixtures, simulated speech and isolated local installations. The private branch has no public deployment or new live model results.

### What changed on the screen

- [First use](../tests/browser-signature.js) covered 320, 360, 390, 430, 768, 1024, 1440, 1871 and 2240 px. The reported 1871 × 782 window was also checked separately. The pickup ticket stays out of the opening view. The editor, microphone and primary actions were in reach without horizontal scrolling. [Navigation](../tests/browser-signature-navigation.js) and both zoomable tours were exercised with keyboard controls.
- [Early input](../tests/browser-first-paint.js) reproduced lost typing and unavailable voice controls while the full entry module was delayed. The revised editor keeps typed text and a reviewed Tamil correction using a speech double. A [separate account test](../tests/browser-desk-load.js) delayed the list and returned a 503. Text survived, writes stayed locked and an explicit refresh recovered the workspace.
- [Pickup review](../tests/browser-pickup-focus.js) put the collector choice 295, 119 and 7 CSS pixels below the visible dialog at 320, 360 and 390 px. The choice now fits on opening at all eight tested widths. At 390 px the save button’s bottom moved from y=881 to y=767. A second edit initially reused a stale record. An in-dialog correction now sees its own save while an external edit still blocks stale changes.
- The changed-counter ticket brought **Compare update** ahead of the packing actions. Measured from the task’s top at 390 px, the button moved from 351 to 222 px and the first checkbox from 968 to 752 px. At 320 px these moved from 427 to 247 and 1077 to 811. These positions say nothing about human completion times. The former small-text contrast was 4.33 to 1. The [updated test](../tests/browser-update.js) requires at least 4.5 to 1.
- [Question recovery](../tests/browser-ask-recovery.js) caught a late dialog close stealing focus, a lost draft and a visit-time control error during development. At 320, 390 and 1440 px review links now preserve focus, private edits and the original checklist. No answer approves an update or completes a task.

### Browser and integration evidence

Across integration runs, 33 distinct public browser scripts completed, including the performance probe. Two earlier grouped runs timed out on the first request and source screens. Both passed separately and in later groups. The cause of those timeouts remains uncertain. The independently reproduced input failures above have dedicated regressions.

Post-fix axe checks on the sample returned zero reported violations across 110 state scans (24 + 32 + 36 + 18, including overlapping states and widths). These scans and keyboard and reduced-motion checks cover specific pages. Physical-device, assistive technology and fluent language reviews are separate.

Six isolated [local HTTPS journeys](../scripts/browser_accounts.py) covered account separation, the reply link, a two-way thread, pickup, a changed announcement and HR leave. A separate HTTP voice-question run used simulated transport. No hosted backend, institutional delivery, public link exposure or paid requests were tested here.

A clean local clone with locked, cached dependencies passed Ruff, JavaScript syntax checks, 124 Node tests, 374 Python tests, the additional optional voice-socket test and Pages and history screening. Branch-aware coverage of `app` reported 94%. Starlette warned about its TestClient use of httpx. These are local results. Hosted CI has not run for this private checkpoint.

### Cold mobile load

[Chromium probe](../tests/browser-performance.js), three fresh 390 × 844 profiles per build, DPR 2, cache off, 4× CPU throttle, 150 ms latency, 200,000 bytes/s down over uncompressed local HTTP. Each time is the median in milliseconds. The probe sees when the controls accept input, without starting the microphone.

| Revision | Type | Voice control | Make a draft | Largest paint | Layout shift | Transferred bytes |
|---|---:|---:|---:|---:|---:|---:|
| `f5cece9` | 3154 | 3154 | 3154 | 1360 | 0 | 547459 |
| Signature with refreshed tour | 1511 | 1514 | 4186 | 1544 | 0.000069 | 727860 |

A student can begin the note earlier. The full controls took 1032 ms longer and the sample loaded 180401 more bytes. Preload experiments gave little gain or slowed capture. The standalone private file embeds assets, so these network observations do not describe opening that file or the public host.

### Decision checks

- [Readiness](../eval/pickup.mjs) produced 0 incorrect ready decisions in 12 cases, compared with 9 for the document-mention baseline. [Additional cases](../eval/pickup_acceptance.mjs) matched 22/22 with no false ready decision.
- [Desk prompts](../eval/desk_questions.mjs) matched 24/24. The [transfer set](../eval/desk_transfer.mjs) still answered only 6/7 eligible questions and gave 0/18 unsupported positive answers. “Would it be a waste of a trip?” was withheld. The new recovery lets the person rephrase it. [Travel estimates](../eval/visit_time.mjs) matched 20/20 with 0/15 unsupported positives.
- [Workflow checks](../eval/workflow_eval.py) matched 11/11 evidence and 3/3 notice fixtures. The naïve comparison allowed eight false accepts and the verbatim check zero. [Reply scope](../eval/reply_scope.py) matched 16/16. [Source lookup](../eval/source_lookup.mjs) replayed the previously recorded four-question comparison. It made no new provider calls.


## Voice-first branch · 28 December UTC

Application `407ef9c` on `redesign/finish-it`. These observations are local. The public site and cumulative Sarvam accounting are unchanged.

- [First visit](../tests/browser-first-use.js) originally exposed the staff controls or pickup example immediately. An empty draft also created a task during development. The revised [draft path](../tests/browser-finish.js) offers example text only on request. A note opens an editor in one action. Playwright checked source comparison, edits, approval, an empty simulated inbox before handoff and reload. The nine first-visit sizes include 1871 × 782 and 320 × 640. The pickup stayed hidden until opened, then measured at least 250 px wide without horizontal overflow.
- [Draft checks](../tests/first-draft.test.mjs) include a ten-example diagnostic set. The first pass matched 6/10. Two English and Tanglish questions, an uncertain submission and a verification-code exclusion failed. The same ten passed after repair. These are development regressions. The manual path can repeat original words, so only use fictional details.
- [Voice checks](../tests/browser-public-voice.js) exercised recording, playback, denied and late permission, correction and discard with synthetic browser input and a stand-in for installed speech recognition. [Collection slip](../tests/browser-pickup-sample.js) downloaded without changing a missing item. Self-collection removed the option.
- Across the integration runs, 27 distinct static browser scripts completed, including the performance probe. An ambiguous Finance selector was scoped to the badge. In the last [local performance run](../tests/browser-performance.js), all four loads reported zero layout shift. Three throttled 390 px loads reported largest contentful paint of 1348, 1368 and 1348 ms. A separate local axe scan found a task-count accessible-name issue and a heading-order issue. After repairs it reported zero violations across eight states at each of 1440, 390 and 320 px. This covers only those states and automated rules.
- Six isolated local HTTPS journeys passed with disposable profiles and no live provider traffic. These covered accounts, a scoped link, a two-way thread, pickup, a changed notice and HR leave. The first thread run misclassified local HTTPS as an upload. The first pickup and leave checks missed the relocated action or selected an ambiguous template. The reruns used the approved origin, blocked unexpected uploads and scoped actions to the correct view. A separate voice-agent check used simulated transport.
- A fresh local clone passed 374 Python tests with one Starlette test-client deprecation warning, 94% combined coverage, 122 JavaScript tests, offline evaluations, syntax and lint checks, isolated account smoke and release scans of 79 public assets. The optional voice socket test passed separately. The earlier indirect desk question remains unanswered (6/7 eligible). No new live attempts, independent participant results, fluent ratings or physical microphone evidence.

## Visit time · 27 December UTC

- [20 authored cases](../eval/desk.md#time-before-closing) went from 3 matching before the new feature to 20 after. The old reader showed ready with 25 seconds left. The new check withholds that answer. The earlier 24 questions and 22 visit cases still pass. The indirect question in the second set remains unanswered.
- [Playwright](../tests/browser-visit-time.js) reproduced the missing action, then found an English selector over a Hindi response. After both repairs, the new question, native digits, shortfall, exact tie, editable draft, expiry, recheck, and absence of task writes passed at 1440, 390 and 320 px. A separate local axe run reported no violations across four states at each size. Fluent and physical checks remain open.
- [Two accounts on isolated loopback HTTPS](../tests/browser-announcement.js) checked a 100-minute estimate at 11:10 AM for a 1 PM close. The office then shared a revised counter. The old student view required refresh and the held visit offered no time check. The original review, packing reset and requester completion still passed. No new Sarvam calls.

## Two screen tours · 27 December UTC

- [The pickup tour](https://sudharsan-m-16.github.io/mudichachu/#window-tour) uses six cropped views of the fictional local session. Its pictures are static. The [public exercise](https://sudharsan-m-16.github.io/mudichachu/#pickup) lets the visitor make their own decision.
- The [browser test](../tests/browser-window-tour.js) initially found no second story, then missed a completion label. It now checks direct entry after reload, all six images, timed progression, keyboard focus, browser history, widths from 320 to 1,440 px and a working handoff to the exercise. Both tours passed without API calls. The original public lifecycle, first use, pickup, and performance scripts also passed.
- The [optional video check](../tests/browser-film.js) intercepted both player requests locally. The first check closed a frame before it loaded. After waiting for content on both occasions, Escape, history, invalid configuration, user initiation and stopping the tour passed. An early accessibility scan logged a tool error on the loading frame. Scanning after loading yielded no axe violations across six tour states and one simulated player. The site has no configured film URL. This does not establish YouTube playback, human accessibility or language quality.
- At 390 px in three throttled Chromium runs, cumulative layout shift was 0.004 each. Largest contentful paint was 1,596, 1,824 and 1,824 ms. These are local lab observations.

## Words in a pickup update · 27 December UTC

At `3c946b2` [offline CI](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52169838841) and [Pages](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52169838837) passed. All 71 deployed files matched the public build byte for byte. Eleven signed-out browser scenarios passed, including the tour, voice fallback and the pickup change.

- The [18 fictional transcripts](../eval/counter-words.json) compare against a single dated Window 3 instruction. The previous browser matcher offered 1 of 6 correct comparisons and withheld all 12 invalid ones. It also accepted a caption missing both numbers when both English labels were words. The server reproduced the missing-number error.
- The revised browser matcher offered 6/6 and withheld 12/12. [Server checks](../tests/test_announcement.py) and [browser state checks](../tests/announcement.test.mjs) require a separate decision and a new packing check. Neither numbers alone nor an animation grant readiness. These are authored regression cases, separate from speech recognition or a linguistic evaluation.
- The comparison button initially fell below the dialog at 1,440 by 830. [Three browser widths](../tests/browser-update.js) now show the action. Installed readback uses a test double. The first playback test used a native utterance with a test voice object and failed. The updated double covers both interfaces. Replaying or choosing a broken clip preserves a typed correction and clears review.
- A local screen review found a green background hiding the unrelated-update option and the isolated voice pilot summary. Both failures reproduced. The [two-account HTTPS scenario](../tests/browser-announcement.js) now opens the exception by keyboard and verifies that dismissal initially stays disabled. The [voice test](../tests/browser-voice-question.js) also checks visibility.
- A 5-second, 232,319-byte fictional bulletin played locally. Two separate authenticated browser profiles exercised manual English transcription, a restricted text handoff, an English and Tamil question, an editable draft, comparison, confirmation, repacking and requester completion. The fictional clock was 7 January 2027 in India. Two early filming selectors waited for the wrong panel and a hidden history entry. The final recording follows visible controls. No staff video was sent. No live model, translation assessment or participant trial was involved.

## Ask my desk · 27 December UTC

[What to try](ASK-MY-DESK.md) · [Development and transfer evidence](../eval/desk.md) · [Simulated transport tests](../tests/test_voice_agent.py) · [Browser](../tests/browser-ask-desk.js)

- At `ab70537`, [offline CI](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52164153502) and [Pages](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52164153527) passed. Compared 68 deployed files byte for byte and passed ten signed-out browser scenarios.
- Before this change, the task shortcut was missing. Development cases exposed seven unsafe positive answers. After repair all 24 matched expected decisions and the second set recognized 6/7 valid questions, withholding readiness for all 18 others. The indirect phrasing still abstains.
- A delayed on-device pack check originally created an extra recognition instance after Escape. A second test sampled storage before the save completed. Chromium now waits for the saved task and verifies cancellation, review, zero network and stale-state invalidation at 320, 390 and 1440 pixels. Installed speech is a test double.
- A local two-account HTTPS run initially timed out after a packing check. The browser had advanced to January and the server still recorded December. The original save UI could display readiness against an expired stored bag. The desk now holds a clock mismatch over 30 seconds. A disposable test sets both visit clocks, deliberately advances the browser by 25 minutes and restores it. Confirmed the hold, a fresh valid trip, changed task, editable draft, explicit counter change, repacking and student completion. A draft check initially sampled before the server returned. The corrected check waits for the editor.
- On loopback a synthetic WAV and test service exercised playback, consent invalidation, one suggestion, review and manual fallback. A separate local socket test completed one turn and refused a redirect. The first parser test expected a domain error for too many fields. The framework rejected it earlier with 400. The size guard rejected over-limit audio with 413. No remote Voice Agent was contacted.

## Changed pickup counter · 27 December UTC

[Reproduction and boundaries](PICKUP-UPDATES.md) · [Browser example](../tests/browser-update.js) · [Two accounts](../tests/browser-announcement.js) · [Dubbing contract](../tests/test_dubbing.py)

The previous release rejected the new action. Three initial browser-state cases and eight Python cases failed before support. A later search case exposed missing update evidence. A first isolated office test timed out after sharing because the only receipt was inside a collapsed history. Staff now see the exact update on the selected ticket.

- Chromium at 320, 390 and 1,440 px saved a fictional Window 3 checklist, reviewed a silent bulletin, blocked the old check across reload, selected Window 5 and required a fresh bag check. Axe found no violations in four sampled states per size. Inspection also caught and corrected a split Close button.
- Two isolated local HTTPS profiles used typed words. An incorrect Tamil number was withheld. The office shared the English correction. The student reviewed both sources, confirmed the change, repacked and confirmed actual completion. Separate API tests cover stale writes, another office, restart, incorrect source and checked boxes.
- A disposable loopback run sent a five-second synthetic MP4 through the real staff upload form, checked the local digest, played a mock MP4 response and compared a supplied Tamil subtitle. The mock used a tone, with zero speech inference or human evaluation. A sixth multipart field was rejected at parsing with HTTP 400, earlier than the original assertion expected. Fourteen offline transport cases include changed cloning settings, stale and cross-job exports, partial failure and revoked requests.
- Local regression at this checkpoint passed 354 Python and 83 JavaScript tests. A Starlette test-client deprecation warning remains. The earlier frozen 22-case readiness evaluation remained at 22/22 with no false ready results. Those 22 cases do not test the new grammar. Real translation, mobile playback, human comprehension and external backend access remain open.

## Public frontend verification

Revision `8727a853d93bdd138b73a586eb069a15e2a134db` passed [CI](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52161381349) and [Pages](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/52161381358). All 66 public assets matched locally built bytes. Fourteen signed-out scripts covered desktop and mobile, keyboard and first use, personal playback, the tour, custom approval, simulated office, conflicts, reminders, pickup, return reasons, practice, combined visits and performance. This evidence is specific to that revision.

## Direct desk and voice · 27 December UTC

A fresh visitor should see a task field, voice, save and a complete working example before scrolling. The earlier certificate slip was 103 px wide and 2,330 px tall in a 1,871 × 782 viewport. The old first field began at y = 1,498 on a 390 px phone. The [new regression](../tests/browser-first-use.js) checks all four controls and the ticket at nine sizes from 320 to 1,871 px, actual playback progress, navigation, save and reload. The ticket now has a dedicated grid track independent of the staff tool. The tour still uses six local screens. It reports elapsed time immediately.

[Custom request](../tests/browser-public-request.js) used a private fictional task title, a withheld security code, literal markup, a corrected body and a separate submission. The simulated office received only the selected subject and body. The requester reviewed a reply, checked the document, closed the task and reloaded at 1,440, 390 and 320 px. [State checks](../tests/public-request.test.mjs) cover changed words, replay and edits after approval.

[Public voice](../tests/browser-public-voice.js) uses an oscillator and a real browser audio encoder and decoder. It checks denial, delayed permission, playback, discard, an unsupported pack, a simulated installed recognizer, editable Tamil text, cancellation and saving only the typed or accepted words. This cannot establish microphone quality, language availability or recognition accuracy. Automated axe checks across 13 public views at three widths and nine interactive states at two widths reported no violations after heading repairs. Manual device and screen reader trials remain open.

A throttled Chromium run at 390 px exposed a 0.295 layout shift while the initial modules loaded. Reserving the editor and navigation space and prioritising fonts reduced the three repeat observations to 0.004 each. Largest contentful paint was 1,432–1,464 ms and page load 3,082–3,138 ms under this local harness. The main button also moved at its hover edge. It now keeps a fixed hit area. These are lab measurements. They do not measure time saved by a student.

The first pass used the wrong prerequisites for three private checks. Restart needs a previously populated session. The voice exercise needs the mock HTTP transport. A capability assertion still expected six historical pilots. The corrected checks passed after restarting with the same temporary database, using the fictional voice transport and asserting all eight service labels individually. Historical model failures below remain unchanged.

## Source lookup · 27 December 2026

[Paired results](../eval/source-search.md) · [One-use approval and authorization checks](../tests/test_source_search.py) · [Public replay](../tests/browser-study.js)

The first browser exercise exposed a rejected preview for the current reply. The UI now passes an empty notice position for that case. The corrected private fixture checked preview, consent invalidation on edit, one dispatch, service failure and local recovery. Checked the signed-out replay at four widths with the keyboard. Eight additional automated scans reported no violations in the Tamil and Hindi replay views. The live comparison used the app server with four pre-labelled fictional questions and a temporary desk.

## Before going to the office · 27 December 2026

[Measurements, retained failures and scripts](../eval/visit.md) · [Device and participant work](FIELD-TRIAL.md)

Checked a missing-hours question, two separate accounts, an office revision, conditional packing, expiry, and actual requester completion in isolated browser profiles. The one-reply guest route also ran over pinned loopback HTTPS with no provider. Tested sample pickup and staff handouts down to 320 CSS pixels. These are scripted results. No new human or live-service evidence.


## Requests, replies and commitments · 26 December 2026

[Reproduce the release](../eval/closed-loop.md) · [Staff comparison](../eval/staff-reply.md) · [Capability matrix](CAPABILITIES.md) · [Try a reply](https://sudharsan-m-16.github.io/mudichachu/#reply)

| Gate | Observed result | Remaining limit |
|---|---|---|
| Separate accounts | Signed-in student question, assigned staff answer, stale edit rejection, unresolved work preserved, restart and explicit completion | Local installation only |
| Guest answer | Single approved copy, expiry, revocation, concurrent reuse checks, audio preview and review | Link holders have no verified identity. No public sharing service |
| [Guest evidence](../tests/test_link_evidence.py) | Exact written prefix and manual transcript distinguished after five subsequent replies. Date suggestions suppressed. Keyboard focus and downloaded source labels checked | A legacy label can only be recovered with a retained full source match |
| Speech | Same synthetic words from Saaras and Dictate. Formatting added two line breaks | No meaningful natural-speech comparison yet |
| Reply interpretation | Three exact passages usable. Numeric check withheld Tamil. Fixed hints show the original | Partial live result. Guard changes have offline checks only |
| Notice | Source lines, conditional requirements, conflict gate and explicit replacement | One-page extraction pilot separate from offline lifecycle tests |
| Leave example | Three roles, Tamil/Hindi prompts, 7 May reminder, reload and completion in Chromium | Deterministic sample. No real HR decision |
| Container | Synthetic exclusion probe, UI file comparison, two account scopes, restart and restored copy with replacement credentials passed | Local Docker. No externally hosted backend |
| Human use | [Participant and physical protocol](FIELD-TRIAL.md) prepared | Zero completed independent trials |

## Previous office release · 26 December 2026

[Final checks](../eval/final-acceptance.md) · [Earlier office release](../eval/office-release.md) · [Real service outcomes](../eval/integrated-pilot.md) · [Current capability matrix](CAPABILITIES.md) · [Browser and recovery commands](RUNBOOK.md)

| Gate | Evidence | Decision |
|---|---|---|
| [Deadline comparison](https://sudharsan-m-16.github.io/mudichachu/#deadlines) | Keyboard entry, equal source choices, retained request date, refresh and focus on a single saved task across the browser checks | Pass on fictional data |
| Plan and reply | Two new two-intent plans passed. The office reply yielded a grounded step. Separate ambiguous and negative controls failed | Partial live. Manual review remains mandatory |
| Image, translation, advisory | PNG extracted. Hindi structural checks passed. Tamil marker loss blocked. Prism agreed with rules on two inputs | Limited pilot only |
| Ticket and completion | Two issued roles, one fictional case, actual provider calls and restart. Isolated browser and API regressions also passed offline | Local pilot passed |
| Persistence and recovery | Container restarts, replacement keys, stale edits, private task isolation and copied database | Local verification passed |
| Public experience | Six-screen tour, sample ticket loop, counter cards and opt-in calendar. Browser adapters use no inference | Keyless only |
| Local reading aid | English source, markers, quantity loss, ambiguous negation, named span privacy and original comparison. Simulated Tamil omission and Hindi and Telugu presentation | Offline only. Human language checks pending |
| Reply dates and vocabulary | English, Tamil and Devanagari examples through review, save, export, reload and cancellation. Ten scripted vocabularies at three widths. Original steps only on export | Narrow local grammar. Manual fallback |
| Sound check | Local synthetic audio, no POST, quiet level warning, playback, discard, denied and late permission. Mock file preview and correction tested separately | Browser checks passed. Real devices pending |
| Participants and devices | [Study and consent](FIELD-TRIAL.md) ready. No independent trials | Pending |
| Public live inference | Explicit hosting and budget decisions missing. Live mode refused on HTTPS | Disabled |

## Historical record

Keep earlier results in their original context. Operational commands and current access limits are in [Pilot controls](PILOT.md).

Local status only. P runs uv run --offline pytest -q against tests/. F = test_flow.py, C = test_chain.py, S = test_security.py, W = test_provider.py. E runs uv run --offline python -m eval.run --offline. B uses Chromium as below. PASS applies only to the named observation. Live and device gates are separate.

|BUILD ID|Status|Command and evidence|Remaining action|
|---|---|---|---|
|T01|PASS|P F test_flow and E full clean email|None offline|
|T02|PASS|P F test_flow and E two conflicts, approval blocked|None|
|T03|PASS|P F test_role_missing, E reordered|None|
|T04|PASS|P F test_slots, C test_bad_draft_local_recovery, exact cardinality and fallback|Live draft in eval/report.md|
|T05|PASS|P F test_reimbursement, test_role_missing, S test_precise_date|Narrow INR grammar|
|T06|PASS|P F test_slots and test_more_scans|Review terms outside tested families|
|T07|PASS|P C test_untrusted and test_swapped_evidence, F test_general, S test_partial_amount|Human check ambiguous meaning|
|T08|PASS|P C test_spoken with mock HTTP, F test_correction and test_cancel|See Windows gates below|
|T09|PASS|P C test_delayed and test_delayed_readback, B edit after copy|Delayed clipboard platform behavior NOT RUN|
|T10|PASS|P F test_origins, test_warning, test_strict_approval, test_flow. E isolated from copy|None local|
|T11|PASS|P W test_limit, C test_billing, F test_no_network, S test_missing_grant_and_key|Live reservations observed. P test_pilot.py verifies 2/6/2 ceilings|
|T12|PASS|P W test_audio, C test_invalid_audio and test_spoken. B preview.js|See Windows gates below|
|T13|PASS|B browser-fallback.js simulated denial and type, preview.js discard|Real cancel, no-device and permission timeout NOT RUN|
|T14|PASS|P C test_tamil_fallback, test_invalid_audio, test_delayed_readback|Real decode PASS, human review NOT RUN|
|T15|PASS|P S test_hidden_controls, B hostile subject rendered literally, staged-file inspection|No independent penetration audit|
|T16|PASS|B corrected and swapped email at six widths and Tab/Enter, locked local clone, updated count below, E, health and root|Actual remote clone and CI NOT RUN|

## Browser procedure B

Use an isolated offline server with no work in progress. Tests reset the session. With an installed Chromium and Playwright CLI, open http://127.0.0.1:8000 and run the following in that session.

```sh
playwright-cli run-code --filename tests/browser-access.js
playwright-cli run-code --filename tests/browser.js
playwright-cli run-code --filename tests/browser-fallback.js
playwright-cli run-code --filename tests/browser-startup.js
playwright-cli close
```

The WAV-only preview now runs against the simulated voice transport. See [current reproduction instructions](../eval/final-acceptance.md#browser-checks) for its separate fixture.

The main script checks widths 1440, 1024, 768, 390, 340 and 320, keyboard, overflow, copy overlap, correction, fixture Tamil and exact clipboard equality. Saved evidence in docs/review-*.png. New captures go to .playwright-cli/. Fallback and preview scripts expose the offline-hidden recorder in isolation without changing server mode. Preview uses silence. No playback claim. WSL browser here had Windows system fonts available through temporary fontconfig. Use a Tamil-capable system font.

## Pilot verification

* PASS offline. Baseline 28 passed. MUDICHACHU_MODE=offline MUDICHACHU_ORIGIN=http://127.0.0.1:8001 uv run --offline pytest -q passed 31 after origin and limit changes. P test_pilot.py checks exact allowed origins and alternate rejection. Explicit HTTPX retries set to zero.
* PASS browser. Existing Uvicorn on 8000 left untouched. Port 8001 could not bind directly. Ran bash .local/preflight.sh with Uvicorn on 127.0.0.1:18009 and Chromium resolver mapping 127.0.0.1:8001 to 127.0.0.1:18009. Same tests/browser.js with temporary screenshot destination. No console errors. Actual Windows forwarding NOT RUN.
* PASS mocked HTTP. P tests/test_chain.py tests/test_pilot.py passed 16 including same-loop reuse, rejection of incomplete JSON, confirmation, role swaps and stale response protection. E passed five controlled comparisons.
* PASS genuine STT on a synthetic WAV. FAIL first two extraction attempts. See eval/report.md for timing and cause.
* NOT RUN physical hardware, spoken correction with real speech, fluent review, user trials, baseline comparison, submission and CI. Use docs/SUBMISSION.md after authorization and check the remaining ledger first.
* PASS genuine extraction on the third attempt and genuine contextual draft on the third draft attempt. FAIL two earlier drafts with length stops. PASS resumed approval and exact copy via API after replaying the successful extraction and reconfirming. Live OS clipboard NOT RUN. The LLM ceiling BLOCKED current Tamil, Bulbul and uninterrupted live completion. Final counts 1/6/0. No live retry permitted.
* PASS final MUDICHACHU_MODE=offline uv run --offline pytest -q, 35 passed with one Starlette warning. P tests/test_chain.py checks both token stops and explicit fallback. Browser and mocked readback results remain separate from the resumed live route tests.
* PASS clean temporary index export including pilot changes, no credentials. UV_OFFLINE=1 uv sync --locked, forwarded-origin offline pytest 35 passed with one warning, E five expected controls. Path and common credential-pattern scan passed.

## Completion continuation · Dec 25 IST

* PASS offline. MUDICHACHU_MODE=offline uv run --offline pytest -q tests/test_chain.py tests/test_pilot.py passed 20. MUDICHACHU_MODE=offline MUDICHACHU_ORIGIN=http://127.0.0.1:8001 uv run --offline pytest -q passed 39 with one TestClient deprecation warning. E passed all five synthetic controls. Ruff check app eval tests passed.
* PASS mocked HTTP. C covers missing, null and blank content, length stop, short reply, invalid audio, text-only degradation, rejection, stale results, duplicate prevention and edit after approved audio. test_pilot.py verifies default and continuation limits, invalid settings, previous-count floor and exact origins.
* PASS browser. bash .local/preflight.sh repeated B on the isolated forwarded-origin mapping at 1440, 390 and 340. Zero script or console errors. Existing owner server untouched. Actual Windows forwarding NOT RUN.
* FAIL genuine Tamil attempts 7 and 8 by cumulative chat number. PASS attempt 9 and Bulbul attempt 1 through /api/speak. PASS exact API approval/copy and typed correction clearing real readback. Earlier transcript, extraction and draft replayed. See eval/report.md for timings and all misses.
* BLOCKED fresh uninterrupted chain. Remaining two LLM slots cannot cover extraction, drafting and explanation. Live authorization closed. NOT RUN physical microphone, playback, human Tamil review, live browser clipboard, holdout and user trials.

## Final uninterrupted gate · Dec 25 IST

* PASS fresh live API workflow 1/1 on the existing synthetic English WAV. No replay. T01, T04, T07, T09–T12 and T14 have additional live evidence in eval/report.md. Current caption, decoded audio, exact approved API copy and stale rejection after edit passed. Counters advanced 1/9/1 to 2/12/2. Earlier failures remain recorded.
* PASS offline. MUDICHACHU_MODE=offline uv run --offline pytest -q tests/test_pilot.py tests/test_provider.py passed 8. MUDICHACHU_MODE=offline MUDICHACHU_ORIGIN=http://127.0.0.1:8001 uv run --offline pytest -q passed 40 with one Starlette TestClient deprecation warning. E passed five controls. Ruff check app tests eval passed.
* PASS browser. bash .local/preflight.sh ran tests/browser.js in Chromium at 1440, 390 and 340 through isolated loopback port mapping. No script or console errors. Offline OS clipboard equality is separate from the live API comparison.
* NOT RUN physical mic, playback, fluent Tamil review, live spoken correction, live browser clipboard, actual Windows forwarding, independent holdout, CI or organizer submission. See docs/SUBMISSION.md before any hardware trial. Live allowance exhausted.

## Dec 25 · release audit of 4bc8bba

|Scope|Status|Evidence and action|
|---|---|---|
|T01–T07, T09–T11, T15 offline|PASS|README commands, 66 tests, E 5/5. Date fragments, changed year, additional quantities, negated or conflicting changes, manual approval, duplicate headers, raw size and race controls. Human review still required.|
|T04, T07–T12, T14 mocked HTTP|PASS|tests/test_chain.py, test_provider.py and test_pilot.py. Authentication and billing stop dispatch. Redirect blocked, fallback cannot export an unchanged generic request, no repeated synthesis on successful readback. Tamil and Tanglish corrections here use fake HTTP.|
|T04, T07 genuine typed|FAIL|[Report](../eval/report.md), 3/4 assisted copies, B rejected at interpretation, one ungrounded sentiment on C. Plain 0/4. Both efficiency candidates rejected. No reruns.|
|T08, T12 real held-out speech|BLOCKED|D and F recordings and sharing consent outstanding. Ledger 2/29/2. No live demo allowance.|
|T09, T10, T13–T16 browser|PASS|B, six widths. [Findings](DESIGN.md). No script errors. Clipboard success and simulated denial, silent preview and discard. No physical hardware claim.|
|T12–T14 physical and linguistic|NOT RUN|Follow SUBMISSION.md with owner, authorized device pilot and two fluent reviews.|
|T11, T15, T16 reproducibility|PASS|Clean local clone, offline lock sync and README checks below. Private baseline push verified separately.|
|Remote CI, organizer acceptance, user outcomes|NOT RUN|Local workflow definition only. Owner checklist in SUBMISSION.md.|

### Audit record

High priority failures reproduced offline included duplicate origin acceptance, date fragments, conflicting corrections and repeated dispatch after access failure. The generic neutral fallback could be approved without the actual request. New tests cover the fixes. A separate 422 diagnostic now distinguishes malformed extraction from downstream rejection without logging contents. Historical reimbursement rejection remains unexplained. Remaining risks include local users sharing one session and local ledger access, possible paraphrases outside detection, incomplete cue vocabulary and no independent penetration test.

Baseline 40 tests with 580/597 statements and 141/156 branches. Release 66 tests with 623/625 statements and 160/162 branches (98.77%). Uncovered defensive raises are unknown offline chat tasks and unreachable actions beyond the route allowlist. One TestClient deprecation warning remains. No exclusions added. Offline TestClient reset → interpret → confirm → draft → speak → approve → copy, 20 sequential examples, 13.73–27.32 ms with median 14.52 ms. Peak process RSS 47,100 KiB via Linux getrusage includes the client. No production memory estimate.

Used git clone --local --no-hardlinks into a fresh temporary directory with no secrets, UV_OFFLINE=1, MUDICHACHU_MODE=offline and uv sync --locked --no-build, then README verification commands and B. Isolated browser server bound 127.0.0.1:18009 using the 8001 resolver mapping above. No owner server changes. First browser run regenerated a tracked screenshot. Test output now stays ignored. Pattern scan checks indexed files, with separate manual path review. A serial PyPI advisory lookup timed out. The bounded retry checked 26 locked registry versions against their version-specific PyPI JSON vulnerabilities arrays, with zero non-withdrawn entries returned. This limited check cannot rule out vulnerabilities. CI does not access the provider or perform the advisory lookup.

## Dec 25 · final product and diagnostic pass

Starting bf0e494, backend 5f5ff8d, application and screenshots 1f34d86. Earlier results above are historical. [Full journey](DESIGN.md), [evaluation denominators](../eval/report.md) and [owner procedure](SUBMISSION.md).

|Gate|Status|Evidence and remaining action|
|---|---|---|
|T01–T07, T09–T11, T15 offline|PASS|README coverage run, 74 tests with one TestClient warning. E 5/5. Baseline rerun 66 tests. Protected values, endorsement warning, selection and stale authority verified.|
|T04, T07, T08, T11–T12, T14–T15 mocked|PASS|tests/test_chain.py and test_security.py. Redacted schema paths, semantic role and evidence errors, invalid content type, unsafe question, wrong spoken ID, malformed JSON, missing slots, TTS refusal, application exception and release of busy state.|
|T08–T10, T13–T16 browser|PASS|B scripts, six widths, no script errors. Additional mock voice procedure below at 1440 and 390. True hardware acceptance remains separate.|
|Genuine provider improvement|NOT RUN|No new calls. Prior reimbursement and structured candidates remain FAIL. D and F BLOCKED pending recordings and permission.|
|Hardware, fluent review and trials|NOT RUN|No results supplied. See owner checklist.|
|T16 local clean checkout|PASS|Local no-hardlink clone, UV_OFFLINE=1, locked sync with no build, README commands and browser procedure. Credential-pattern scan and restricted path review passed. Remote CI and event acceptance NOT RUN.|

Coverage 683/686 statements and 181/184 branches. Remaining paths are defensive unknown action and fixture task rejection and re-raising unexpected errors before action processing. No coverage exclusions. For rejected operations the diagnostic object reports stage, category and a bounded field path. It contains no submitted value. Recognized unsafe clarification requests are replaced, not answered automatically. Personal sentiment cues need human judgment.

### Voice UI simulation only

Stop the isolated B server first. In an isolated checkout with no credentials, start this test application instead of the normal one. The simulated server intentionally exercises the Live interface against HTTPX MockTransport. Never present its Live chip as genuine provider evidence. It uses a temporary test ledger and silent WAVs. The initial test launch omitted PYTHONPATH and failed to import app. Use the corrected command.

```sh
PYTHONPATH=. MUDICHACHU_MODE=offline uv run --offline uvicorn voice_app:app --app-dir tests --host 127.0.0.1 --port 8000 --no-access-log
```

Open the test URL with Playwright CLI. Run `playwright-cli run-code --filename tests/browser-voice.js` and `playwright-cli close`. Stop the isolated server. Tests check zero requests before explicit sharing, four uploads across two screens, transcript focus, correction, caption dates, audio loaded and stale removal. On this machine both B and the voice test used the previously documented isolated resolver mapping.

## Dec 25 · speech evaluation and release gate

Latest observations replace earlier pending statuses without changing historical results. Application 7c1723e. [Results and usage](../eval/report.md#dec-25-utc--completed-frozen-evaluation).

|Gate|Status|Evidence and action|
|---|---|---|
|T01–T07, T09–T11, T15 regression|PASS offline|README coverage run and eval.run. 80 tests, 698/701 statements, 189/192 branches, one Starlette TestClient deprecation warning. All five checker controls. No coverage exclusions.|
|T04, T05, T07, T08 recovery|PASS mocked|tests/test_chain.py and test_security.py. Whole claim phrase and integer paise, suffix truncation rejected, inline-only slot rejected, safe typed recovery after length stop.|
|T11 billing and isolation|PASS local|tests/test_pilot.py and test_security.py. Bounded live flag mandatory, development reservations 36 to 41 chat only. No resets. No more calls authorized.|
|T08 D genuine speech correction|FAIL|April 8 recognized, both correction calls exhausted tokens. No corrected export. Validate structured correction on distinct inputs before promotion.|
|T05/T07/T12 F genuine speech|FAIL|Valid upload and response, wrong intended amount. Plain repeated it. Assisted also rejected the quote. Local phrase support does not repair recognition.|
|Genuine development operations|FAIL overall|1/5 usable, structured deadline only. No live retest of fixes. No changed production inference settings.|
|T08–T10, T13–T16 browser|PASS simulated|B and voice procedure above. Six offline widths. Updated voice script uses 1440, 390, 320, six explicit shares, one expected 422 and typed recovery. See DESIGN.md.|
|T12–T14 Windows physical, fluent review and participants|NOT RUN|Owner deferred physical test, 0 fluent reviews and 0 participants. See SUBMISSION.md. Live demo BLOCKED pending separate grant.|
|Publication and CI|BLOCKED / NOT RUN|Private remote unchanged. No permission for release. Verify final organizer form separately.|

**T16 PASS · final local reproduction.** 45ceda86b7aec052bf7e5b54bccbe4b2caf29cbc, Dec 25 04:57 UTC. Fresh local no-hardlink clone, credential variables unset, no .env or real ledger. UV_OFFLINE=1 uv sync --locked --no-build installed 25 packages from cache on Python 3.12.16. README suite, checker, lint, index scan, B and mock voice checks passed. Clone stayed clean. The expected browser 422 occurred only during the scripted incomplete correction. Uncovered branches are defensive action, fixture and exception handling. Access test and manual screen inspection are limited to Chromium emulation. New amber contrast 7.63:1.

Ran scripts/check_release.py against all ten reachable trees through that revision using temporary Git indexes. No restricted path or known credential pattern found. Local Markdown paths and anchors resolved. The prior PyPI release metadata screen for the unchanged lock returned no nonwithdrawn advisories across 26 registry entries. These checks cannot rule out all leaks or vulnerabilities. Remote CI unverified. Original workspace has the same three untracked owner files.

## Structured comparison · Dec 25

Application 903c5bc, [frozen criteria](../eval/structured.md), [observed calls](../eval/report.md#dec-25--structured-inference-comparison).

|Gate|Status|Evidence and next check|
|---|---|---|
|T04 server placement|PASS genuine isolated draft|1/1 paired, 3/3 independent with supplied facts. Use only on certificate and reimbursement with confirmed slots. Unknown and inline tokens in prose still rejected.|
|T05/T07 canonical paise|PASS genuine standard extraction and offline|#42 exact INR 532.70 with string 53270. tests/test_chain.py rejects signs, noncanonical digits, decimals, excess range and incorrect quote value. No silent coercion of dates or approval.|
|T07 structured extraction|FAIL genuine|0/3 independent, retain standard settings. No unsupported inference promoted.|
|T08 structured correction|FAIL genuine chat on simulated transcripts|0/4 actionable independent proposals, 2/2 abstentions. Keep original settings. No claim of natural speech verification.|
|T01–T16 local regression|PASS offline and mocked boundaries|Local no-hardlink clone of 903c5bc, locked offline sync, README tests, Ruff, restricted index scan, eval.run 5/5, browser B and voice procedures. 86 passed, one TestClient deprecation warning. No credentials, real ledger or clone changes.|
|T11 session safety|PASS offline|tests/test_pilot.py ordered device grant. Only one STT, extract, draft, STT, correct, explain, TTS sequence. Counts persist across restarts. No live dispatch on startup or health.|

### Windows outcome and final override

|Gate|Status|Evidence|
|---|---|---|
|T07, T12–T13 genuine Windows|PASS for this capture|Owner heard local preview and verified exact transcription, quotes, both date roles and intent. One recording.|
|T04 promoted draft, first device attempt|FAIL|LLM 63 normal stop, request quantity detector rejected prose. Confirmed facts preserved. No retry. See [diagnosis](../eval/report.md#windows-acceptance--first-attempt-failed).|
|T08–T10, T14 device completion|NOT RUN|Stopped before correction, playback, approval, copy or stale edit. New authorization required.|
|T04, T11, T15–T16 release rollback|PASS offline|4bd4787 restored baseline inference settings. tests/test_candidate.py and tests/test_chain.py cover masking, unrelated numbers, ambiguous dates and output rejection. Retired device grant cannot reopen. Fresh locked clone with no credentials passed 89 tests, five controls, Ruff, index scan and B plus mock voice. One deprecation warning.|

### Isolated drafting · 8f7b9cd

|Gate|Status|Reproduction and remaining work|
|---|---|---|
|T01–T07, T10|PASS offline|P, E, tests/test_completion.py and tests/test_chain.py. Longer exact quote frames, value equivalence, quantity labels and approved basic draft. Review free wording.|
|T04 live paired development|PASS for supplied contexts|[Frozen protocol](../eval/drafting.md), [report](../eval/report.md). Isolated 3/3, legacy 2/3 and one RECOVERED. No further comparisons authorized.|
|T08–T09, T14|PASS mock HTTP|P test_spoken, test_tamil_spoken_deadline_and_cancel, test_spoken_invalid_date_offers_manual_repair. Browser voice at 1440, 390 and 320. Explicit synthesis, stale copy and readback rejection, 320 basic draft and manual correction recovery. Expected HTTP 422 on invalid mock day.|
|T11–T13, T15–T16|PASS local|Fresh credential-free clone, uv sync --locked --no-build with UV_OFFLINE=1, README checks, 102 tests, five factual controls, Ruff, index and history scan, B and voice browser suite. Windows and WSL startup both returned Live, ledger unchanged. External CI unverified.|

For the speech boundary mock, start a separate credential-free server with `PYTHONPATH=. MUDICHACHU_MODE=offline uv run --offline uvicorn voice_app:app --app-dir tests --host 127.0.0.1 --port 8000 --no-access-log`. In a new Chromium session open the matching origin and run `playwright-cli run-code --filename tests/browser-voice.js` once, then close the session and stop this test server. The Live chip here belongs to the injected adapter with HTTP simulation. Never use real data.

### March Windows acceptance 1

T07/T12–13 PASS for this owner capture, unchanged transcription, intent, quotes and 2/2 date roles. T04/T08–10/T14 NOT RUN after interruption before confirmation. See [evidence](../eval/report.md). Grant closed. Before the fix a browser regression reproduced loss without confirmation on Revise. Chromium now defaults to Keep working and preserves evidence on Escape and explicit cancellation at 1440, 390 and 320. Clear requires deliberate confirmation when live work exists. Bypass via another trusted local API client remains outside the UI guarantee.

### March Windows acceptance 2 · actual owner device on 60bad8a

|Gate|Outcome|Observed evidence|
|---|---|---|
|A–C, T07/T12/T13|PASS|Local preview, explicit sharing, unedited STT, correct office and status intent, 2/2 dates in role, no clarification.|
|D, T04|PASS functional|Genuine first attempt, no basic recovery, repeated internal references hurt writing quality.|
|E, T08|FAIL automatic, RECOVERED typed|STT correct, local parser abstained. Owner selected deadline, typed month and day, reconfirmed retained year. Only deadline changed.|
|F/G, T14|PASS owner|Revision 8, both roles, owner heard natural, accurate playback but complicated Tamil. Independent review NOT RUN.|
|H, T09/T10|PASS|Owner’s Windows Notepad paste matched the approved text. Saved edit at revision 10 removed caption, audio and approval.|
|T01–16 release regression|PASS offline|5518535 clean clone, README commands and B, mocked voice, 108 tests, Ruff and five checker controls. One TestClient deprecation warning. No live retest of suffix or wording fixes. CI for local changes NOT RUN.|

See [March attempt evidence](../eval/report.md). All grants closed, 8/73/3. No participant trial or independent Tamil review.

### GitHub check

Owner authorized private main 922353c. Verified private visibility, remote equality and rendered README. [Actions 51765706672](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/51765706672) FAIL, zero jobs. Local YAML parser rejected line 19 column 54 at the unquoted pip argument. Quoted the complete command. YAML parse, unchanged command string, nine-step structure and shell syntax PASS locally. Remote status must be checked per SHA.

**Resolution.** [Actions 51765960127](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/51765960127) PASS on 3df286dc322d9734da29b65c2422e6f98f3c0aa4. Owner authorized the second private push and then public visibility. Verified the private SHA first. After GitHub's brief migration notice, anonymous Git access, [main tree](https://github.com/Sudharsan-M-16/mudichachu/tree/main), rendered README and both desktop and mobile screenshot content passed signed-out checks. Publication grants no organizer credit by itself. No deployment or submission.

### Local candidate after publication

Clean candidate export via a temporary index, without credentials or the owner ledger. Run the README checks, then the browser procedure above plus `tests/browser-notice.js` and `tests/browser-handoff.js` against the offline server. The latter intercepts window opening before navigation. Inspect [desktop](notice-1440.png) and [phone layout](notice-390.png) for the planted deadline conflict.

The original code failed the new tests for the spoken suffix, unfinished masking, email order, flexible allowance, separate follow-up, notice choice and visitor isolation. A first comparison parser rejected valid dates because of an overescaped character class. The corrected parser passed matching, conflicting and invalid lines. The final candidate passed 125 tests. [Status and outstanding gates](STATUS.md).

## Unified platform run · Dec 25 (`feat/unified-platform`)

|Gate|Status|Evidence and notes|
|---|---|---|
|Continuity & SQLite hardening|PASS offline|Commit `4d9ce42`. Fixed `prepare_task` nonce rotation and unsafe/long subject fallback; verified `outstanding` preservation across replies, `deadline` <= `due`, `desk_owner` cookie fixation rejection, future `PRAGMA user_version` and corrupt DB fail-closed (HTTP 503), and atomic backup via `scripts/backup_tasks.py`.|
|Sarvam extensions & notice intelligence|PASS offline contracts|Commit `2eb1424`. Added `app/documents.py` (magic-byte PDF/PNG/JPEG/UTF-8 guard, prompt-injection warnings, local notice extractor, role-aware conflict check, Document AI async contract), `app/translation.py` (Mayura placeholder masking + Hindi checks), `app/verification.py` (Prism `noul` advisory contract), `app/workflows.py`, `app/extensions.py` (`GET /api/capabilities`, `GET /api/workflows`, `POST /api/notice/analyze`, `POST /api/verify/advisory`). Zero live calls dispatched.|
|Unified frontend consolidation|PASS offline & browser|Shared `web/core/` (`tokens.css`, `demo-story.mjs`, `model.mjs`, `runtime.mjs`, `demo-adapter.mjs`, `live-adapter.mjs`, `desk-ui.mjs`) and self-hosted `web/fonts/` power both FastAPI and GitHub Pages. `site/story.mjs` re-exports canonical `demo-story.mjs`. Demo mode (`/?mode=demo` / Pages) stays isolated in `mudichachu:demo:tasks:v2` with zero backend fetches.|
|Python & Node suites|PASS|159 pytest passed (95% combined statement/branch coverage, 1 Starlette deprecation warning); Ruff clean; 11 Node tests passed (`tests/pages.test.mjs`, `tests/unified_frontend.test.mjs`).|
|Prospective offline evaluation|PASS synthetic|`eval.run --offline` 5/5; `eval.workflow_eval --write` 11/11 evidence cases (`naive_false_accepts: 8` vs `verbatim_false_accepts: 0`), 3/3 notice cases, Mayura round-trip and advisory checks PASS.|
|Real Chromium Playwright|PASS|`browser-pages.js` (7 widths on built `dist/mudichachu/`), `browser-access.js` (5 widths, 200% zoom, CLS ≤ 0.041), `browser.js` (6 widths), `browser-unified.js` (capabilities, workflows, notice analyzer, injection guard, demo isolation), `browser-tasks.js` + server restart + `browser-resume.js`. Visual inspection caught and fixed 320px/200%-zoom mode-pill wrapping, 390px filter input truncation, 3×2 capabilities grid balance, and workflow button alignment.|
|Pages build & security scan|PASS local|`scripts/build_pages.py` built 24 assets; `scripts/check_release.py` passed 111 indexed files. GitHub Actions remote run, push, live Sarvam calls, physical audio, and human trials remain pending owner authorization.|

## Connected desk · 26 December

| Gate | Result | Evidence |
|---|---|---|
| Approved ticket, reviewed reply, task completion and selective plans | PASS offline, both runtimes | [Office browser test](../tests/browser-office.js), [API tests](../tests/test_tasks.py) |
| Notice lines and malicious instructions | PASS on scripted cases | [Browser test](../tests/browser-notice-tasks.js) |
| Restart and independent profile | PASS offline | [Release observations](../eval/day2.md) |
| Previous live multi-intent rejection | OPEN | [Pilot](../eval/task-pilot.md), [regressions](../tests/test_intelligence.py) |
| Independent users, fluent reviewer, physical retest and shared staff identity | NOT RUN | See [protocol](../eval/day2.md#prospective-verification) |
