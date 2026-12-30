# Evaluation and evidence index

## Public sample in v1.0.6

The [signed-out workflow](../docs/RELEASE-1.0.6.md) uses local rules, example text and browser storage. In isolated Chromium at 320, 390 and 1440 CSS pixels, nine example reviews and nine typed certificate cases passed across Tamil, Tanglish and Hindi. Nine ambiguous day references required explicit choices. The source checks exercised 15 lookups across the three widths. Repeating a scenario at another width tests presentation and interaction. It adds no independent language examples.

The [draft exercise](../tests/browser-public-share.js) intercepted Gmail, mailto and WhatsApp before navigation. Decoded recipients, subjects, line breaks, Tamil and Hindi matched the reviewed values. A malformed address, an edit and a stale approval blocked opening. The [paired player exercise](../tests/browser-bulletin-review.js) used two synthetic WAV files. It verified replacement, exclusive playback, review invalidation and transcript-only storage. “Collection has moved” lacked the service name and produced no applicable counter change. This strict case remains in [the negative tests](../tests/announcement.test.mjs). A complete certificate collection announcement placed the trip on hold for a decision.

The provider evidence remains eight controlled API pilots plus one [owner-reviewed dashboard output](../docs/PICKUP-UPDATES.md#dashboard-reconciliation). External delivery, native mail clients, automated transcription of the new clips and independent reader comprehension were outside these checks. See the [acceptance ledger](../docs/ACCEPTANCE.md#public-release-checks) for scope and limitations.

## Post-submission accounts and sharing

30 December 2026 · [Hosted results](../docs/ACCEPTANCE.md#render-with-neon) · [External draft results](../docs/ACCEPTANCE.md#external-drafts-and-sign-out) · [Release status](../docs/STATUS.md)

The hosted trial traced one approved message and one private note through two authenticated browser profiles. Staff received one ticket with the exact approved text and saw no private note. Both cross-role list reads returned 403. The student confirmed the counter change and completed both steps. A separate PostgreSQL read found identical saved state before and after the reported restarts. This was a single automated exchange. The [earlier assisted Android and Windows exercise](../docs/ACCEPTANCE.md#android-and-windows-over-usb) used a local server.

The [composer cases](../tests/handoff.test.mjs) and [browser checks](../tests/browser-delivery.js) compare decoded addresses, subjects, line breaks and multilingual text against the approved copy. Opening was blocked for an edited draft, a changed destination during validation and a stale approval from another tab. Tests intercept links before dispatch. They cannot establish external delivery. The browser review included 30 automated accessibility scans with zero reported violations. A separate regression for a full request bucket verified that an authenticated user can still sign out without resetting that bucket.

These checks added no provider samples or independent participants. The hosted exercise ended with all temporary access revoked.

## Document choices and responsibility

29 December 2026 · [20 frozen examples](reading-roles.json) · [Regression checks](../tests/test_reading_fidelity.py) · Run `uv run --offline pytest -q tests/test_reading_fidelity.py`.

A student who can bring either document should not be told to bring both. A person collecting a certificate may be different from the person responsible for a letter. These developer-written cases were committed in `ac4b947` before changing the rules. They compare English evidence with supplied Tamil and Hindi readings. The decision is whether to display the suggestion normally or flag it for review. This measures the local safeguard, without new translation calls.

| Cases | Baseline | First change | Final replay |
|---|---:|---:|---:|
| Development | 4/8 | 8/8 | 8/8 |
| Transfer | 5/12 | 11/12 | 12/12 |
| Tamil summary comparisons, development subset | 2/4 | 4/4 | 4/4 |
| Tamil summary comparisons, transfer subset | 3/6 | 6/6 | 6/6 |

The initial transfer run missed six unsafe suggestions and held one acceptable reading. The first change caught the six unsafe cases, but the Hindi verb माँगें still triggered the parent check. The final fix treats the complete word as a verb. The 12/12 result reuses seen inputs. The summary rows overlap the other two rows. Ten additional diagnostic pairs exposed four misses and two false warnings, moving from 4/10 to 10/10 after fixes. These are regression examples, with no independent accuracy estimate.

The earlier [instruction checks](office-precision.json) and [desk examples](desk-language.json) still passed 74/74 and 82/82 on replay. The four earlier paraphrases matched locally. The [retrieval comparison](source-search.md#current-replay) remains a small controlled comparison. No additional Prism benefit or live Mayura quality gain was established.

For [Content Studio](../docs/PICKUP-UPDATES.md#dashboard-reconciliation), the owner heard the destination correctly. Decoding and browser playback checks establish technical usability. The file duration alone cannot establish a correct translation.

## Search and reading decisions

29 December 2026 · [Cases](desk-language.json) · [Scorer](desk_language.py) · [Four earlier questions](source-search.md#current-replay) · [Release checks](../docs/ACCEPTANCE.md#release-freeze)

Can the desk point to a relevant line, withhold a misleading translation and flag an unsupported claim? The developer wrote and froze 82 fictional examples in `2a98ffb` before the changes. Source search scores the first complete line or an explicit decision to show none. The translation check uses supplied English, Tamil and Hindi text and scores whether a suggestion can be shown normally or needs extra review. Draft checks compare the exact promise and attachment or payment categories.

| Decision | Development before | Development after | Transfer before | First transfer after changes | Final replay |
|---|---:|---:|---:|---:|---:|
| Source line or abstention | 11/24 | 24/24 | 9/20 | 20/20 | 20/20 |
| Supplied reading | 10/14 | 14/14 | 5/10 | 9/10 | 10/10 |
| Draft warning categories | 6/8 | 8/8 | 4/6 | 6/6 | 6/6 |

The first transfer run (`3322255`) found the expected line on 11 questions and withheld all nine unsupported matches. Before the change, two unsupported questions highlighted a line. All five unsafe readings were held, up from one. A valid Hindi reading also went to review because the word for hostel, `छात्रावास`, was mistaken for a student. After correcting the actor check in `3771415`, the same ten cases passed. The final column reuses those cases. The browser, supplied reading and draft labels are developer regressions. No independent participant or new model run contributed to these counts.

The earlier [two Prism comparisons](integrated-pilot.md) showed no additional warnings and no lost warnings against the local checks. The new draft cases run locally only. Neither the replay nor the small pilot establishes a general improvement from Prism. The [Tamil marker failure](integrated-pilot.md) remains a live failure. Passing a wording check cannot certify a translation.

Run from the repository root with Node and the locked Python environment. The evaluator checks the fixture digest and disjoint question or source wording across splits.

```sh
uv run --offline python -m eval.desk_language development
uv run --offline python -m eval.desk_language transfer
node eval/source_lookup.mjs
```

## Office instructions

The [74 fictional checks](office-precision.json) were committed in `f2e1b9e` before the [first rule change](https://github.com/Sudharsan-M-16/mudichachu/commit/35d6afd). Each row has an expected decision or first line, with zero meaning abstain. [The scorer](office_precision.py) verifies the input digest. The same developer wrote the cases and the code. The 28 transfer results were first inspected after the initial fix. These sets are now regression tests. They measure local behavior, with no speech, provider evaluation or independent readers.

| Decision | Development before | After | Transfer before | After |
| --- | ---: | ---: | ---: | ---: |
| Tamil caption preserves a single pickup move | 4/12 | 12/12 | 2/8 | 8/8 |
| Reply retains quantities, relationships and state | 10/16 | 16/16 | 4/8 | 8/8 |
| Relevant source first or no suggestion | 14/18 | 18/18 | 7/12 | 12/12 |
| Total correct | 28/46 | 46/46 | 13/28 | 28/28 |

The original rules accepted 31 unsafe candidates or wrong lines and missed two expected matches. The revised checks matched all labels and the browser agreed with the server on the 20 caption decisions. These are narrow rules. A fluent reader still needs to check language, applicability and omissions. The [four historical paraphrases](source-search.md#current-replay) show the cost of narrower matching.

One clean replay of the earlier 68 cases failed. “What amount is due?” was treated as a deadline. The [regression](../tests/source-find.test.mjs) contrasts a payment date, a deposit and a different fee. Both the 68-case and 48-case suites pass after separating price and date intent. The earlier Tamil payment failure remains in the provider evidence. The reviewed receipt guide uses local wording.

```sh
uv run --offline python -m eval.office_precision development
uv run --offline python -m eval.office_precision transfer
uv run --offline python -m eval.finish_checks
node eval/source_lookup.mjs
```

## Returning to the desk

The [48 additional fictional examples](continuation-cases.json) were fixed in `292b1c6` before the [rule changes](https://github.com/Sudharsan-M-16/mudichachu/commit/0513075). Run `uv run --offline python -m eval.finish_checks` to check both fixture digests and see any mismatches. The first run used the earlier rules. The same author examined the errors and corrected the rules.

| Measure on the additional examples | First run | Replay |
| --- | ---: | ---: |
| Correct source line first | 5/11 | 11/11 |
| No highlight for an unsupported question | 3/7 | 7/7 |
| Matching Tamil or Hindi suggestion available | 7/7 | 7/7 |
| Altered reading held for review | 3/9 | 9/9 |
| Correct pair of promise and attachment warnings | 6/14 | 14/14 |
| Needed review missed | 1 | 0 |
| Unnecessary review | 6 | 0 |

The first lookup could answer a hostel fee question with an exam fee. A counter change could retain both numbers while reversing direction. The draft adviser missed a plural payment claim and overflagged direct questions and denials. The revised local rules also classified all 16 draft cases in the earlier set correctly, including the two extra warnings recorded below. The approval check still sees the complete message.

These are regression results. A hit shows a source line for a person to check. The reading candidates were supplied text. No new Mayura translation, Prism comparison, Token Factory embedding or participant response was obtained. Keep the [original failures](integrated-pilot.md) and [earlier retrieval comparison](source-search.md) separate.

## Follow-up checks

The [68 fictional cases](finish-cases.json) and [scoring code](finish_checks.py) were committed at `ae2bfdf` with the v1.0.0 application unchanged. Run `uv run --offline python -m eval.finish_checks` with Node available. The script checks the file digest, prints the mismatches and tests the safety conditions used in CI.

| What was checked | v1.0.0 | First candidate `54dd0a3` | Corrected replay `d600fd8` |
| --- | ---: | ---: | ---: |
| Expected source ranked first | 16/22 | 21/22 | 22/22 |
| No highlight for an unsupported query | 4/10 | 9/10 | 10/10 |
| Matching Tamil or Hindi reading available | 9/9 | 9/9 | 9/9 |
| Risky reading withheld from ordinary playback | 2/11 | 11/11 | 11/11 |
| Both promise and attachment warnings classified correctly | 7/16 | 13/16 | 14/16 |
| Cases missing a required draft warning | 5 | 1 | 0 |
| Extra requests to review wording | 2 | 2 | 2 |

The first candidate highlighted unrelated transport text, missed an inflected Tamil form reference and missed a statement that a document was included. After those repairs the rules still flag a question about approval and a denial of attachment. A warning asks the author to check the wording. It cannot establish a payment, decision or attachment.

The same developer authored the cases and inspected the misses. The final column measures regression coverage. The reading inputs were supplied strings and the lookup used the local matcher. No new model accuracy, fluent-reader result, incremental Prism gain or hosted retrieval result follows from this replay. The [earlier source pilot](source-search.md), [original translation failures](integrated-pilot.md) and smaller release checks below remain separate.

## Competition release

[Reproduce locally](../README.md#reproduce) · [Acceptance ledger](../docs/ACCEPTANCE.md#competition-release) · [All eleven service boundaries](../docs/FINAL-ACCEPTANCE.md)

These [fictional probes](release-cases.json) were written and hashed before the corrections. They follow known failure patterns. The author saw the cases, so they are regression evidence, not independent generalization or human language tests. [Run the paired check](release_checks.py) with `uv run --offline python -m eval.release_checks`. Node reads the [same cases](release_checks.mjs). No network or model is required.

| Measure | Accepted rehearsal 22a2bbb | Application d2cb37e |
|---|---:|---:|
| Exact suggested role on a complete office sentence | 7/12 | 12/12 |
| Correctly withhold risky wording or show a matching reading, simulated Tamil or Hindi output | 5/10 | 10/10 |
| First local source line correct, including expected abstentions | 3/8 | 3/8 |

The five initial reading failures included false decisions, loss of uncertainty and new conditions or relative dates. Separate [negative cases](../tests/test_release_review.py) covered missing and swapped counts, an ambiguous Hindi day and a dropped restriction. A safe fallback preserves the original. It does not certify the model or prove that every condition survived.

For lookup, two of five answerable questions retrieved the expected line, one found the wrong line and two returned nothing. Only one of three unrelated questions correctly returned nothing. The user still sees the surrounding text and can edit a question for the office. No hosted comparison ran on these cases. The earlier [Token Factory study](source-search.md) used **different** questions. Neither set supports a general success rate.

The [pickup set](pickup_acceptance.mjs) returned the expected outcome in 22/22 cases with no unsafe ready result. The [transfer set](desk_transfer.mjs) answered 7/7 eligible questions and gave no ready result for 18 unsupported questions. The office connector used two scoped fictional requests. Reception by a staff account, a provider outcome and a student confirming physical collection are distinct events.

No new participant outcomes, Sarvam model results or spending were obtained. Preserve the earlier [Tamil marker failure, missing vocabulary and Prism comparison](integrated-pilot.md), [unverified staff summary](staff-reply.md) and [provider limits](../docs/COMPETITION.md#live-boundaries).

**28 December 2026** · [Voice-first regression results](../docs/ACCEPTANCE.md#voice-first-release-checks--28-december-2026) and [provider evidence](../docs/COMPETITION.md). Automated browser sessions used synthetic audio and a stand-in recognizer. The new handover check compares two authorized local clients using fictional records. Builder self-grading, human reading and live provider outcomes are tracked separately. Earlier evaluations below retain their original scopes and failures.

2026-12-24 19:28 UTC / Dec 25 IST. Local staged snapshot, no commit or remote. Reproduce with README commands. Code paths in app/domain.py, app/main.py and app/review.py. Development evidence only.

## Observed

Two fictional requests ran through extraction, confirmation, draft and fixture caption using eval/run.py. One local run took 2.31 ms for the certificate and 0.43 ms for reimbursement, excluding browser, I/O and human interaction. Single observations, no service latency measured.

|Complete email control|Expected|Observed|
|---|---|---|
|Certificate original|Clean|Clean|
|Reordered protected lines|Clean|Clean|
|Planted swap of December 12 and January 10|Two conflicts|Both request and application deadline conflicted|
|Reimbursement original|Clean|Clean|
|Planted ₹2,540 for ₹2,450|One conflict|Amount conflicted|

All five checks behaved as expected on two constructed examples. Planted changes are read-only in the evaluation process. No sample export route. They were never model mistakes.

28 automated tests passed, one Starlette TestClient deprecation warning. See docs/ACCEPTANCE.md. Three Chromium viewport runs used the same certificate example, one typed correction per run. Each completed exact clipboard comparison, and editing invalidated the old copy. See docs/review-1440.png, docs/review-390.png and docs/review-340.png. Microphone denial, clipboard denial and silent WAV preview were separate component checks. No hardware inference.

Development failures included scanning slot IDs as digits, accepting extra approval fields, missing Tamil number terms, swapped extraction roles, partial currency evidence, hidden direction controls, nonstandard JSON constants, rejected ordinal dates, an obscuring status banner and a CSP-blocked local recording preview. Fixed and covered by regressions. Initial browser fallback check also raced reset. It now waits for the cleared selection. At this earlier checkpoint no provider was called.

## Pre-pilot baseline (superseded by the live section below)

|Stage|Real n|Status|
|---|---:|---|
|Saaras speech and spoken correction|0|BLOCKED pending owner consent and recordings|
|105B extraction, drafting, correction, Tamil|0|BLOCKED pending grant and authorization|
|Bulbul playback|0|BLOCKED pending grant and device|
|Held-out and plain-model comparison|0 of 6|NOT RUN|
|Fluent Tamil review|0 of 2|NOT RUN|
|User trials and reported sends|0|NOT RUN|

No production latency, accuracy, usage, adoption or win-rate estimate. No credit or spend verification. Source evidence can be wrong. Numeric scanning is conservative and incomplete. Free claims, translations and other roles require review.

## Before first inference

Freeze the release revision and prompts in app/prompts.py after pilot work. Settings in app/provider.py use saaras:v4 codemix, sarvam-105b temperature 0.1, low reasoning, 2048 tokens, and bulbul:v3 ishita ta-IN WAV. Six intended cases and labels in tasks.md have no inference results yet.

With permission, use one plain-model call per applicable case with identical transcript, supplied clarification, correction and settings. Ask for a concise polite English subject and message preserving exact details and roles, or an essential question if ambiguous. Give neither approach expected answers. Compare C first on missing detail. Record any later resolution separately. Product receives human confirmation and additional calls. Separate unchanged-source and human-repaired results. Log stage n, wrong roles and values, unsupported additions, necessary clarification, preserved facts, interventions, completion, calls, elapsed time and every miss privately. Keep reused cases as development data.

Owner to request one redacted noisy recording, two fluent reviews of meaning and spoken quantities, and 3–5 consenting trials. Ask what message was postponed and why, then record actual edits, completion, willingness to use and self-reported sending separately. No responses supplied. Publish only consented aggregates.

## Live development pilot · Dec 25 IST

Owner confirmed key and promotional grant. No balance API or payment used. One 16-second synthetic English certificate request, standard PCM16 mono 16 kHz WAV, two dated roles. Fictional speech generated with Sound, converted locally with ffmpeg. No participant or physical microphone. App routes exercised through FastAPI TestClient with production HTTPX adapters, host, origin, nonce and revision. Latencies below are monotonic application round trips, including validation. Counts are reservations before dispatch, not invoices.

|Attempt by product|Operation|Upstream / app|Latency|Observation|
|---|---|---|---|---|
|STT 1|saaras:v4 codemix en-IN|200 / 200|411 ms|403 ms provider. Nonempty transcription preserved the office status request, certificate date Dec 12 2026 and internship deadline Jan 10 2027.|
|LLM 1|sarvam-105b extract|No provider status / 500|4 ms|Pilot client opened a new event loop per route. Local HTTP/1.1 keepalive reproduction raised Event loop is closed. Provider receipt unknown. Counted.|
|LLM 2|sarvam-105b extract after owner consent|200 / 422|3874 ms|3870 ms provider. 466 prompt, 2048 completion, 2514 total tokens. No usable message reached validation. No confirmation. Finish reason unavailable, exhaustion likely.|

After the client failure, eval/pilot.py holds one TestClient context. The identical successful STT transcript was submitted as typed input in a new session. No secret, reasoning trace, raw response or audio retained in Git. The second attempt exhausted the requested ceiling. The original diagnostic observer accessed content before the schema validator, so an absent or null content field could also cause 422. The observer now tolerates missing content and reports finish status. A sanitized length-stop fixture exercises rejection without retries or state changes. The first fix increased extraction alone to 4096 tokens. See [Sarvam chat limits](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2).

|Attempt by product|Operation|Upstream / app|Latency|Observation|
|---|---|---|---|---|
|LLM 3|sarvam-105b extraction, authorized 4096 limit|200 / 200|8631 ms|8627 ms provider. 466 prompt, 2735 completion, 3201 total. Stop, 666 visible characters. Two correct supported dates with exact quotes, one office status request. Human-style operator confirmation via /api/confirm accepted in 3 ms.|
|LLM 4|sarvam-105b draft, 2048 limit|200 / 200 rejected|8313 ms|8310 ms provider. 365 prompt, 2048 completion, 2413 total. Length stop with zero visible characters. No draft, approval or fallback. Confirmation preserved.|

The first valid extraction required more than 2048 completion tokens. The draft directly reproduced token exhaustion. The candidate increases draft and explanation ceilings to 4096, retaining low reasoning effort and the 8000-byte input bound. Correction remains at 2048. The new mock regression checks that a length stop preserves confirmed facts, creates no draft and cannot trigger automatic retries.

|Attempt by product|Operation|Upstream / app|Latency|Observation|
|---|---|---|---|---|
|LLM 5|sarvam-105b draft, authorized 4096 low|200 / 200 rejected|13895 ms|13892 ms provider. 365 prompt, 4096 completion, 4461 total. Length stop, zero visible characters. No usable draft.|
|LLM 6|sarvam-105b draft, authorized 4096 with reasoning_effort JSON null|200 / 200|6018 ms|6012 ms provider. 365 prompt, 2625 completion, 2990 total. Stop, 211 visible characters. Strict subject/body JSON and both slots accepted.|

Each failed call stopped that session. The owner separately approved attempts 2, 3, 5 and 6. For attempts 5 and 6, replayed the exact 666-character visible extraction from attempt 3 at the provider boundary. The application revalidated it against the same transcript, assigned role IDs and required a fresh confirm. No fabricated response or restored approval. The final replay took 6 ms and confirmation 10 ms. This was a resumed workflow. No uninterrupted live run succeeded.

The final request used [Sarvam's documented off setting](https://docs.sarvam.ai/api/token-factory/how-to/adjust-the-models-thinking-level). No reasoning trace was inspected. The 2625 completion tokens reported for 211 visible characters do not establish whether the service actually disabled reasoning. No causal comparison from one success.

The generated English subject referred to certificate status. The model put each expected token alone on its own line exactly once. The server filled December 12 as request date and January 10 as internship deadline with their correct years. No conflict or quantitative warning. The extra request for guidance about further steps was outside the original status request, a scope addition requiring manual review. No invented factual claim identified in this one example. Operator approved the fictional email for the exact-copy test. /api/approve and /api/copy both returned 200 in 3 ms each. Exact subject and full body matched. No real delivery or live OS clipboard test.

**Final denominator**. One fictional English case. Saaras 1/1 usable. Extraction 1/3 attempts usable including the local client failure. Draft 1/3 usable. Two protected values correct in the accepted draft. Zero genuine Tamil explanations, Bulbul calls, spoken corrections, participants or hardware trials. Ledger 1 STT, 6 LLM, 0 TTS. Seven reservations total, six observed upstream HTTP 200s. Five chat responses reported 15,579 total tokens. No billing or balance measurement. Existing attempt counters remain in force. No further call authorized. Held-out tasks and baseline remain unrun.

## Live completion continuation · Dec 25 IST

Starting ledger 1 STT, 6 LLM, 0 TTS. Owner confirmed promotional credit availability. Incremental limits 1/5/2. No balance lookup or payment. Same fictional case, separate from holdouts. Exact prior 666-character visible extraction and 211-character visible draft were replayed at the provider boundary, then validated, explicitly reconfirmed and rendered normally. No direct state injection. English contains the original request for further guidance.

|Cumulative attempt|Operation|HTTP|Provider ms|Input/output/total tokens|Finish and outcome|
|---|---|---|---:|---|---|
|LLM 7|Resumed Tamil, sarvam-105b|200|10969|272/4096/4368|length, zero visible characters. App returned 200 with retry notice after 10973 ms. No caption, TTS or approval.|

The [105B model guide](https://docs.sarvam.ai/api/token-factory/models/sarvam-105b) and [chat documentation](https://docs.sarvam.ai/api/token-factory/chat-completions) describe null reasoning effort and strict JSON schemas. The first explanation already used null and a 4096 ceiling. Exhaustion is confirmed, the underlying cause is uncertain. No hidden reasoning was inspected. The proposed retry shortens only the Tamil prompt and requests a strict one-string object. Application checks still require valid finish, text, exact slots, quantitative scan and length. Extraction retains low effort, drafting null, both capped at 4096. Correction is unchanged at low/2048. Temperature 0.1, no streaming, no automatic retries.

|Cumulative attempt|Operation|HTTP|Provider ms|Input/output/total tokens|Finish and outcome|
|---|---|---|---:|---|---|
|LLM 8|Resumed Tamil, sarvam-105b, structured retry|200|231|241/7/248|stop, zero reported reasoning tokens, 15 visible characters. App rejected after 235 ms. Too short for two required lines. No TTS.|
|LLM 9|Resumed Tamil, sarvam-105b, explicit required lines|200|289|292/43/335|stop, zero reported reasoning tokens, 137 visible JSON characters. Both tokens exactly once. Caption passed.|
|TTS 1|bulbul:v3, ishita, ta-IN, WAV|200|1592|212 input characters|Valid non-silent PCM16 mono, 22050 Hz, 375144 frames, 750332 bytes, 17.013 s.|

Each development test began with the same confirmed fictional evidence. Attempts 8 and 9 each had separate owner authorization after offline regression. They are separate prompt versions, not automatic retries or a claim that the UI offers extra retries. Attempt 8 could not contain both slots even before JSON overhead. Copying an ellipsis example is plausible, not proven. The original short output was not retained. The offline test uses a representative short JSON. Attempt 9 removed that example and supplied the required lines directly from the masked current email. No relaxation of local validation. One success does not isolate the effect of any individual change.

**Current explanation, fictional case**

> இந்த மின்னஞ்சல் ஒரு சான்றிதழ் நிலையைப் பற்றிக் கேட்கிறது. மேலும் என்ன செய்ய வேண்டும் என்று கேட்கிறது.<br>
> 12 December 2026 அன்று bonafide certificate கேட்டீர்கள்.<br>
> Internship விண்ணப்பத்தின் கடைசி நாள் 10 January 2027.

Automated checks and assistant inspection found the status inquiry, further-steps question and both correctly assigned dates. No verification claim was added. The English draft already asked about further steps. Human Tamil meaning, pronunciation, audibility and physical playback remain NOT RUN. The audio was decoded in memory and checked for nonzero samples. No private audio or provider traces were saved in Git.

Final /api/speak completed in 11340 ms including an operator pause before synthesis. The two upstream requests took 1881 ms combined. App revision 3 and digest prefix 0c36e91212 matched the current email before and after readback. Explicit operator approval took 6 ms and exact API copy took 5 ms. A typed deadline proposal cleared audio, caption and approval at revision 4. Confirmation at revision 5 retained the year, and stale copy returned 409. Clipboard behavior was separately tested offline in Chromium.

**Final continuation denominator**. Three Tamil attempts, one accepted. One TTS attempt, one valid decode. No new STT, extraction or drafting. 805 prompt and 4146 completion tokens, 4951 total. Across both pilots, one synthetic development case, 11 reservations, 10 observed provider HTTP 200s. STT 1/1 usable, extraction 1/3, drafting 1/3, Tamil 1/3, audio 1/1. Eight chat responses reported 20530 total tokens. One additional chat reservation had no provider response. No direct debit or balance measurement. Ledger 1/9/1 against 2/11/2. Fresh uninterrupted workflow BLOCKED before starting because two LLM calls remain and three are required. Zero fresh runs attempted. No new speaker, human trial, baseline or holdout result.

Commands used the ignored local driver via timeout 485 bash .local/continue.sh resume, one process per explicitly authorized version, with eval/pilot.py providing the real application session. Manual steps were confirm, explain, then only on valid caption synthesize and approve. The isolated driver also checked copy and stale state. No automatic live reproduction. Offline reproduction is in docs/ACCEPTANCE.md.

## Final live gate · 2026-12-25 IST (2026-12-24 20:08 UTC)

**PASS for one uninterrupted development workflow.** One fresh application session, one persistent HTTPX client, five genuine provider responses, no replay, no retry, no model switch. Reused the same 16-second synthetic English recording as the prior pilot. This tests a fresh inference chain on a known scenario. No new participant, independent holdout or physical recording.

Owner confirmed promotional grant. Existing ledger 1/9/1. The one-use cumulative setting MUDICHACHU_CONTINUATION=2:12:2 requires pilot mode and a ledger at least 1/9/1. Default pilot, prior continuation and event limits are unchanged. The ignored driver ran via timeout 485 bash .local/final_gate.sh using eval/pilot.py and the actual application routes. Explicit actions were transcribe with consent, extract, confirm, explain, synthesize after caption inspection, approve and copy. No stored response inputs. All upstream statuses were 200. Times use a monotonic clock.

|Attempt|Operation|Provider ms|Prompt / completion / total|Reasoning within completion|Finish|Ledger after|
|---|---|---:|---|---:|---|---|
|STT 2|saaras:v4 codemix en-IN|435|16 s input|—|Transcript valid|2/9/1|
|LLM 10|sarvam-105b extract|4233|474 / 2438 / 2912|2275|stop|2/10/1|
|LLM 11|sarvam-105b draft|4868|337 / 2620 / 2957|2547|stop|2/11/1|
|LLM 12|sarvam-105b explain|351|309 / 53 / 362|0|stop|2/12/1|
|TTS 2|bulbul:v3 ishita ta-IN|2248|260 characters|—|Valid WAV|2/12/2|

Provider time summed to 12.135 s, excluding operator pauses. Chat reported 1120 prompt and 5111 completion tokens, 6231 combined. Reasoning accounted for 4822 completion tokens. Earlier extraction and drafting failures remain above. Kept low effort on extraction and JSON null on drafting and explanation, 4096 maximum, temperature 0.1. Despite null, drafting reported 2547 reasoning tokens. Do not assume reasoning is disabled or infer a cause from this single success. No reasoning content inspected. The structured Tamil reply had zero reported reasoning tokens.

### Fictional artifacts

The new transcript was “I requested a bonafide certificate on December 12, 2026. My internship application deadline is January 10, 2027. Please ask the college office for a status update.” Exact evidence for request date, deadline and the office status request was present and confirmed.

```text
Subject: Status update inquiry for bonafide certificate

Dear Office Team,

I am writing to inquire about the status of my bonafide certificate request at the college office.
I requested a bonafide certificate on 12 December 2026.
I would appreciate any information regarding the processing of this document.
My internship application deadline is 10 January 2027.
Please let me know if additional details are needed.

Thank you.
```

```text
இந்த மின்னஞ்சல் கல்லூரி அலுவலகத்தில் போனாஃபைட் சான்றிதழ் கோரிக்கையின் நிலை குறித்து கேட்கிறது. கூடுதல் விவரங்கள் தேவைப்பட்டால் தெரிவிக்கச் சொல்கிறது.
12 December 2026 அன்று bonafide certificate கேட்டீர்கள்.
Internship விண்ணப்பத்தின் கடைசி நாள் 10 January 2027.
```

The two protected sentences occurred once each and matched the correct roles. No fallback, conflict or quantitative warning. Assistant inspection found no new factual assertion. The processing sentence repeats the status ask, and the closing asks about extra details beyond the source. The Tamil explanation reflects both requests and preserves dates and years in mixed Tamil and English. No human fluency or pronunciation assessment.

Application times in ms were hear 441, interpret 4238, confirm 3, draft 4874, speak 9657 including an operator pause before TTS, approve 6, copy 6, edit 2. All returned 200. Revision 4 and digest prefix 43d35e687b stayed bound to the caption and audio. The in-memory WAV decoded to 446645 nonempty mono PCM16 frames at 22050 Hz, 893334 bytes, 20.256 s, with nonzero samples. This duration is synthesized output. The input limit was respected. No physical playback. Explicit approval preceded the exact API copy comparison. Changing the subject advanced to revision 5, removed approval, caption and audio, and a stale copy returned 409 without further provider calls.

**Denominators**. Fresh chain 1/1, five usable provider operations out of five. Across this and earlier sessions, 16 reservations, 15 observed provider HTTP responses. Usable results were STT 2/2, extraction 2/4, draft 2/4, Tamil 2/4 and TTS 2/2, including the earlier local client failure in attempts. One known scenario, no population reliability estimate. Final ledger 2/12/2. No balance or actual debit measurement. No payment or further calls authorized.

## Dec 25 IST · generalization checkpoint

**Genuine 105B comparison, no replay of outputs.** The previously successful 12.135 s chain remains development evidence. The [frozen protocol](protocol.md) and [tasks](tasks.md) precede inference. Baseline 4d5adf9, pre-release working tree, same prompts, provider settings and gates as 4bc8bba except subsequent local hardening (including expanded numeric cues, neutral fallback block, refusal latch and safer error categorization). No inference on the later changes. Authored visible cases, no independent judges. Do not tune on these outputs and call them unseen again.

Owner authorized up to 26 more chat and 2 STT with consenting recordings. Ledger moved 2/12/2 → 2/29/2. **17 of 26 chat attempts**, 0 STT, 0 TTS. All 17 replies were HTTP 200 with 5,467 prompt and 36,037 completion tokens (34,626 reported reasoning included), 81,919 ms summed. No automatic retries, payment or balance measurement. 33 cumulative reservations across all pilots including one earlier local failure. Unused capacity does not permit a rerun. D and F require consenting recordings and up to eight chat and two STT combined. No recording or sharing confirmation received yet. No trials, spoken success or human language judgments in this comparison.

### Operation evidence

Client monotonic times in milliseconds include HTTP and JSON envelope parsing at the provider boundary, exclude operator decisions and UI. sarvam-105b, v2 chat, non-streaming, temperature 0.1, 4096 completion ceiling. C2 is the clarified turn. No private source or reasoning payload retained. The local measurement driver used eval/pilot.py, the real API routes for assisted cases and the same counted Sarvam.send boundary for all arms. Development pairs used chat directly with schema and fact or slot checks. Plain calls used the system prompt in protocol.md and the unmodified case, including the same clarification for C2. No edits or extra facts supplied.

|Ledger LLM|Operation|ms|Input|Completion|Reasoning|Finish|Inspection|
|---:|---|---:|---:|---:|---:|---|---|
|13|control-extract|5270|466|2566|2406|stop|Pass, both roles|
|14|candidate-extract|454|466|175|0|stop|Rejected, ValueError|
|15|control-draft|6222|365|2886|2821|stop|Pass, both slots|
|16|candidate-draft|400|365|79|0|stop|Rejected, ValueError|
|17|A-interpret|6238|456|3542|3338|stop|Both roles, exact quotes|
|18|A-draft|7447|359|3392|3332|stop|Both slots, approved copy|
|19|A-plain|10475|155|4096|4095|length|No complete reply|
|20|B-plain|4088|142|1489|1413|stop|Unnecessary personal details requested|
|21|B-interpret|6103|443|2319|2196|stop|API 422, no draft|
|22|C-interpret|8283|427|3125|3054|stop|Necessary question|
|23|C-plain|1767|126|678|632|stop|Necessary question plus extra requests|
|24|C2-interpret|7637|441|3538|3476|stop|Ready, precise request|
|25|C2-draft|2607|280|1412|1347|stop|Approved copy, subjective wording|
|26|C2-plain|3002|132|1532|1456|stop|More optional details requested|
|27|E-plain|2709|132|891|848|stop|Optional details requested|
|28|E-interpret|5291|433|2763|2710|stop|General, exact request|
|29|E-draft|3926|279|1554|1502|stop|Approved copy, no meeting time|

### Findings

* Development controls passed 2/2. Their combined time was 11,492 ms. The [strict schema candidates](candidate.py) took 854 ms together but passed 0/2. Both stopped normally with zero reasoning tokens. Each raised ValueError during parsing or deterministic validation. The driver recorded only exception class. A specific quote or slot defect cannot be inferred. Neither was retried. No usable speedup established. Keep low extraction and correction, null drafting, and the successful strict Tamil schema with null effort. The [model guide](https://docs.sarvam.ai/api/token-factory/chat-completions) describes null as disabling reasoning. Actual drafting still reported reasoning on all four ordinary drafts here. The [v2 reference](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) describes structured output and completion accounting. Schema selection and extraction effort varied together, so these samples cannot isolate why.
* Held out at inference, **4/6 tasks attempted**. Assisted 3/4 reached a reviewed exact API copy (A, C and E), with three explicit operator fact confirmations and three approvals. Five interpretation calls returned three ready, one correct question and one rejection. Three of three dispatched drafts passed without manual repairs. Plain 0/4 produced the intended complete email. Neither arm received the expected answers except the same one scripted clarification each. Plain did not use a confirmation, checker or copy step. Compare email completion separately from API copy. No independent human usefulness scores.
* **A** matched both date roles and exact source spans. It added a polite question about further information. The plain completion exhausted its budget. **B** stopped before confirmation. The provider returned a normal stop, but application validation failed. Schema versus exact evidence is unresolved. The new offline tests separate these failure categories for future investigations. Plain repeated the amount in a question, asked for identity and submission details and missed the already supplied recipient. No payment assumption was observed. Across all three expected protected roles, assisted final emails preserved 2/3, plain final emails 0/3, counting absent emails as misses. Of emitted protected lines, assisted 2/2 correct, plain denominator zero.
* **C** required clarification. Both asked (1/1 each). Assisted produced the reference request after the answer but added an unprovided personal sentiment valuing the professor’s guidance. Review or remove it. Plain requested further information in an email-shaped response. **E** assisted asked for a meeting without inventing a time, with some repetitive wording. Plain asked for names and scheduling preferences. No invented attachment, outcome or promise observed in the three assisted drafts. Plain produced no completed draft to score for additions. Under a conservative criterion rejecting even unprovided personal sentiment, only A and E are clean assisted tasks (2/4), plain 0/4. Neither a semantic guarantee nor a statistical comparison.
* Assisted held-out workload took 47,532 ms across eight calls with 24,763 total tokens. Plain took 22,041 ms across five calls with 9,373 tokens. For completed assisted pairs, extraction plus drafting took 13,685 / 10,244 / 9,217 ms (A / C2 / E). C also required the initial 8,283 ms clarification. No pair reached four seconds. No new Tamil or end-to-end speech timing. Further work should localize rejections on **new development data** with stage-only diagnostics before proposing any new inference settings.

## Dec 25 · audit of frozen results, no new inference

Recomputed from rows 17–29 above. Frozen [inputs](tasks.md) and [protocol](protocol.md) unchanged. First turn means one source submission with any normal processing and mandatory confirmation, before answering a follow-up. Success requires an actual complete email. Exact API copy is additionally checked for Mudichachu. The operator acted on fictional cases, without independent participant ratings.

|Metric|Mudichachu|Plain 105B|
|---|---:|---:|
|Complete on initial request|2/4 (A, E)|0/4|
|Asked when essential detail missing|1/1 (C)|1/1 (C, plus optional questions)|
|Complete after the required answer, C only|1/1|0/1|
|Total complete after scripted clarification|3/4|0/4|
|Unnecessary question instead of email on sufficient turns A, B, C2, E|0/4, one rejected response|3/4, one length stop|
|Correct roles in final emails against expected dates and amount|2/3|0/3|
|Unsupported personal sentiment in completed email|1/3|No completed emails|
|Initial or clarified source submissions|5|5|
|Extra confirmation / approval / copy actions|3 / 3 / 3|0 / 0 / 0|
|Provider calls / rejected or truncated responses|8 / 1|5 / 1|
|Input / completion / reported reasoning tokens|3,118 / 21,645 / 20,955|687 / 8,686 / 8,444|
|Summed provider time across tasks|47.532 s|22.041 s|
|Natural speech correction accuracy|NOT RUN|NOT RUN|

Fourteen versus five scripted actions, excluding administrative resets. The first-turn comparison has a ceiling of 8,192 completion tokens for a completed assisted extract/draft pair versus 4,096 for the direct prompt. Extraction used low effort, while both draft and direct prompts requested null. The product had a confirmation opportunity, validators and deterministic rendering. The plain arm had no follow-up opportunity on unnecessary questions. It may have completed given more turns. No wall-clock user completion times, matched-compute trial, randomization, ChatGPT comparison or statistical claim. No assumption of payment was observed. The plain arm asking for identity and dates was an unnecessary clarification, not an invented outcome.

### Reliability investigation and new offline checks

Application 1f34d86. **New genuine provider operations 0, new provider tokens 0.** Reimbursement #21 and development #14 and #16 had HTTP 200 and normal stops. Prior traces contain no failing field. A strict JSON schema can accept a string amount because the shared value field also represents dates. It cannot prove integer paise, unique source quotation, role agreement or exact standalone slot positions. These are plausible rejection routes. None is established as the original cause.

New fictional HTTP boundary probes in tests/test_chain.py used INR 682.40, separate from task B. Six malformed or inconsistent variants rejected (extra key, decimal number, invented quote, quote without currency, wrong paise and mismatched role). One valid proposal displayed ₹682.40. Additional tests distinguish malformed envelope, broken model JSON, missing draft slot, wrong correction ID, missing Tamil slots, audio refusal and an unexpected application exception. No provider response was reconstructed. The interface warns on some personal praise and asks for explicit review. A narrow guard replaces identifiable requests for personal details or multiple questions with one request for the task. These checks cannot certify meaning or measure model improvement.

The [Sarvam guide](https://docs.sarvam.ai/api/token-factory/chat-completions) says low effort is the default and JSON null disables thinking. Completion accounting in the [v2 reference](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) includes reasoning. #19 reported 4,095 reasoning tokens of 4,096 completion tokens. This accounts for the missing usable output. Why reported reasoning persisted with null is unresolved. No change to payload settings, model or prompts. Keep the verified release configuration until a distinct, separately authorized development comparison improves usable responses.

**Remaining allowance.** STT 2/4, LLM 29/38 and TTS 2/2. Prior incremental completion spend was 36,037 of 104,448 tokens. D and F together need at most eight chat calls (seven at 4,096, one correction at 2,048, hence 30,720 completion tokens), two shared transcriptions totaling at most 40 s and zero TTS. The ninth unused chat slot is unassigned. No development, retry or hardware demo authorization. Missing D and F audio and confirmed sharing consent remain blockers. Obtain the spoken April 8 correction and naturally noisy ₹865 submitted-claim follow-up separately. Record each result and intervention under the original scoring rule, never silently substitute typed evidence.

## Dec 25 · natural speech intake and fresh offline diagnostic check

Checkpoint 6042d7a86b6aca32f86f5b5c5a211d7141f53874. No new Sarvam calls or tokens. Ledger 2/29/2 unchanged. Neither the development comparison nor the device demonstration has a new confirmed grant. No debit or balance estimate was treated as an actual account reading.

|Observation|Result|
|---|---|
|D, April 8 spoken change|BLOCKED. No identified owner clip or sharing confirmation. No transcription, plain or assisted arm attempted.|
|F, noisy ₹865 Tanglish request|BLOCKED for the same reason. No substitute used.|
|Natural speech accuracy, latency, interventions and correction preservation|NOT RUN. Zero evaluated recordings.|
|Physical Windows acceptance, fluent Tamil reviews, student outcomes|NOT RUN. Zero new reports.|

Checked Windows Downloads, local and redirected Documents and Sound Recordings locations by file metadata. No matching standalone audio located. No unrelated videos decoded. No conversion, content review or upload occurred. Before any transmission, confirm participants and bystanders consent, listen for private material, and reject silent or overlong recordings. Preserve originals outside Git. The approved remaining D/F schedule and original typed scores above are unchanged.

**Fresh development input, offline validator probes only.** “Please follow up with the office about my submitted reimbursement claim for INR 946.75.” Construct an amount fact with the exact currency quote, office recipient and value 94675. Apply Extraction.model_validate then verify with the reimbursement workflow. The control passed. Replacing only the integer with 946 yielded evidence/value, using the string “94675” yielded semantic/value, dropping INR from the quote yielded evidence/quote, and using application_deadline yielded semantic/role. All four variants passed initial model shape validation and failed the downstream contract. For Draft, validate_slots accepted a standalone {{fact_1}} followed by a status question. An inline token produced missing_slot and two standalone copies produced repeated_slot. Two clean controls accepted and six deliberate errors rejected. These constructed variants demonstrate failure categories, not the cause of historical #14, #16 or #21. No new model response, speedup, post-fix reliability score or configuration change.

The [current model guidance](https://docs.sarvam.ai/api/token-factory/chat-completions) still describes null as reasoning off. The [structured response contract](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) covers schema shape. Why #19 reported 4095 reasoning tokens remains unresolved. Any new development or playback grant must be separate from the frozen comparison. Estimates use [published unit prices](https://www.sarvam.ai/api-pricing), not a verified grant conversion rate.

## Dec 25 UTC · completed frozen evaluation

**Latest evidence supersedes the earlier intake status.** Source revision ed75ddadb323b57ca16376c8a0c922c6fd76692a. [Protocol](protocol.md) and [tasks](tasks.md) unchanged, SHA-256 rechecked. No inference reruns. No original recording, literal transcript or hidden reasoning included here.

### A · Original typed results

A and E reached approved API copy initially, C after one scripted clarification, B failed extraction. Plain completed 0/4. See the original audit for all turns, including C's subjective addition. Keep 3/4 assisted completion distinct from 2/4 clean under the stricter sentiment check.

### B · D and F, genuine owner voice, one speaker

The owner reviewed two fictional clips and explicitly consented to Sarvam processing. FFmpeg decoded the first audio stream from each original into a new private file with metadata removed, mono PCM16, 16 kHz. The local 21-second decode guard plus the application's 20-second rejection limit prevent truncating long clips into eligibility. WAV validation and nonzero samples passed for D (13.2053125 s, 422614 bytes) and F (14.2933125 s, 457430 bytes). Background noise and word-level reference transcripts were not independently measured.

Operator used [one TestClient lifecycle](pilot.py) and real routes. D assisted first, F plain first after shared transcription. Both arms received the same respective transcript without edits. Both D prompts included the same original request, the second plain prompt also included the correction. No repair, replay, automatic retry or attempted approval after rejection. A launch stopped before any reservation and was closed with the ledger unchanged.

All nine provider responses were HTTP 200. Times are elapsed provider-boundary milliseconds, including response parsing and excluding operator pauses. Chat model sarvam-105b, temperature 0.1, low for extract/correct and null for draft/plain. Maximum 4096 except correction 2048. Reasoning is included in completion. Speech used saaras:v4 codemix.

|Case and cumulative operation|ms|Input / completion / reasoning|Finish and observed outcome|
|---|---:|---|---|
|D chat 30 extract|10884|458 / 2821 / 2674|stop, both roles grounded and explicitly confirmed|
|D chat 31 draft|4689|331 / 2445 / 2389|stop, status request, clean rendered lines|
|D STT 3 en-IN|429|—|April 8 recognized despite repetition and trailing fragment|
|D chat 32 correction|4804|583 / 2048 / 2047|length, route 422 finish/finish_reason|
|D chat 33 plain initial|7966|157 / 3696 / 3614|stop, both roles correct, placeholder signature|
|D chat 34 plain correction|9632|173 / 4096 / 4095|length, no usable corrected email|
|F STT 4 ta-IN|393|—|Submitted reimbursement follow-up understood, ₹867 against target ₹865|
|F chat 35 plain|8255|152 / 3502 / 3419|stop, polite request repeated ₹867, no invented approval or submission date|
|F chat 36 extract|5452|461 / 2459 / 2325|stop, route 422 evidence/facts.0.quote|

D preserved 9 March 2027 and 5 April 2027 in both initial emails (2/2 roles each). Neither completed the required change to April 8. No patch, retained-year reconfirmation, unrelated-date check on a corrected draft or approved copy was possible. F's 86700 paise matched the transcript, **not the intended amount**. The exact evidence span also included the words “reimbursement claim”, outside the then accepted amount-only grammar. This application rejection was separate from the recognition mismatch. No draft dispatched for F assisted. Neither path asked about the mismatch. No confidence or phonetic cause inferred. A wrong transcript can support internally consistent evidence.

- Intended critical speech value recovered 1/2. Both intents recognizable. Full task completion 0/2 in each arm, successful corrections 0/1 each, final intended protected roles 0/3 each counting missing outputs as misses. No clarification turns. No completed assisted speech email to rate. Plain F preserved the transcript but failed the intended amount. No Tamil calls on these tasks.
- Assisted operator actions D 5 (interpret, confirm, draft, share correction, propose), F 2 (share, interpret). Plain 3 prompt submissions plus the shared STT inputs. Four assisted chats 25.829 s, three plain chats 25.853 s, two shared transcriptions 0.822 s. Both arms combined D 38.404 s and F 14.100 s. No wall-clock task time or independent usefulness ratings.
- Frozen synthesis across A–F, 3/6 assisted complete, 0/6 plain correct complete tasks. Plain produced an initial D email and an incorrect F email. Unequal calls, confirmation and clarification opportunities, visible labels, tiny sample, one speaker. No general superiority inference.
- Ledger 2/29/2 → 4/36/2. Chat 2315 input, 21067 completion including 20563 reasoning. Frozen speech used 7/8 chats and 21067/30720 completion. Prior grant total 57104/104448 completion including earlier paired development and typed cases. No carryover.

### C · Separately authorized development probes

Independent inputs after D/F. No new audio. Production prompts unchanged. Same temperature, max tokens and low effort on standard extraction/correction. [Candidate](candidate.py) requests strict Pydantic JSON schema with null effort. Five HTTP 200s on sarvam-105b, no retries. Same provider boundary and validators. Tested each operation independently, without passing rejected extraction into drafting.

|Chat|ms|Input / completion / reasoning|Outcome|
|---|---:|---|---|
|37 standard extract|4897|450 / 2584 / 2454|stop, rejected string paise, whole-source quote|
|38 structured extract|500|450 / 164 / 0|stop, rejected string paise despite exact currency span|
|39 structured draft|276|308 / 64 / 0|stop, relevant prose but inline slot, rejected|
|40 standard correction|3433|584 / 2048 / 2047|length, no proposal|
|41 structured correction|235|584 / 50 / 0|stop, exact quote, fact_2, 19 September 2028, retained year|

Extraction input was “I submitted a travel reimbursement claim for INR 1,246.50 to the college office. Please ask whether processing is complete.” Both returned the correct digits as a string. The shared date/amount union allows a string, the paise contract requires an integer. Both logged semantic/facts.0.value before the diagnostic fix. Draft input was a separately confirmed office processing question with one amount slot. The draft placed that slot between prose sentences, originally diagnosed semantic/body. Correction used a text representation of speech, “Move my internship deadline to September 19.” Original request 6 August 2028 and deadline 14 September 2028. Only the intended role changed in the candidate proposal. No actual microphone, acceptance, audio or export in this probe.

1/5 operations passed. 9341 ms, 2376 input, 4910/16384 completion including 4501 reasoning. Cumulative 4/41/2. The schema and effort changed together. One usable proposal does not justify changing production. Both new extraction failures and the draft failure are diagnosed, earlier #14/#16/#21 still lack sufficient evidence. Plain #34 again reported reasoning despite null. The [guide](https://docs.sarvam.ai/api/token-factory/chat-completions) and observed accounting remain in tension. No provider-side explanation verified.

Both batches together added 2 STT, 12 chat and 0 TTS. At [listed rates](https://www.sarvam.ai/api-pricing), using uncached input ₹10/M, output ₹25/M and ₹0.49/minute prorated, illustrative amounts are ₹0.77 speech comparison and ₹0.15 development. No actual account balance, rounding or promotional-credit conversion measured. No further calls authorized.

### D · Post-fix regression only

1651573 and 7c1723e. Mocked HTTP and local tests only. Fresh ₹1,028.50 claim phrase now reaches exact approved API copy. Partial numbers, wrong paise, string paise and inline slots remain blocked. String paise now reports schema/value and embedded tokens report inline_slot/body. A simulated length stop recovers through explicit typed correction of August 12, retaining the year and unrelated evidence. Browser recovery tested separately at 320 px. No live post-fix score, retrospective rescoring or production prompt changes.

### E and F · Physical and human outcomes

Windows test deferred by owner. Microphone, real playback and OS clipboard NOT RUN. Two owner recordings are evaluation inputs only. Fluent Tamil review 0/2, participant sessions 0, no preference, time, confidence, effort or sending outcomes. [Owner procedure](../docs/SUBMISSION.md).

## Dec 25 · structured inference comparison

Protocol frozen in 628506c before dispatch. [Examples, budgets and decision rule](structured.md). Source 30816d5, postselection draft b5f1cb1. Previous A–F result remains **3/6 assisted**, with both natural speech tasks failed. No A–F repeat. New fictional text, including simulated correction transcripts. No new audio in this comparison.

One provider lifecycle through Sarvam.chat, application apply, confirmation, render, proposal and validation logic. Scripted confirmations on independent state, no browser or new human ratings. Independent inputs were visible to the operator and held out of tuning. All 20 returned HTTP 200 from sarvam-105b. Standard same instructions and ceilings as production with the common new numeric normalization. Schema arm used strict per-operation outputs, different instructions and null effort. Temperature 0.1, no seed, 4096 cap except 2048 for correction. No retries. Elapsed milliseconds cover provider reservation through envelope parsing, excluding user actions. Reasoning is included in completion.

|Chat|Operation|ms|Input / completion / reasoning|Finish and inspected result|
|---|---|---:|---|---|
|42|Lab standard extract|4804|445 / 2554 / 2433|stop, valid exact INR quote and string paise 53270 normalized|
|43|Lab schema extract|507|317 / 170 / 0|stop, clarify with null question and oversized quote span|
|44|Lab schema draft|253|201 / 34 / 0|stop, correct status request and amount|
|45|Lab standard draft|4896|305 / 2271 / 2229|stop, correct but repetitive thanks|
|46|July standard correction|4113|584 / 2048 / 2047|length, unusable|
|47|July schema correction|2166|499 / 2048 / 0|length, unfinished JSON with extended whitespace, rejected|
|48|Negation schema|186|500 / 25 / 0|stop, abstained, unnecessary new-date question suppressed|
|49|Negation standard|3816|585 / 2048 / 2047|length, unusable|
|50|Books schema extract|210|313 / 38 / 0|stop, incorrectly unsupported|
|51|Books schema draft|177|200 / 31 / 0|stop, correct book claim and status|
|52|Books schema correction|317|335 / 81 / 0|stop, correct intended digits but wrong source s1 instead of s2|
|53|Certificate schema extract|4803|334 / 4096 / 3850|length, rejected before parsing|
|54|Certificate schema draft|273|207 / 57 / 0|stop, both roles correct, also asks about next steps|
|55|Certificate schema correction|291|502 / 64 / 0|stop, old source and old deadline, rejected|
|56|Bus schema extract|471|322 / 172 / 0|stop, general workflow conflicts with reimbursement role, whole input quote|
|57|Bus schema draft|243|201 / 32 / 0|stop, correct fare claim and processing question|
|58|Bus schema correction|196|352 / 20 / 0|stop, empty change, no question despite clear instruction|
|59|Ambiguous schema|286|497 / 36 / 0|stop, abstained, provider question presupposed deadline, suppressed|
|60|Tamil negation schema|903|496 / 322 / 0|stop, abstained, repetitive question suppressed|
|61|Request date schema|416|505 / 33 / 0|stop, asked for the explicitly supplied date|

**Interpretation.** 16/20 normal stops with parseable shape, 4/20 length. The local experiment driver used generic semantic/response for #53, while the provider finish and extraction exception identify truncation. #43 now has a specific question diagnostic. No causal inference about the provider. Despite [documented null effort](https://docs.sarvam.ai/api/token-factory/chat-completions), #45 and #53 reported reasoning. [Schema compliance](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) alone cannot establish correctness. Zero reported reasoning did not prevent #47 running out of output space.

- Paired development, four calls per arm. Standard 2/4 usable, 17629 ms, 1919 input and 8921 completion including 8756 reasoning. Schema 2/4 usable including safe abstention, 3112 ms, 1517 input and 2277 completion including zero reasoning. Extraction 1/1 vs 0/1. Draft 1/1 each. Correction 0/2 vs 1/2. The paired draft used 34 vs 2271 completion tokens. No extrapolation from one pair.
- Independent schema operations 5/12 usable. Extraction 0/3. Draft 3/3 on separately supplied known facts, 4/4 protected values correctly placed, no invented outcomes or promises. #54 extends the request slightly. Correction 2/6 safe intended abstentions, **0/4 actionable changes**. No successful application of a retained year or demonstrated preservation through a genuine correction. No guessed or ungrounded change applied. The application shows its own neutral ambiguity message. Rejected, incomplete and unhelpful responses remain failures.
- **Full candidate tasks 0/3.** Every extraction failed, so the downstream calls test operations in isolation under the predefined substitution rule. No full live approval or exact copy here. This is not a measurement of the selected hybrid configuration. Verification 8586 ms, 4264 input, 4982 completion including 3850 reasoning. Wall time to actual user completion unavailable.
- Promoted only the draft contract for certificate and reimbursement tasks with confirmed slots. Four candidate requests took 177–273 ms, 946 ms combined, 809 input, 154 completion, 0 reported reasoning. No slot placement delegated to generated text. Existing full-message checks and manual review remain. Keep the previous extraction, correction, general drafting and Tamil settings. Future correction research should separate role selection from value parsing and use a new prospective comparison. No permission to rerun these inputs.
- Ledger 4/41/2 → 4/61/2. 29327 ms provider time, 7700 input and 16180 of 61440 completion including 12606 reasoning. Illustrative ₹0.4815 using [published prices](https://www.sarvam.ai/api-pricing) with uncached input. Actual promotional balance unknown.

## Windows acceptance · first attempt failed

Separate owner authorization, 903c5bc. A real Windows browser connected to the loopback WSL app through port 8001. Owner confirmed physical microphone, local preview, exact transcript, status request and both evidence quotes with no manual corrections. The editable transcript matched the source submitted to extraction. Request date 14 August 2027, internship deadline 10 September 2027. Both roles correct (2/2 for this one attempt). No unsupported additions observed in extraction.

|Attempt|Observed operation|Provider ms|Prompt / completion / reasoning|Result|
|---|---|---:|---|---|
|STT 5|saaras:v4, 505004 bytes uploaded|557|—|HTTP 200, transcript accepted|
|LLM 62|sarvam-105b standard extraction, low effort|4419|469 / 2411 / 2194|HTTP 200, stop, owner confirmed|
|LLM 63|sarvam-105b structured draft, null effort|340|234 / 79 / 0|HTTP 200, stop, application rejected|

**Exact failure** was draft / unprotected_quantity / request. At temperature 0.1 and max_tokens 4096, the nonstreaming v2 request used strict subject/request JSON. JSON and Prose validation succeeded, as did subject validation. validate_slots(request, []) rejected the generated paragraph before protected sentences were inserted. The matcher covers digits, currency, time and written quantity terms. It can also match ordinary words such as “one” or “May”. The server returned HTTP 200 with stage confirmed, draft_errors incremented and no approved message. Provider success and operation success are distinct.

The confirmed context point contained digits and triggered the quantity detector. Only slot metadata had been stripped of values. A model echo is plausible. The exact generated match was not logged, so duplicated dates, a new quantity and a lexical false positive cannot be distinguished retrospectively. No evidence of truncation, broken JSON or an incorrectly positioned slot. The model never controlled placeholder placement.

One failed first attempt, zero retries. Facts remained intact on rejection until shutdown. Closed the temporary server and retired this grant. No saved private session. No spoken correction, Tamil explanation, physical playback, clipboard or stale-version acceptance. Summed provider time 5316 ms. Ledger 4/61/2 → 5/63/2. No remaining permission. No account balance reading.

**Decision after device evidence.** Withdrew draft promotion in 4bd4787. The 4/4 isolated successes used separately supplied, number-free points. The first live device draft from extracted context failed 1/1. Keep these denominators separate. Previous production inference contracts restored, canonical paise conversion retained. An offline-only candidate replaces exact known dates and amounts in the outgoing context with role descriptions. Ambiguity or remaining recognized quantities block candidate dispatch. Regressions use fictional data and force a generated date despite masking to verify rejection, preservation of facts and denial of approval/copy. No claim that masking resolves the genuine case. Next check is a new, separately authorized draft-only comparison with fresh number-bearing points, no replay of speech or reconstruction of a private session. Record only match classes for future failures.

### Numeric context probe · Dec 25 · protocol f784aec

Three new fictional pairs, scripted confirmation, one attempt per arm. All six sarvam-105b calls returned HTTP 200. Ledger 5/63/2 → 5/69/2. No STT, TTS, approval or clipboard trial. See [frozen comparison](drafting.md). Elapsed provider boundary time in ms. Reasoning is included in completion.

|Case / arm|Attempt|ms|Input|Completion|Reasoning|Finish and result|
|---|---:|---:|---:|---:|---:|---|
|Certificate legacy|64|8469|363|4096|4095|length, draft/finish/finish_reason, RECOVERED locally|
|Certificate isolated|65|245|225|47|0|stop, PASS|
|Conference isolated|66|170|204|32|0|stop, PASS|
|Conference legacy|67|4923|316|2694|2645|stop, PASS|
|Workshop legacy|68|4551|315|2176|2140|stop, PASS|
|Workshop isolated|69|180|207|35|0|stop, PASS|

First-attempt AI composition 2/3 legacy, 3/3 isolated. Usable composed messages including scripted review of the local request 3/3 each. All five accepted model emails and the basic email preserved the expected topic, action, recipient, values and roles. No unsupported factual additions or unnecessary questions found on engineering inspection. Certificate recovery included both confirmed dates and a bonafide status request. Isolated results repeated references like “the confirmed Workshop date”, awkward but usable. Totals 17,943 vs 595 ms, 8,966 vs 114 completion tokens. All calls together 1,630 input, 9,080 completion (8,880 reasoning). Indicative ₹0.24 at listed uncached rates. Actual account debit unknown.

Promote isolated drafting for protected requests only. This bundled prompt/schema/context comparison cannot attribute cause or establish generalization. The old Windows rejected wording is unknown. No original task rescored. Offline [quantity labels](quantities.json) reduced false positives from 1/7 to 0/7 and misses from 7/22 to 0/22 on the same development set. Counts and ordinal claims remain flagged. Regional vocabulary is incomplete. Slash dates, unmatched quantities and ambiguous mappings require human attention.

### Prospective owner gate · March scenario

One Windows tab via forwarded port 8001. Natural fictional Tanglish office bonafide status request, requested 18 March 2032, internship application deadline 9 April 2032. Spoken “Internship deadline-a April 12-ku maathunga.” Expect only deadline → 12 April 2032 after reconfirmation. Owner reviews preview before each upload and reports transcript, evidence, English intent and additions, intervention, Tamil meaning, audible pronunciation and exact Notepad paste. Local edit must invalidate approval and audio. No sending. Score each first attempt separately from repair. No expectations passed to providers. Order STT, extract, draft, STT, local correction, explain, explicit TTS, local approve and copy. Separate consent required, ceiling 7/72/3 from 5/69/2, no retries. Stop for access, billing, credit or cost concerns.

### Windows March attempt 1 · INTERRUPTED, grant retired

Release 8f7b9cd. Owner confirmed microphone, clear private local preview, visible Discard/Share, sharing and correct recognition and extraction. Saaras v4 STT #6, 15.42 s WAV, HTTP 200, 450 ms. Sarvam 105B extraction #70, HTTP 200 stop, 5,543 ms, 468 input and 2,917 completion including 2,753 reported reasoning. No transcript repair or clarification. Server independently observed exact quotes, office, certificate status, 18 March 2032 request and 9 April 2032 deadline. The request point had no digits. Provider time 5,993 ms, elapsed user time unmeasured. Two successful reset requests before confirm cleared the shared session. Trigger unknown. No provider failure. No replay. Confirmation through copy NOT RUN. 5/69/2 → 6/70/2. Server stopped and 7/72/3 retired with unused capacity forfeited.

### Windows March attempt 2 · protocol

Fresh physical acceptance on the same fictional scenario, with a new recording and separate approval required. Same steps, roles, checks and inference settings. No reuse of provider outputs. This is a repeated scenario and cannot be counted as independent testing. 6/70/2 → at most 8/73/3, two 20-second uploads, three 4,096-token chats (≤8,000 UTF-8 message bytes each), one ≤400-character clip. No paid retry or new model experiments. Keep the same tab and decline destructive prompts.

### Windows March attempt 2 · RECOVERED via typed correction

On 60bad8a, a single fresh forwarded Windows session with new owner audio reached approval and copy. No replay. Same scenario as interrupted attempt 1. One owner, one guided acceptance task. All six calls HTTP 200. No retries. Times are server-observed provider boundary latency.

|Stage|Attempt and model|ms|Input / completion / reasoning|Outcome|
|---|---|---:|---|---|
|A/B|STT 7 saaras:v4|478|15.78 s|PASS. Physical recording, local preview, consent, unedited transcript. Owner initially reported transcription while preview was still local. Confirmed zero uploads then verified the actual first upload.|
|C|LLM 71 sarvam-105b|11181|468 / 3392 / 3178|stop PASS. Office, status only, both roles and exact quotations. One point containing digits. No clarification or repair.|
|D|LLM 72 sarvam-105b|574|222 / 67 / 0|stop PASS functional first attempt. No basic draft. Awkward repeated references to the confirmed request date and confirmed application deadline.|
|E1|STT 8 saaras:v4|308|6.00 s|PASS. Correct role and replacement date. Mixed Tamil suffixes on English words.|
|F|LLM 73 sarvam-105b|295|314 / 43 / 0|stop PASS. Current status intent and both exact protected caption lines on revision 8. Owner found the Tamil complicated.|
|G|TTS 3 bulbul:v3 ishita|1373|182 characters|PASS. Mono PCM16 WAV, 22050 Hz, 15.989 s, nonzero samples. Owner reported clear, audible, natural playback and correct date pronunciation.|

E2 automatic correction FAIL, safe abstention. Local grammar missed the Tamil object suffix, date suffix and colloquial verb. No change applied, no correction model call. E3–4 RECOVERED. One manual field selection and replacement without year, preview, explicit confirmation. Request date stayed 18 March 2032. Deadline changed from 9 to 12 April 2032, retaining 2032. The email removed the old deadline. Original point still displayed the superseded date in the evidence area. H approval and copy returned HTTP 200. Owner-supplied paste matched the server's complete approved subject and body exactly as text, including blank lines.

Ledger 6/70/2 → 8/73/3. Total 14,209 ms provider time, 1,004 input, 3,502 completion including 3,178 reported reasoning, 21.78 seconds STT. About ₹0.82 at published rates before rounding and taxes. No measured balance or uninterrupted user-time metric. Guided pauses, no independent participants or fluent reviewers. Successful assisted completion with one manual correction does not establish hands-free reliability.

**H local edit PASS.** Owner confirmed Windows Notepad. Opening Edit and saving moved revision 8 through 9 to 10. Both saved facts remained correct. Approval, copy eligibility, caption and audio cleared without dispatch. The partial paragraph edit left awkward wording. No email sent by the application. Authorization exhausted and closed.

**Separate post-session regressions.** Reproduced the missed mixed-script inflection offline on a different date, then extended only the explicit role and suffix grammar. Added narrow post-validation elision for the two redundant English phrases when both date roles are locked. Kept the same inference settings, original evidence and subject/body validation. Moved superseded request context into an expandable history row. No live rerun or retrospective change to E2. Neither general writing quality nor Tamil simplicity is guaranteed.
