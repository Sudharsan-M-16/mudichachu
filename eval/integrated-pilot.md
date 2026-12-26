# From a spoken request to a closed office ticket

On 26 December 2026 a scripted student and a scripted staff member completed **one** fictional certificate request in two Chromium contexts on the same FastAPI installation. The journey used real inference, an issued student account and a separately issued office account. No external message went out. A script made the review decisions. There was no human participant.

The tested browser and backend are recorded at [431eda1](https://github.com/Sudharsan-M-16/mudichachu/commit/431eda19bb5e1e101e6e95359ea582bfd2bb5f0a). The early probes below preceded some of the safeguards in that commit. The [historical task pilot](task-pilot.md), [frozen comparison](report.md) and [previous release](day2.md) retain their original results.

## What passed

A local speech synthesizer voiced an English request to follow up with the college office about a bonafide certificate. A one-page fictional PNG contradicted the spoken application deadline. The scripted reviewer picked the notice date. No one retyped the transcript, the document or the model's checklist in this run.

| Gate | Observation |
|---|---|
| Transcription | 15.762 s of synthetic speech. The text differed from the script but contained the office, certificate, status and both dates. |
| Extraction | One request point. The certificate request was 8 July 2031 and the internship application was due 16 August 2031. Both roles matched. |
| Document | One page succeeded. Five annotated fields, the 14 August 2031 application deadline, INR 650 fee, original student ID and signed application form were observed. A fee did not become a refund. |
| Conflict | Confirmation was disabled until review. Selecting the notice changed the application deadline to 14 August and kept 8 July. |
| Draft | A 45-word assembled message included the status request and both protected lines. The chat model produced the request wording. Server code rendered the approved factual sentences. No basic-draft recovery. |
| Explanation | Tamil text contained both server-rendered factual lines. Bulbul synthesized 173 characters. Chromium decoded the WAV. Listening quality was not scored. |
| Approval | The browser clipboard matched the server-approved subject and body. Only the submitted snapshot appeared in the assigned office. |
| Response | Staff marked the request seen and then resolved with instructions to bring the original student ID and signed collection form by 4 PM on 12 August 2031. The new date remained a collection condition. |
| Review | The model returned one verbatim actionable span covering both items, the time and the date. The student accepted the checklist, checked the item and marked the task complete. Seven task events were recorded. |
| Revision safety | Editing the approved draft removed approval and audio. The office's original copy remained unchanged. |
| Recovery | The server stopped. With the same SQLite file and a new sign-in in offline mode, the completed task, its two correct dates, resolved office ticket, three shared events, submitted body and checked step survived. Editor authority did not survive. |

The main path reached student completion at **18.598 s** after starting browser automation and the planted-error check at **18.828 s**. This includes fixture preparation, browser actions and service latency. It excludes startup, restart and a real person's review time. No uncaught browser exceptions were observed. A single scripted pass cannot establish reliability.

## Inference and failures

The case inputs and checks were fixed before the paid calls. Private protocol SHA-256 was `f3d7d921bb5288205c8764ea50de566961d6bf5a1cd0858c82742f11a711dbc9`. These are development probes, with offline rehearsals and subsequent improvements. They are unsuitable as an independent population benchmark. No provider call was retried. Raw provider bodies, audio, secrets, account data, ledgers and private scripts are excluded.

| Chat task | Input tokens | Output tokens | Time in ms | First result |
|---|---:|---:|---:|---|
| English plan | 289 | 28 | 314 | Two separate, exact and saved tasks for a transcript and an INR 875 reimbursement follow-up |
| Tanglish plan | 285 | 26 | 152 | Two separate, exact and saved tasks for library clearance and a hostel refund |
| Ambiguous reply | 259 | 48 | 255 | **Failed**. The application accepted a classification other than unclear for an unspecified request to send something soon |
| Negative reply | 275 | 80 | 304 | **Failed**. HTTP 200 from Sarvam, HTTP 422 from the application. The Tamil summary lost a number. No checklist saved |
| Extract the spoken request | 476 | 2,776 | 4,644 | Both roles correct |
| Draft after conflict resolution | 305 | 34 | 225 | Passed checks |
| Explain it in Tamil | 350 | 36 | 227 | Passed structural checks |
| Interpret the office reply | 279 | 103 | 310 | Action required and one exact span with all required elements |
| Total | 2,518 | 3,131 | | Eight chat attempts |

The first four latencies are application round trips. The last four are HTTP adapter timings. The historical planner 422 did not retain enough diagnostic information to prove its cause. The repaired planner uses a strict response schema, original source order, protected-value coverage and explicit approval. The two new first attempts passed. They do not retroactively change the earlier failure.

After the two early reply failures, ambiguous objects receive a clarification cue. A failed Tamil check can retain already validated source steps while withholding the summary. Those two cases were tested offline after the change and were never reissued live.

| Other operation | Observed latency in ms | Result |
|---|---:|---|
| Saaras v4 | 611 | HTTP 200, synthetic English input |
| Document AI basic | 320 + 83 + 36 + 34 + 75 | Submit 201, three status reads and one result read. About 5 s from the end of request interpretation to receiving the result, including waits and browser work |
| Mayura Tamil negative instruction | 1,505 | **Failed**. HTTP 200, marker mismatch, application withheld output. No retry |
| Mayura Hindi notice | 1,432 | Date and fee retained as original lines. Target script and ID, form and signature cues present |
| Mayura Tamil office reply | 1,524 | Time and date retained separately. Target script present. Vocabulary checks for the ID, form and signature did not match. **Meaning unverified** |
| Mayura Hindi office reply | 1,465 | Time and date retained separately. Target script and ID, form and signature cues present |
| Bulbul v3 | 1,270 | Tamil WAV decodable |
| Prism clean / planted | 72 / 72 | 243 / 254 input tokens. Real scores below |

After the marker failure, the app left full labelled fee and deadline lines and an explicit trailing time condition outside the translation. The next three distinct operations used this approach. A preserved value beside a translation cannot certify the translation's meaning. Fluent review is pending for all languages.

| Draft | Deterministic cues | Prism promise score | Prism attachment score |
|---|---|---:|---:|
| Approved request before sharing | No warning | 0.0248 | 0.0235 |
| Same request edited to guarantee approval and claim an attached receipt | Warning | 0.9766 | 0.9717 |

The provider and deterministic baselines agreed in both cases. **No incremental accuracy benefit was demonstrated.** Prism is optional. It supplies two advisory scores, cannot clear a failed check and cannot approve a message. The planted edit was never submitted.

## Scope and cost

The evaluation used 17 operations across six services and four read-only document calls. One page, 16 billed seconds assumed, 173 speech characters, 362 translation characters, 5,649 chat tokens and 497 decision input tokens give an estimate of **₹2.48** at [Sarvam pay-as-you-go prices](https://docs.sarvam.ai/api/getting-started/pricing), before taxes or discounts. Actual debits were not observed. The owner authorized promotional credit only. No recharge, purchase or infrastructure was provisioned. The grant is closed.

## Recheck without service calls

Use the [separate account browser check](../tests/browser-accounts.js), [account isolation tests](../tests/test_accounts.py), [mock HTTP contracts](../tests/test_services.py) and [planner edge cases](../tests/test_planning.py). They exercise deterministic behavior and provider boundaries. A live re-evaluation needs fresh fictional inputs, prospective expectations and a new owner grant. For physical audio and consenting participants see the [acceptance guide](../docs/ACCEPTANCE.md).
