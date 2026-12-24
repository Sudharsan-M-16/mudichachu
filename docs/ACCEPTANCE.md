# Acceptance ledger

Local status only. P runs uv run --offline pytest -q against tests/. F = test_flow.py, C = test_chain.py, S = test_security.py, W = test_provider.py. E runs uv run --offline python -m eval.run --offline. B uses Chromium as below. PASS applies only to the named observation. Live and device gates are separate.

|BUILD ID|Status|Command and evidence|Remaining action|
|---|---|---|---|
|T01|PASS|P F test_flow and E full clean email|None offline|
|T02|PASS|P F test_flow and E two conflicts, approval blocked|None|
|T03|PASS|P F test_role_missing, E reordered|None|
|T04|PASS|P F test_slots, C test_bad_draft_retry, exact cardinality and fallback|Live draft in eval/report.md|
|T05|PASS|P F test_reimbursement, test_role_missing, S test_precise_date|Narrow INR grammar|
|T06|PASS|P F test_slots and test_more_scans|Review terms outside tested families|
|T07|PASS|P C test_untrusted and test_swapped_evidence, F test_general, S test_partial_amount|Human check ambiguous meaning|
|T08|PASS|P C test_spoken with mock HTTP, F test_correction and test_cancel|Real speech BLOCKED|
|T09|PASS|P C test_delayed and test_delayed_readback, B edit after copy|Delayed clipboard platform behavior NOT RUN|
|T10|PASS|P F test_origins, test_warning, test_strict_approval, test_flow. E isolated from copy|None local|
|T11|PASS|P W test_limit, C test_billing, F test_no_network, S test_missing_grant_and_key|Live reservations observed. P test_pilot.py verifies 2/6/2 ceilings|
|T12|PASS|P W test_audio, C test_invalid_audio and test_spoken. B preview.js|Hardware NOT RUN|
|T13|PASS|B browser-fallback.js simulated denial and type, preview.js discard|Real cancel, no-device and permission timeout NOT RUN|
|T14|PASS|P C test_tamil_fallback, test_invalid_audio, test_delayed_readback|Real decode PASS, human review NOT RUN|
|T15|PASS|P S test_hidden_controls, B hostile subject rendered literally, staged-file inspection|No independent penetration audit|
|T16|PASS|B corrected and swapped email at three widths and Tab/Enter, staged checkout-index export with UV_OFFLINE=1, locked sync, 28 tests at previous checkpoint, E, health and root|Actual remote clone and CI NOT RUN|

## Browser procedure B

Use an isolated offline server with no work in progress. Tests reset the session. With an installed Chromium and Playwright CLI, open http://127.0.0.1:8000 and run the following in that session.

```sh
playwright-cli run-code --filename tests/browser.js
playwright-cli run-code --filename tests/browser-fallback.js
playwright-cli run-code --filename tests/preview.js
playwright-cli close
```

The main script checks widths 1440, 390 and 340, keyboard, overflow, copy overlap, correction, fixture Tamil and exact clipboard equality. Screenshots in docs/review-*.png. Fallback and preview scripts expose the offline-hidden recorder in isolation without changing server mode. Preview uses silence. No playback claim. WSL browser here had Windows system fonts available through temporary fontconfig. Use a Tamil-capable system font.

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
