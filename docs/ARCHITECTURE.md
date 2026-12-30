# How an approved message becomes a finished task

## Release boundaries

| Component | Where the task lives | How a message leaves the desk |
| --- | --- | --- |
| GitHub Pages | Browser storage on this device | Submission copies approved text into a simulated inbox here. The separate app picker can open a draft externally. |
| FastAPI with local accounts | SQLite by default or a separately configured PostgreSQL database in offline mode | The server checks the account, office, revision and approval before writing a ticket. A later reply leaves the existing office subject in place. |
| External drafts | The approved copy remains with the requester | The browser builds a draft for the chosen app. The user sends it there and brings any reply back manually. |
| Supervised Render deployment | Two temporary identities and a restricted PostgreSQL role during the exercise | An authenticated ticket travels between separate sessions. The exercise is closed. No inference endpoint is available. |

The [v1.0.6 release](RELEASE-1.0.6.md) publishes the static sample and the source for the account application. Deploying Pages cannot change Render, install credentials or migrate a database.

The [Render launcher](../scripts/render_desk.py) starts closed. The original rehearsal creates two fictional accounts from hashes in temporary SQLite. The [supervised database exercise](RENDER.md#supervised-postgresql-window) uses two preassigned accounts in a dedicated PostgreSQL installation. Both run the same review and task engine on one HTTPS origin. A [separate image](../Dockerfile.office) contains the review-gated office connector. It has no access to the desk or its login.

The [local operator](../scripts/hosted_access.py) checks the project and empty tables within a transaction. It generates two sign-in keys and provisions a database login that expires with the window. Only the scoped database grant goes to Render. [Startup](../scripts/render_neon.py) checks the exact hostname, deployed commit, remaining lifetime, TLS, project identity, session role, row policies, lack of spending privileges and the expected pair of accounts. A missing or expired grant leaves the service closed. A mismatched grant stops startup. The anonymous health response reports the configured mode. Readiness separately checks storage.

The server keeps browser sessions in memory. Each restart requires new authentication. Saved tasks and request counters survive in PostgreSQL. Request handling checks both wall time and elapsed time. At shutdown the operator revokes the temporary role, removes its two accounts and tasks and removes the mount. A database backup is independent of any active service grant.

The [homepage](../site/app.mjs) separates navigation from storage. The root and `#top` show the illustrated capture screen, including when the browser already holds tasks. `#experience` leads to the task desk. Role changes clear personal status from the office view. These are presentation choices within the public simulation. Separate accounts require the authenticated server.

The [draft editor](../web/core/desk-ui.mjs) resolves a relative day in the subject or message one occurrence at a time. The [local adapter](../web/core/demo-adapter.mjs) checks both fields during review and approval, then binds the exact wording to the original note and revision. Approval alone does not submit the message. The office receives the approved wording when the requester submits it.

The [public desk](https://sudharsan-m-16.github.io/mudichachu/) uses the same [review controls](../web/core/desk-ui.mjs) with a local simulation. The [Pages build](../scripts/build_pages.py) copies an allowlist. It contains no account database, media recordings, API credentials or service endpoints for live inference. Voice capture needs a user gesture. Installed dictation or manual transcription supplies editable text. The account application independently validates drafts and approvals on the server.

The notice parser only labels a date as a certificate request or internship deadline when a complete, single-value line identifies that role. [Local labels](../web/core/model.mjs) and [server comparisons](../app/documents.py) keep a revised range available for inspection. A [fixed reading](../web/core/staff-check.mjs) requires every line to match. Machine suggestions pass separate [translation](../app/translation.py) and [reply checks](../app/reply_checks.py). Suspect text cannot approve, schedule or complete anything.

The [staff view](../app/handover.py) and [scoped MCP tools](../app/office_mcp.py) read authorized records. They count requests and recognized instructions separately. Even a resolved office ticket leaves student completion and private packing choices with the requester. The [operator guide](COMPETITION.md#local-handover-and-owner-setup) describes selection, expiry, revocation and local TLS.

The [optional rehearsal image](../Dockerfile.office) exposes only the MCP transport. Discovery has no database. A separately approved data boot rebuilds two fictional tickets through the local account application and checks the entire report against its reviewed digest. Each read revalidates the staff grant, office, ticket revisions, report date and request count inside a database transaction. Keys depend on a private seed, the assigned Render host, a random boot challenge, the expiry, mode and selection. Only server-defined operation names, HTTP statuses and counters enter the request log. The [blocked registration](COWORK.md) has no connection to that image.

## Private audio review

The signed-out [pickup sample](https://sudharsan-m-16.github.io/mudichachu/#pickup) offers a bulletin and a pair of optional WAV or MP4 inputs. The [local players](../web/core/announcement-ui.mjs) use temporary object URLs. Replacing the original clears the associated dub. Changing a clip or the transcript clears the review. Only the checked English words enter the student's change history. Replacing the counter still needs an unambiguous match to the original slot and the student's explicit decision.

In the [pickup update](PICKUP-UPDATES.md#try-it-with-two-local-accounts), the office browser creates temporary playback URLs for local media. File changes invalidate the previous review. The checked transcript and, optionally, a human-reviewed Tamil caption cross the existing authenticated ticket boundary. The WAVs stay on the staff device. The student retains the earlier source and resolves an applicability question before packing again. A resolved office request still needs student confirmation of collection.

The [PostgreSQL adapter](DATABASE.md) is optional for the offline account application. SQLite remains the default. One FastAPI worker owns up to four direct connections, with no minimum. PostgreSQL checks TLS, role privileges and row security on connection. Each transaction sets local actor, credential generation and reply scope. A schema-specific transaction lock serializes writes. Repeatable reads keep handover data consistent. Request-driven cleanup removes expired desks, clips and reply permits without an idle polling job. The locked Render service and connector remain separate.

The trusted server mediates access. PostgreSQL row policies narrow desk access by identity and unit. The office API projects only explicitly shared ticket fields from the desk. A database login is never a student or staff credential. Protect it independently because an actor setting belongs to the server and the database stores whole desks. A guest can deliver a permitted clip. Capacity checks return counts, and playback requires the active student and current desk version.

## Voice, sharing and staff review

On Pages, the [app picker](../web/core/public-share.mjs) reads the latest browser record at preview and again on the user's click. It checks the saved revision, task, approval, subject and message. The simulated office, clipboard and external draft are separate choices. No contact is written to the task. This guards against a stale tab in a fictional demonstration. Anyone who controls that browser profile can modify its local storage.

The [shared draft formatter](../web/core/handoff.mjs) accepts an optional email address or international phone number after approval. In the account app a fresh server check binds the handoff to the current session, draft, revision and digest. The client compares the approved subject, full body and destination again before opening a compose URL. The contact fields are outside the task record and the approval payload. Editing, starting a follow-up or receiving a stale approval response clears them. The recipient and exact draft can appear in browser history or the chosen app. Mudichachu never sends or imports external messages on the user's behalf.

The [source finder](../web/core/source-find.mjs) ranks whole lines for a question and leaves every original accessible. Currency and clock cues can narrow the match. There is no mutation or network request in the public lookup. [Local claim checks](../app/verification.py) flag promises, attachments and praise separately. The editor discards a delayed advisory after an edit. Authority stays with the server’s review of the current email.

The [registration preview](COWORK.md) is an optional mode of the standalone MCP service. Tool discovery checks an expiring credential before it can touch storage. The only transition to data access is a local activation with a distinct reviewed grant. Both modes use the same tool definitions. The ordinary connector keeps its loopback host check.

[Capture](../site/capture.mjs) loads before the full desk. An installed local recognizer or [short recording](../site/voice.mjs) supplies editable words. A recording requires manual entry from playback. The [draft rules](../web/core/first-draft.mjs) recognize complete clauses, normalize supported numerals for comparison and keep the original for review. Uncertain dates revert to the manual editor. A reviewed message, approval and submission remain distinct transitions. The simulated office reads its ticket copy. Changing a private calendar date cannot alter that copy.

The account app uses a separate [browser voice relay](../app/live_voice.py). Its grant binds one signed-in requester and reviewed task revision to a provider version. Browser cancellation cancels connection setup. [Staff handover](../app/handover.py) and [local read-only MCP](../app/office_mcp.py) project the same authorized shared tickets. The connector rechecks each revision and account generation before returning references. Staff cannot retrieve the private recording, checklist or a completed-by-student flag. See the [operating limits](COMPETITION.md).

## Early wording and handover

The browser loads the same pure draft function during capture and editing. Preview has no transport or persistence. Explicit save delegates to the normal editor only if the input still matches. Review and approval remain separate. The staff projection uses the latest shared event, a strict whole-line promise parser and India dates. It does not query private student notes or infer collection. [Boundary tests and limitations](FINAL-ACCEPTANCE.md).

[Walk through both roles](https://sudharsan-m-16.github.io/mudichachu/#demo) · [Service contracts and language evidence](CAPABILITIES.md) · [Operations](RUNBOOK.md)

```mermaid
flowchart TB
    Browser[Browser and shared desk UI] --> Mode{Which runtime?}
    Mode -->|Pages| Fixture[Fictional examples and local rules]
    Fixture --> Local[Browser storage]
    Mode -->|Private installation| HTTP[Exact origin, session and nonce]
    HTTP --> Seats{Role and office}
    Seats -->|Student or personal| Editor[Working revision in memory]
    Editor --> Verify[Evidence and correction preview]
    Verify --> Review[Render facts, review and approve]
    Review -->|Explicit save| Desk[Private SQLite desk]
    Review -->|User action| Handoff[Copy or open draft]
    Desk -->|Approved snapshot only| Ticket[Versioned office ticket]
    Seats -->|Assigned staff| Queue[Office projection]
    Ticket --> Queue
    Queue -->|Review and commit reply| Ticket
    Ticket -->|Pending student review| Plan[Checklist proposal]
    Plan -->|Accept| Desk
    Desk -->|Ask about this request| Ticket
    Desk -->|Approved copy and student consent| Link[Expiring one-reply link]
    Link -->|Unverified answer, manual review| Plan
    Desk -->|Review notice lines| Sources[Private evidence and conflicts]
    Sources -->|Explicit confirmation| Desk
    Editor -. Consent in local live mode .-> Guard[Durable attempt reservation]
    Plan -. Optional reply analysis .-> Guard
    Guard --> Sarvam[Service adapters]
    Sarvam --> Verify
```

## State and authority

1. **Capture.** Speech and photo previews stay in the browser until shared. Text, speech transcripts and notice extractions are evidence. A model cannot call tools or set approval. The planner validates each proposed quote against its original location and checks the gaps between quotes. A person selects, revises or drops each proposed task. Original words remain private context even after editing the title.
2. **Resolve.** When two sources disagree about the same role, show both. Bind the notice proposal to this editor state. Confirming requires a choice, or deliberately setting that notice aside. Unclear dates, incomplete years or multiple candidates need review. A fee is different from a reimbursement claim.
3. **Write.** The [domain checks](../app/domain.py) associate amounts and dates with their roles. [Structured drafting](../app/structured.py) separates protected text from prose. If composition fails, the user can repair the request line. The server checks the assembled subject and body. A correction preview preserves the old year only for an already confirmed value of the same role. Editing invalidates approval and audio. No model score substitutes for a human decision.
4. **Act.** The browser can retrieve the exact approved copy. A task-linked draft also requires the current owner, desk version and index. A selected intention can become an approved request on the same task. A subsequent response is a new message. Preparing a mail link, reporting it sent, sharing with this installation and closing a task are distinct actions.
5. **Receive.** The office reads a projection of the submitted subject, body, student handle, application deadline, status, events and pending flag. It does not receive the private desk JSON. A response is a separate event. The student sees the original text and reviews the proposed checklist. Accepting clears an obsolete reminder and carries forward earlier unfinished quotes. A rejected summary cannot erase the source.
6. **Finish.** Pending replies, earlier obligations and unchecked steps prevent premature completion. For an assigned office the decision must be resolved or rejected first. Rejection can be acknowledged as a closed outcome without implying approval. The student chooses whether to reopen. Cancelled tasks disappear from the office queue. Deleting a task also removes its ticket from the active database.

## Office protocol

### What crosses the account boundary

The student approves an exact subject and body before saving. **Save to My Desk** persists the approved copy privately and moves keyboard focus to the office review control. Approval, preview, Back and opening a mail draft never create an office ticket. The [client preview](../web/core/desk-ui.mjs) uses the same first confirmed application deadline as the [ticket projection](../app/tasks.py). A request date or personal reminder is a different fact.

On initial submission the server checks the signed-in user, unit, revision and approval digest. It exposes the approved subject and message, the student handle, the applicable deadline and ticket history. A subsequent **needs information** response must target the current version and carry its own approved digest. The office sees only the new message body under the existing title. The email subject of that follow-up stays with the student. The [two-profile test](../tests/browser-accounts.js) compares the preview against the delivered reply and inspects the office queue before submission.

| Starting state | Authorized action | Result |
|---|---|---|
| Saved, approved, no ticket | Student confirms the exact snapshot for their unit | Received |
| Received | Assigned staff mark seen | Seen |
| Seen or needs information | Assigned staff preview and share one decision and reply | Needs information, resolved or rejected, with student review pending |
| Pending | Student reviews the matching source and confirms steps | Pending flag clears, decision remains |
| Needs information | Student shares a separately approved response bound to that ticket version | Received, with new shared event |
| Resolved or rejected | Student requests another review | Received, original snapshot retained |
| Final decision and no open steps | Student marks complete | Private task completed |

The [task API](../app/tasks.py) uses a desk version for optimistic concurrency. A preview also requires the same account, version and random preview token. [Staff commands](../app/accounts.py) run under a serialized write transaction with a ticket version and unit predicate. They increment the private desk version so that a stale student tab cannot overwrite a response. A student never supplies their own role or target unit. Stale writes return 409. Refresh and review the new data before deciding again.

## Why this architecture

| Decision | Practical reason | Boundary |
|---|---|---|
| Plain modules and [one desk](../web/core/desk-ui.mjs) with two adapters | Pages and the server share controls, guidance and visit cards | Browser storage is a fictional demo. It has no server authority |
| One FastAPI worker and [expiring visitor state](../app/visitors.py) | Editor snapshots and in-flight checks stay small and isolated | A restart invalidates sessions and unsaved editor changes |
| SQLite on a private persistent volume | Transactional cross-profile tickets, version checks, no external database | Single writer, small queues. The office projects tickets from JSON. Benchmark real volume before considering normalized tables and a multi-node database |
| Operator-issued access keys | Test two real roles without an external identity provider | Bearer possession grants access. No institutional verification, MFA or self-service recovery |
| Manual calendar file and visible next action | No background job, external callback or hidden data transfer | A saved event keeps an opaque UID and advances the sequence on date changes. Import behavior depends on the calendar. Cancellation here cannot remove an external copy |
| One [provider boundary](../app/provider.py) | Reserve before sending, reject malformed replies, record content-free diagnostics | POSIX locks are for one trusted installation. Live inference is disabled on a public origin |

The task store is schema version 1. Task, ticket and reply data are bounded, including 40 tasks per desk, rolling task history and finite ticket revisions. These are workflow records, not tamper-proof audit logs. No SMTP, inbox scraping, browser automation, payments, n8n or phone calls run on the user's behalf.

## Source comparison and pickup

[Notice extraction](../app/documents.py) and the [browser reader](../web/core/model.mjs) preserve a complete source line for each distinct document instruction. A later exception for the same item remains visible. When the display exceeds eight dates, eight amounts or twelve document mentions, a warning replaces the shortcut to a task list. The [server](../app/extensions.py) checks labelled assertions across the full text for conflicting facts, even after the preview fills. It withholds one-click comparisons for incomplete previews. Attaching steps still requires reviewing the bounded source, choosing roles and confirming each conflict.

[Document AI results](https://docs.sarvam.ai/doc-ai/extract/response-format) enter through a [single-page check](../app/pages.py). The desk requires a completed extraction, one total and one processed page, valid field types, page-one sources and positive confidence. Success or failure subtotals, when present, must agree. Keep the original page available for human inspection. An annotated transcript can still be incorrect.

The [payment guide](../web/core/staff-check.mjs) recognizes a small set of complete sentences. It copies the currency and amount into fixed Tamil or Hindi text and withholds a partial match. It has no translation API, payment or messaging authority. The [recorded search replay](../site/search-study.mjs) runs the active matcher against the same fictional lines alongside a historical provider position.

The [translation adapter](../app/translation.py) separates protected lines and user-marked names from English content before dispatch. The reader shows the original with the result. Marker, language and negative-instruction checks can withhold a suggestion. Unmatched document terms require a separate inspection. Word matches cannot certify meaning. Translation never authorizes a draft or writes a checklist.

[Calendar suggestions](../web/core/next.mjs) inspect an open source step, including selected Tamil and Devanagari digit forms. A proposed date leaves storage untouched until the user saves it. Cancellations and completed steps suppress obsolete suggestions. The [counter card](../web/core/visit.mjs) computes vocabulary from the remaining steps. The original wording travels with the export.

[Pages](../site/app.mjs) keeps a single mounted desk. Hash navigation changes which tool is visible. Explicit commands create the fictional request and return a review token bound to the desk version, task, subject and complete body. Approval and submission are separate. Reopening the message removes handoff authority. These checks help an honest user in one browser profile. A visitor controls their own browser storage, so this is unsuitable for verifying identities or delivering real requests.

Recording and optional on-device dictation are separate. Public audio is never submitted. The browser releases the microphone on stop, closes late streams and removes the preview on exit. Dictation checks for a local pack and refuses remote fallback. Captured words stay editable until the user accepts them. [Browser tests](../tests/browser-public-voice.js) simulate the recorder input and speech recognition service.

The personal offline microphone check uses the local audio stream and releases it on stop, cancellation or late permission. It has no transcription action. The separate live upload flow needs user consent and an available operation allowance.

[Ask my desk](ASK-MY-DESK.md) passes one refreshed task to the [question reader](../web/core/desk-answer.mjs). The dialog receives a read callback and, for eligible threads, an editor. It has no message or completion command. A timed answer expires, and leaving the page stops local speech. A mismatched server clock suppresses the travel decision. An optional loopback-only agent may suggest a question from a reviewed clip. Its signing request and socket are separately reserved. Neither receives saved task text. A user selects a question and the local evaluator computes the answer.

The visit time comparison reads a new copy of the task for each check. Its only additional input is a separately typed estimate. The local question reader requires an eligible, packed visit and compares whole minutes from the later of opening or now. Durations never enter provider payloads, task persistence or the office draft. Editing minutes clears the old estimate and stops local playback. A positive margin expires within 45 seconds or at the next minute.

The [pickup evaluator](../web/core/pickup.mjs) recomputes a view from retained sources and unresolved steps. It rejects incomplete source coverage, conflicting slots, untrusted replies and unsupported context. A person explicitly checks applicability, proxy status and packed items. Saved choices belong to the requester. A clock tick, tab change or desk revision can invalidate the displayed result. Neither packing nor crossing a time boundary updates the office decision. A follow-up returns to preview and approval.

The [staff checker](../web/core/staff-check.mjs) uses the same slot parser. It treats prose as text, flags likely gaps and supports an all-lines-or-original reading guide. Edits invalidate export approval. This browser aid cannot authorize delivery. The server independently enforces permissions, revisions and input restrictions for staff replies. Guest views expire against the session lifetime returned by the server. Revocation takes effect at the server on the next access, with no remote erasure of copies already seen.

## Continuing a request

- **Who does what.** The [shared thread UI](../web/core/thread-ui.mjs) proposes labels for short quoted steps. The requester can correct each role. An estimate and a conditional instruction carry different meanings from a commitment. A later reply retains earlier open work. A requester can explicitly supersede a step, ask the assigned office a question, or confirm completion after handling all outstanding items. An internal staff resolution records a report, with no authority to attest pickup.
- **Timing.** [Server state](../app/tasks.py) and [browser examples](../web/core/thread.mjs) use saved dates and events. A reviewed promise can suggest checking the next day. Unanswered office tickets can prompt a status question after three days, a chosen date, or a near deadline. A future reminder takes precedence. After a question the prompt waits at least a day. A later suggestion to ask for a contact stays with the original office. There is no worker sending reminders or contacting a third party.
- **New evidence.** [Notice review](../app/notice_steps.py) attaches selected lines and their source to an existing request. A version mismatch forces fresh review. A disputed date or amount does not rewrite the submitted message. Keep the old obligation open until someone knowingly resolves or supersedes it. Image extraction is an optional, consented local pilot. On Pages use fictional text.
- **Two paths for speech.** [Audio handling](../app/desk_audio.py) rechecks account, task or ticket and version after inference. Staff may compare Dictate’s presentation with the original transcript. Edited text needs review. Incoming notes use Saaras or manual transcription. [On-device readback](../web/core/spoken.mjs) requires an explicitly local browser voice. A transcript, a label and the final submitted message are different artifacts.
- **A private answer.** A student may instead issue [one capability](../app/reply_links.py) for an approved copy. The URL carries 32 random bytes in its fragment. The dedicated [receiver](../web/reply.js) removes it from the visible URL. The server stores a digest, issues a separate view permit and rechecks expiry, credential generation and body digest inside the write transaction. Up to eight views and one reply are allowed for 24 hours. There is no guest provider access. A holder is unverified even if they claim to be staff. The server requires an exact original prefix when a listener adds a transcript. Open steps retain their source and channel beyond the four-message history window. The desk separates the two voices in the review and export and excludes guest dates from automatic suggestions. Use assigned accounts for authenticated correspondence. See the [runbook](RUNBOOK.md#try-a-private-reply) for audio retention and revocation.

## Following the source

The browser recognizes a few ways of asking about a substitute collector, a refund, a returned document or a digital image. It checks the requested service, document and named person before ranking the original lines. A general nominee rule can appear below a specific match. A rule naming only a different relative must not be treated as the requested person's rule. No match leaves the source in place. [Replay and limitations](../eval/source-search.md#current-replay).

The [word matcher](../web/core/source-find.mjs) groups a small number of terms across scripts and preserves each original source and line order. Prior replies are explicitly labelled. A [second path](../app/source_search.py) is available only with its own allowance. The server reads one eligible source by task, owner and version, checks the source digest and gives the user the exact question and lines for review. The 90-second preview is single-use. The server checks for changed state after provider return. Only a position in the original source can return to the client. Questions and vectors are excluded from SQLite and provider metrics.

## Trust boundaries

**Optional spend limits.** The request context returns the server-validated account. The [allowance](../app/allowance.py) uses the account's internal ID, office, role and credential generation. A serialized transaction checks active membership, expiry, revocation, per-person attempts and the pool ceiling before incrementing. SQLite uses an immediate write transaction. PostgreSQL also guards the increment with a trigger that rejects reductions, inactive grants, stale generations and exceeded limits. A separate operator ledger still has to authorize the exact operation before transport. The two stores do not commit together. A denial at the second gate can leave a conservative reservation without a billable call. [Recovery and reconciliation](RUNBOOK.md#account-spending-controls).

- **Device** — raw speech preview and selected images are sensitive. The UI uses text nodes, explicit controls and a restricted CSP. Clipboard, downloads, chosen handoff URLs, history and backups are outside the app's deletion controls.
- **Session** — exact origin and host, HTTP-only SameSite cookies, secure cookie on HTTPS, per-session nonces, request length and content-type checks. Sign-in and sign-out rotate session identity. Server checks role generation before guarded operations and again after long work. Browser sign-out also clears peer tabs when BroadcastChannel is available.
- **Storage** — local personal desks use a separate opaque persistent cookie. Account desks use a server-chosen private owner ID. Only a digest of each random sign-in credential is in the account database. SQLite data is plaintext at rest. Protect the filesystem and snapshots. Never use real student records in a public sample.
- **Inference** — uploaded notices, model text and replies can contain false or unsafe instructions. [Page normalization](../app/pages.py) verifies one limited PNG, strips ancillary metadata and bounds inflation. Source checks reduce risk but can't establish the truth of a document, the intent of a sender or translation equivalence. The user must review all claims.
- **Deployment** — the [runbook](RUNBOOK.md) covers recovery, service limits and the separate approval required for external hosting.

## Starting a note while the desk loads

On the [Signature branch](SIGNATURE.md), the public editor is ordinary HTML. [capture.mjs](../site/capture.mjs) mounts the on-device voice controls once, independently of the task graph. The full [sample entry](../site/app.mjs) keeps the same editor and controller. No microphone starts automatically. The public page blocks network data requests with its content security policy.

On the account side, a pending or failed task list leaves note text editable. Writes wait for an authoritative list. [The delayed-load regression](../tests/browser-desk-load.js) covers the failed lookup and recovery. The signed-in server still determines role, office, visible rows and the exact approved text.

Desk answers can open the existing review for a saved task. They cannot commit a counter change or mark the task complete. The pickup editor advances its own revision after saving. A change in another tab invalidates the open review. [Review and focus checks](../tests/browser-ask-recovery.js) cover stale answers, draft preservation and a delayed dialog close.
