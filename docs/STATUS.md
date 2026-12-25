# Mudichachu · 25 December 2026 (`feat/unified-platform`)

[Public offline story](https://sudharsan-m-16.github.io/mudichachu/) · [Architecture](ARCHITECTURE.md) · [Historical checks](ACCEPTANCE.md) · [Task evaluation](../eval/task-pilot.md)

**Branch status.** Local branch `feat/unified-platform` consolidates the interactive frontend into `web/core/` (shared design tokens, self-hosted fonts in `web/fonts/`, runtime adapter contract, Demo and Live adapters, and unified Pending Desk / notice / workflow / capability components) while keeping `main` unchanged and unpushed.

**Verified offline.**
- Python: **159 passed**, 1 Starlette deprecation warning, **95%** combined statement/branch coverage (`ruff` clean).
- Node frontend: **11 passed** (`tests/pages.test.mjs`, `tests/unified_frontend.test.mjs`); strict `connect-src 'none'` CSP and zero inline scripts on Pages.
- Evaluations: `eval.run --offline` **5/5**; `eval.workflow_eval --write` **11/11** evidence cases (`naive_false_accepts: 8` vs `verbatim_false_accepts: 0`), **3/3** notice cases, Mayura round-trip and Prism deterministic advisory PASS.
- Pages build & release scan: **24** public assets built (`scripts/build_pages.py`); **111** indexed files scanned cleanly (`scripts/check_release.py`).
- Real Chromium Playwright: `browser-pages.js` (7 widths), `browser-access.js` (5 widths, 200% zoom, CLS ≤ 0.041), `browser.js` (6 widths, swap conflict, correction, Tamil explanation, clipboard equality, XSS escaping), `browser-unified.js` (capabilities, workflows, notice analyzer, prompt-injection guard, `/?mode=demo` isolation), `browser-tasks.js` + real FastAPI restart + `browser-resume.js` all **PASS**.

**Sarvam integrations.**
- Previously live-verified (no new calls made; all 7 prior pilot attempts exhausted): Saaras v4, Sarvam 105B (note: multi-intent `plan` returned HTTP 422 on live pilot), Bulbul v3.
- Offline contract-ready only (`verified_live: false`): Document AI (`/doc-ai/v1/job/extract` async flow; local text notice parser + upload magic-byte guard active), Mayura (`mayura:v1` `/translate` with placeholder masking and Hindi script checks), Prism (`sarvam-prism` `/v2/systemone` `noul` advisory check; deterministic cues active).

**Enterprise scope.** Single-owner workflow demonstration templates (Academic, HR, Finance, Operations, Customer ops, Project). Not multi-tenant SSO/IAM production deployment.

**Remaining owner actions.** Separate authorization before any live Sarvam call (especially multi-intent `plan` retest, Document AI, Mayura, Hindi, Prism, and fresh replies), physical microphone/playback check, independent student trials and fluent Tamil review, and approval before pushing/merging `feat/unified-platform` or deploying any cloud backend.
