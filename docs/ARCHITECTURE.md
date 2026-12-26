# Mudichachu Architecture & Engineering Decisions

## Unified Product Architecture

Mudichachu runs **one canonical interactive frontend** (`web/core/`) across two clearly isolated operating modes:

```mermaid
flowchart LR
  subgraph UI["Canonical Frontend (web/core/)"]
    T["tokens.css + self-hosted fonts"]
    M["model.mjs (catalog, safe DOM, local notice parser)"]
    D["desk-ui.mjs (Pending Desk, capabilities, workflows, notice & advisory views)"]
    R["runtime.mjs (adapter contract)"]
  end

  subgraph Demo["Demo Mode (GitHub Pages / ?mode=demo)"]
    DA["demo-adapter.mjs (mudichachu:demo:tasks:v2)"]
    DS["demo-story.mjs (replayable fictional state)"]
  end

  subgraph Live["Live / Local Backend Mode (FastAPI)"]
    LA["live-adapter.mjs (X-Nonce, version, digest)"]
    API["app/main.py + app/tasks.py + app/extensions.py"]
    DB["SQLite (schema v1, secure_delete, 0600)"]
    SV["Sarvam Adapters (Saaras · 105B · Bulbul · Doc AI* · Mayura* · Prism*)"]
  end

  UI --> R
  R --> DA
  DA --> DS
  R --> LA
  LA --> API
  API --> DB
  API --> SV
```

`*` Document AI, Mayura, and Prism have **offline contract-tested adapters**; live calls remain disabled until explicitly authorized by the owner.

### Operating Mode Isolation Guarantees
- **Demo mode (`connect-src 'none'` on Pages, or `/?mode=demo`)**: stores the demo desk under `mudichachu:demo:tasks:v2` and Pages example progress under `mudichachu:desk:v1`, never calls `fetch`, never touches backend session cookies, and displays `Demo · Simulated · No API calls`.
- **Local Backend mode (`MUDICHACHU_MODE=offline`)**: exercises the real FastAPI security, revision, digest, SQLite persistence, and notice-parsing boundaries with deterministic fixtures (`Offline` pill).
- **Live mode (`MUDICHACHU_MODE=live`)**: dispatches only with explicit `GRANT_CONFIRMED=yes`, `MUDICHACHU_PILOT=1`, cumulative ledger reservation before dispatch, and zero automatic retries (`Live` pill). Errors never silently degrade to fake AI success.

## Approval and simulated office

A desk belongs to one browser profile. A ticket lives inside its originating task. One transaction checks the expected desk version and writes both records. This avoids a second identity store or a cross-account message queue for a simulation. Public examples reconstruct valid transitions before producing a snapshot. Local snapshots require the server’s approved digest. Neither adapter trusts a supplied message body as proof of approval.

```text
Approved snapshot → received → seen → needs information → resolved or rejected
                                 └→ resolved or rejected
Office reply → pending review → selected checklist → user confirms completion
```

The desk version guards competing writes. A ticket revision counts office events. The immutable request, bounded ticket history and pending text remain attached to the task. Accepting the exact pending source records the ticket revision and clears the old reminder. Earlier open items carry forward. Resolving a ticket never approves an email or checks off the student's work. Cancel clears the reminder. Reopen restores the previous nonterminal state. The app keeps 40 tasks, 20 office events per ticket, 30 recent task events and up to four older reply snapshots per task. This is personal history, unsuitable for a regulated audit trail.

SQLite is single-node, with a hashed browser cookie identifier and 30-day expiry cleaned opportunistically. Profile access grants access to its saved data. The public demo uses same-origin browser storage and Web Locks where supported. Clear both data sets on a shared device. Reloading preserves saved changes only. Production staff access would require authenticated roles, tenant-bound authorization and independently durable auditing.

## Architecture Decision Records (ADRs)

| ADR | Decision | Alternative Considered | Trade-off / Justification |
|---|---|---|---|
| ADR-01 | Vanilla ES modules + CSS tokens (`web/core/`) shared between FastAPI & Pages | React + Vite + npm build | Zero bundle/dependency churn, strict CSP with zero inline scripts, instant `node --test` and clean-clone CI. |
| ADR-02 | FastAPI + single-process SQLite (`PRAGMA user_version=1`, `secure_delete=ON`) | Postgres + Redis + Celery | Appropriate for trusted loopback single-owner persistence; atomic backup via `scripts/backup_tasks.py`. Multi-tenant hosting would require Postgres/auth/IAM. |
| ADR-03 | Verbatim quote + protected token validation (`app/insights.py`) | Naive `quote in source` check | Rejects clipped INR amounts (`₹750` from `₹7500`), dropped negations (`not`, `வேண்டாம்`, `नहीं`), reordered spans, and invented digits in Tamil explanations. |
| ADR-04 | Explicit `desk_owner` cookie format check + server-minted preview ownership | Client-chosen cookie value | Mitigates session/cookie fixation while preserving separate browser profile desks. |
| ADR-05 | Linked follow-up/response drafts (`prepare_task`) preserve `nonce`, clear approval/audio, bind to desk `version` | Copying draft text manually | Prevents stale approvals, keeps confirmed dates/roles intact, invalidates draft on intervening reply or task edit (HTTP 409). |
| ADR-06 | Magic-byte upload validation + untrusted prompt-injection warnings | Extension-based upload trusting | Rejects HTML/SVG/JS-PDF/null-byte/traversal uploads and surfaces adversarial notice text without executing it. |
| ADR-07 | Offline contract adapters for Document AI, Mayura, Prism + `GET /api/capabilities` | Hardcoded "coming soon" mocks | Fake transports verify selected request and response shapes. Live dispatch, access and billing controls remain separate work. |

## Threat Model Summary

| Surface | Threat | Mitigation |
|---|---|---|
| Browser / DOM | XSS from untrusted notice, reply, or subject | Safe DOM creation (`textContent`), zero untrusted `innerHTML`, strict CSP (`default-src 'self'`, `connect-src 'none'` on Pages). |
| Session / CSRF | Cross-origin mutation, cookie fixation, replay | Exact `Host`/`Origin` check, per-session `X-Nonce`, `HttpOnly; SameSite=Strict` cookies, 43-char base64url `desk_owner` check. |
| State / Approval | Stale approval, silent edit, lost checklist item | Revision + SHA-256 digest binding; edits clear approval/audio; `outstanding` items carry across replies; `linked_current` returns HTTP 409 on intervening task changes. |
| Uploads / Notices | Polyglot files, SVG/HTML, prompt injection | Magic-byte validation (`%PDF-`, PNG, JPEG, UTF-8 plain text), `/JavaScript` PDF rejection, size caps, `INJECTION_PATTERNS` advisory warning; text never executed as instructions. |
| Provider Billing | Runaway loops / unauthorized spend | Pre-dispatch `fcntl`-locked ledger (`.local/calls.json`), zero retries, persistent block on `401/402/403`, optional DynamoDB atomic debit prototype (`app/budget.py`). |
| Persistence | Schema mismatch or corrupt DB | `PRAGMA user_version` fail-closed check (HTTP 503), `PRAGMA integrity_check` in `scripts/backup_tasks.py`, `0600` file permissions, 30-day TTL purge. |
| Enterprise Scope | Overclaiming IAM/multi-tenancy | Explicitly labelled **single-owner workflow demonstration** (`GET /api/workflows`, `GET /api/capabilities`). No SSO/RBAC/multi-tenant database claimed. |

## Sarvam Integration Matrix

| Product | Endpoint | Status | Job |
|---|---|---|---|
| Saaras v4 | `POST /speech-to-text` | Live-verified previously | Tamil/Tanglish/English speech input |
| Sarvam 105B | `POST /v2/chat/completions` | Live-verified previously (multi-intent `plan` hit HTTP 422 on live pilot) | Extraction, drafting, Tamil explanation, reply analysis |
| Bulbul v3 | `POST /text-to-speech` | Live-verified previously | Tamil explanation audio (`ishita`) |
| Document AI | `POST /doc-ai/v1/job/extract` → status → results | Offline contract-ready (local text parser active) | Async PDF/image notice extraction |
| Mayura (`mayura:v1`) | `POST /translate` | Offline contract-ready (placeholder-masked) | Colloquial Tamil & Hindi translation |
| Prism (`sarvam-prism`) | `POST /v2/systemone` | Offline contract-ready (deterministic cues active) | Advisory `noul` check for added promises/attachments |
