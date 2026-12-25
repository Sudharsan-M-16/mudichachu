# Local task pilot · 25 December 2026

One authorized run through FastAPI TestClient and real Sarvam adapters. No retry. The voice input was a known synthetic English development recording. These are seconds measured around whole application requests, rounded to hundredths. They include local work and network time.

| Route | Seconds | Observed result |
|---|---:|---|
| Saaras transcription | 0.51 | HTTP 200. Acceptable for the extraction below. No reference word error measurement. |
| 105B interpretation | 4.24 | HTTP 200. Office and certificate matched. Request date 12 December 2026, application deadline 10 January 2027. |
| Confirm | 0.00 | Test harness selected the returned items. |
| 105B drafting | 0.25 | HTTP 200. AI composition with both protected sentences exactly once. No flagged issues or warnings. |
| 105B Tamil explanation | 0.21 | HTTP 200. Both expected Tamil fact lines present once. |
| Bulbul | 1.42 | HTTP 200. WAV decoded and validated programmatically. No listening test. |
| Approval and copy | 0.00 each | Automated test of exact current subject and body. No human approval, clipboard or delivery in this run. |
| Save approved task | 0.02 | HTTP 200. Temporary SQLite store. |
| 105B task separation | 0.14 | **FAIL**. Application HTTP 422 for a reference request and a travel claim. No accepted plan. |
| 105B reply analysis | 0.25 | HTTP 200. **PASS**. See case below. |

The seven reservations covered one transcription, five chat completions and one synthesis. The test program had already allocated a model call to task separation before the additional ambiguous reply was requested. The cap is exhausted. No second live reply ran.

**Reply case.** A separate fictional certificate task received a ready-for-collection reply requiring an original student ID before 4 PM. The validated result classified it as `requires_action`. Exact source excerpts contained both “student ID” and “4 PM”. The Tamil field contained Tamil script. The test stopped at proposal validation. It did not accept or complete the live reply, or attach it to the first approved draft.

**Telemetry limits.** The harness retained only timings, route outcomes and assertion results. Raw model outputs, usage objects, token counts, billed credits and the underlying reason for the 422 are unavailable. A 422 at the app boundary does not establish a provider outage. Do not estimate costs or general accuracy. The next authorized run should capture allowlisted usage counts, validation categories and redacted output fields before discarding payloads.

## Separate regression evidence

- A real offline browser and Uvicorn process saved a corrected application deadline of 15 January 2027 with the unchanged December request date. A second browser context saw no tasks. After a server process restart using the same database and browser profile, both dates and the reminder remained. A two-line manual checklist cleared the reminder on acceptance. Completion persisted after both steps were checked. See [capture](../tests/browser-tasks.js) and [resume](../tests/browser-resume.js).
- The [simulated provider browser test](../tests/browser-proposals.js) used a fixed two-intent proposal, an unclear “Send it soon” response, then a request for ID and a form by 4 PM. Clarification, Tamil display, two checklist items and completion passed. This exercises UI state, not model accuracy.
- [API tests](../tests/test_tasks.py) cover mock HTTP, unsupported evidence, cross-profile isolation, version conflicts, replaced previews, invalid reminder dates, blocked early completion, corrections and approval boundaries.

## Next user test

With consent, give each student a separate fresh profile and fictional details. Ask them to correct a deadline without changing the request date, find the saved task after reload and resolve a reply requesting two documents. Observe unaided completion, time, stumbles, edits and willingness to send on a 1–5 scale. Ask an independent Tamil speaker to restate the date roles and action before reading the English. Record aggregate findings only. No independent participants yet.
