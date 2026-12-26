# Connected desk release checks · 26 December 2026

Code revisions `f500dee` and `ad45092` built on `e66d074`. These are engineering checks using fictional data. No new provider requests or human trials ran.

| Question | Observation | Reproduce |
|---|---|---|
| Can I follow a certificate from approval through pickup? | Chromium exercised the FastAPI offline path. On Pages the same test used a ₹2,450 claim. Each loop included office review, return, reload, checklist, completion, reopening and selecting two of three planned requests. | [Browser case](../tests/browser-office.js) |
| Is the simulation isolated? | API tests rejected a mismatched digest, duplicate opening, stale write, second pending response, early close and edits after a terminal ticket decision. A fresh visitor saw no task. An independent browser context and real server restart retained the original profile's corrected dates and reminder. | [API](../tests/test_tasks.py), [capture](../tests/browser-tasks.js), [resume](../tests/browser-resume.js) |
| Can the user act on a notice? | Both adapters proposed an original receipt and a May deadline from pasted text. A planted instruction led to no one-click proposal. The conflict example required choosing one of two dates. | [Notice](../tests/browser-notice-tasks.js), [Pages](../tests/browser-pages.js) |
| Do reply obligations survive? | A mock suggested an unclear first reply. Two later steps alone could not close it. The browser check now explicitly resolves the older item. A simulated proposal does not establish model performance. | [Proposal check](../tests/browser-proposals.js) |
| Can the user recover? | Denied microphone, typed clarification, denied clipboard and silent WAV preview checks passed locally. Human listening was not tested. | [Fallback](../tests/browser-fallback.js), [preview](../tests/preview.js) |
| Does the release build? | Fresh local checkout, locked dependencies, Ruff, 166 Python tests with one Starlette deprecation warning, 95% combined coverage and 14 Node tests. A read-only single-worker Docker sample served both probes, shared JS and a self-hosted font. | [Setup](../README.md#reproduce), [runbook](../docs/RUNBOOK.md) |

The controlled email set passed 5/5. The existing synthetic workflow set classified 11/11 evidence cases and 3/3 notice cases. Simple substring checks accepted eight bad spans, the stricter check accepted zero on that set. These are regression inputs, with no new independent accuracy estimate. The [frozen evaluations](report.md) and [provider pilot](task-pilot.md) remain unchanged. Run `uv run --offline python -m eval.workflow_eval` to print the current checks without rewriting historical results.

## Browser observations

Chromium via Playwright CLI tested Pages at 320, 360, 390, 768, 1024, 1280 and 1440 CSS pixels. The checks covered keyboard access, reduced motion, clipboard, calendar, date roles, reload, proposal selection and no external service calls during office interactions. The YouTube test intercepted a fake embed and confirmed it only loaded after a click. There is no public video URL configured yet.

In a single unthrottled localhost run with cache disabled, Pages LCP was 64 ms at 1440 px and 60 ms at 390 px. CLS was 0.0061 and 0.0040 respectively. The FastAPI fixture path from keyboard activation to confirmation took 25–26 ms across five local viewports. These measure local rendering, not hosting or inference latency. An initial mobile axe run flagged contrast during a state change. After removing the transition the scan returned no violations at 1440, 390 and 320 px and in the task and office states. This is partial automation, with no WCAG certification, field or Lighthouse score.

## Provider evidence and open questions

The [chat contract](https://docs.sarvam.ai/api/token-factory/chat-completions) supports a structured reply. The earlier 422 identified an application rejection. Its response and token data were not retained, so there is no substantiated provider root cause. Current checks distinguish transport, finish, schema, evidence and translation failures. Plan gaps may contain only punctuation and limited connectors. A left-out task or detached time can lead to abstention. Use one line per request, select the desired lines and retain the source when editing titles.

[Document AI](https://docs.sarvam.ai/doc-ai/extract/overview), [Mayura](https://docs.sarvam.ai/api-reference/text/translate-text) and [Prism](https://docs.sarvam.ai/api/token-factory/decisions-api) have injected offline contracts. No extension is wired to a metered production transport. Tests cover job identity and timeout, script and ordered placeholders, and advisory decision shapes. No translation preference or Prism benefit has been measured. The product cannot verify arbitrary semantics, particularly negation or shared conditions across languages. Pattern checks can miss both invalid and valid cases.

## Prospective verification

1. Use a fresh, fictional two-intent input with one amount bound to the second task. Require two exact spans. Edit the title of one and decline the other. Record any abstention.
2. Test a reply requiring a receipt and a dated collection step. Compare each quotation, Tamil polarity and digits against the source. An independent vague reply must request clarification. Record the first failure without retry. Save only validation categories, counts, timing and manually verified outcomes.
3. With consent, ask three students separately to find a date mismatch, approve the right version, recover the saved task and finish the simulated pickup. Record unaided completion, seconds, errors, help and willingness to reuse. Ask a fluent Tamil reader to restate the two date roles and pickup requirement before seeing the English. Discard each test profile. Keep personal details and recordings out of the repository.
