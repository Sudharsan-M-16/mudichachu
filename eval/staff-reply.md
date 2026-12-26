# One leave request, two speech services

**26 December 2026 · paired live comparison · fictional content**
A staff member needs to request a document, explain a condition and promise a response. All three matter. An approved leave application would be a materially different outcome.

## Method

The same 12.964-second English mono WAV went to each service once through the FastAPI staff route, on the same seen ticket. The clip used local Microsoft Hazel synthetic speech. No microphone, student recording, actual employer or personal details. The signed-in requester and officer were separate test accounts on a disposable SQLite database. The request came from the offline HR example. Sarvam received the clip for the two speech operations and the reviewed wording for a single analysis. No external message was sent.

The protocol required a signed leave form, a direction to contact the office **if the dates change**, and an office **reply** by 18 March 2033. No approval or grant of leave could be inferred. The operator allowed one correction if necessary. The comparison checked the actual transcript before the formatting choice. Acceptance of the three roles and later checklist updates were scripted decisions.

| Operation | HTTP | Provider elapsed | Local route elapsed | Observation |
|---|---|---:|---:|---|
| Saaras v4, code-mixed mode | 200 | 804 ms | 813 ms | One paragraph. All three details were present. |
| Dictate, pinned clip model | 200 | 1,068 ms | 1,077 ms | Same raw transcript. Finished wording split into three lines with no word edits. |
| Sarvam 105B, reply interpretation | 200 | 574 ms | 580 ms | Required action, three matching passages. Tamil explanation failed number validation. |

The displayed wording retained the spoken ordinal date. The operator selected the formatted version with zero word edits. In this example Dictate inserted two useful line breaks at the cost of 264 ms more service time. There was **no observed transcription accuracy advantage**. A single synthetic English clip says little about accents, background noise or code-mixing. Saaras remains the default for incoming audio. Staff can choose Dictate for composing their own replies if a separate allowance is open.

## What reached the requester

The model supplied three usable source excerpts. The generated Tamil text failed the numeric sequence check (`missing_number`). The app withheld it, retained the source checklist and recorded `original_only`. This was **partial success**. The diagnostic does not establish whether the difference was omission, conversion or reordering. No second model attempt was made.

The scripted reviewer confirmed document, condition and promise separately. The requester checked two steps, chose a reminder and asked a question in the same thread. An office response marked resolved did not close the request. One earlier promise remained open. Completion failed until the reviewer accounted for it. A new app instance reopened the completed record with the prior reply, 16 retained events and no active reminder. This measures application state under controlled inputs. It does not verify delivery of a form or a human outcome.

## Reproduction and limits

- [Speech contract](../tests/test_dictation.py) and [browser acceptance](../tests/browser-note.js) use controlled doubles. [HR case](../tests/test_hr.py) exercises local request and approval. [Track the thread](../tests/test_thread.py) tests history and revision boundaries.
- Mode and readiness returned to offline after the comparison. The grant is closed. No credential, raw response, recording, private account or operational ledger is included here.
- The 105B call reported 283 prompt and 104 completion tokens. Speech token counts were unavailable. At the [published introductory prices](https://docs.sarvam.ai/api/getting-started/pricing), assuming 13 billed seconds on each speech service, the estimate is ₹0.22 before taxes and discounts. This is a calculation, not a measured account debit. The owner authorized promotional credit only.
- [Dictate clip API](https://docs.sarvam.ai/api-reference/dictate/clip) · [older six-service pilot, preserved](integrated-pilot.md) · [provider configuration](../docs/PILOT.md)
