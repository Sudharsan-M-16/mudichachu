# Does the request stay open until the work is done?

26 December 2026 · [Public reply](https://sudharsan-m-16.github.io/mudichachu/#reply) · [Capability and language matrix](../docs/CAPABILITIES.md) · [Earlier acceptance](final-acceptance.md)

An office can say a certificate is ready before the student has collected it. A promise to reply is not a decision. The checks below exercise application state, including who may see or change a request. No physical pickup, independent participant or delivery is inferred.

## Four fresh checks

The scenarios were set before their first execution on `e7f40e0`. All four [offline cases](../tests/test_unseen_threads.py) passed at first execution. Subsequent runs are regression checks. These are author-designed scenarios with fictional inputs, not an independent cohort or a model benchmark.

| Case | Observable outcome |
|---|---|
| Lab advance | Kept exact lines, carried forward unresolved work and preserved the previous source after a revised receipt instruction. Conditional dates did not silently schedule a reminder |
| Bursary | A revoked link stopped working. Only the reviewed question reached the assigned office. Another requester and an unrelated office saw no copy |
| Interrupted transcription | A competing revision produced a conflict. The stale text did not enter the task. An unsupported attachment claim could not use old copy authority |
| Missed pickup | One step remained after the office reported resolution. Completion required checking both steps, and the saved request and completion history survived restart |

## Two live pilots

[First pilot](integrated-pilot.md) records the controlled request, image, correction, assigned-office reply, separate probes and failures. [The staff comparison](staff-reply.md) used one 12.964-second synthetic English clip. Saaras took 804 ms, Dictate 1,068 ms and 105B took 574 ms for reply analysis, with 283 prompt and 104 completion tokens reported. These are single service observations.

Both speech results preserved the same words. Dictate added two line breaks. The analysis yielded the three required passages. A numeric check blocked the Tamil wording. The scripted reviewer retained the English evidence and chose the roles. This is partial success. There is no measured accuracy advantage or live retest of the later guards. [Historical failures](report.md) remain in the record.

## Reproduction and observations

Run the [offline commands](../README.md#reproduce) from a clean checkout with the locked dependencies. Use [two disposable accounts](../docs/RUNBOOK.md#two-local-accounts) for the private paths. Real provider credentials are unnecessary.

| Check | Observed outcome |
|---|---|
| Python and JavaScript | 308 pytest cases and 36 Node tests passed. A Starlette test-client deprecation warning remains. Ruff passed. The counts include regression cases |
| [Private office](../tests/browser-thread.js) and [leave](../tests/browser-leave.js) | Distinct browser contexts, reviewed questions, earlier obligations, fixed Tamil and Hindi hints, manual recovery and explicit completion |
| [Private link](../tests/test_reply_links.py) and [browser receiver](../tests/browser-link.js) | Expiry, revocation, replay, concurrent answers, body scope, account and service isolation, both audio permissions, playback and deletion. The recording is a test WAV |
| [Source labels](../tests/test_link_evidence.py) and [review controls](../tests/thread.test.mjs) | A guest’s own words and a manual transcript remained distinct in the desk, download and earlier obligations. After five new replies, open steps still had their original source. Unverified dates produced no suggested checks |
| [Partial reply](../tests/browser-proposals.js) and [reading aid](../tests/browser-reading.js) | On `tests/reading_app.py` the intentionally incomplete summary stayed hidden. The earlier step and its original wording remained. Incorrect terms required inspection. Provider outputs here are fixtures |
| [Incoming note](../tests/browser-note.js) and [microphone](../tests/browser-sound-check.js) | Long note rejected, permission reset after change, simulated network failure without retry and manual recovery. Synthetic capture, private playback, denial and late permission at 1440, 390 and 320 px. No physical-device result |
| [Public sample](../tests/browser-pages.js) and [HR](../tests/browser-leave-sample.js) | Seven viewport widths for the main path. HR at 1440, 1024, 768, 390 and 320 px. Confirmed three roles, checked fixed language prompts, saved a 7 May 2034 reminder, reloaded and closed. No inference requests |
| [Notice](../tests/browser-notice-thread.js) and [thread](../tests/browser-thread-sample.js) | Four widths. Conflict blocked sharing, a user reviewed the evidence, earlier requirements survived a second reply and the user explicitly superseded one step |
| Accessibility | Keyboard interactions and focus checks. Axe found zero violations on the home view at 1440, 390 and 320 px and sampled task and office views. Screen-reader and physical touch validation remain open |
| Operations | Locked dependency audit reported no known vulnerabilities or adverse project status in 26 packages. The [offline Docker drill](../scripts/container_check.py) passed role separation, restart, stale session rejection and restoration with replacement keys. These checks do not certify production security |

During browser verification the proposals test first ran on the wrong fixture, where the AI control was hidden. On the proper fixture a locator matched the same sentence twice. The updated assertion checks both the active step and its expandable source. The corrected test passed. No service attempt was made for these checks.

### A reply with two authors

A later review found that pending steps could lose their warning when the fourth retained reply was evicted. The desk could suggest a reminder from an unverified date. A repeated line could be attributed to just one person. Regression cases reproduced all three. The private browser check also exposed a focus error when sharing controls appeared before the first checklist box. A test initially tried to inspect a hidden text-only option. It now clears the transcript before checking that the option has returned unchecked.

The two-profile check exercises an overlong reply, retaining a draft, opting out of transcription, editing that choice, keeping the authors separate, keyboard focus, a downloaded checklist and a new reply. The sender’s original text counts toward the 12-line, 1,200-character limit. On older desks a missing source label can be recovered only while the full matching message is still retained. No new inference was involved.

### Container packaging

A local test with six dummy files under otherwise allowed directories showed that all six could enter the Docker build context. The image checked at the time contained only expected project files. Narrower rules excluded the six, and the [container drill](../scripts/container_check.py) now checks a separate synthetic tree with seven private examples. The rebuilt image matched all 78 expected project files by content. The student and reply pages loaded from the container. The drill also checked recovery with fresh keys and removed both disposable volumes. No image was uploaded.

### Public page timing

The [Chromium lab probe](../tests/browser-performance.js) used the built static site on loopback with cache disabled. At 1440 px one unthrottled load gave LCP 64 ms and CLS 0.0039. At 390 px with 4× CPU slowdown, 150 ms latency and 200,000 bytes/s down, three loads gave LCP 944, 920 and 928 ms, with CLS 0.0119 on each. These observations concern the static page on this machine. They exclude inference, external hosting and human workflow time.

### Still unverified

Use the [participant protocol](../docs/FIELD-TRIAL.md) for comprehension, device playback, pronunciation and intervention rates. A public live server, external mail delivery, background monitoring and real organization identity have not been tested or enabled. A bearer response is always unverified. A downloaded calendar file still requires import.
