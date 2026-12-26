# What Mudichachu can do

[Public workspace](https://sudharsan-m-16.github.io/mudichachu/#experience) · [Pilot with timings and failures](../eval/integrated-pilot.md) · [Reproduction](../README.md#reproduce) · [Data handling](RUNBOOK.md)

The browser sample has **zero AI calls**. A separately enabled local server called six Sarvam services on 26 December. This page distinguishes provider access, a usable result and human validation. For service availability in a specific session, see `/api/capabilities` on the local installation. A provider label does not guarantee available credit.

## What runs where

| Capability | GitHub Pages | Local offline | Authorized local pilot |
|---|---|---|---|
| Request and correction | Fictional branching examples | Fixed examples, editable values, real server checks | Natural speech or text, transcript repair, edited draft and approval |
| Multiple tasks | Review individual lines | Review lines and save selected tasks | 105B proposes source spans for review |
| Notice | Local English patterns | Pasted or local text, date and INR comparison | Also single-page image extraction after consent |
| Reply | Type steps or use a sample | Manual review and saved checklist | 105B proposes verbatim steps and a Tamil summary |
| Reading aid | Written example, counter phrases | Written fixtures and vocabulary, private mic playback on loopback | Tamil readback, selected English text to Mayura, original evidence visible |
| Approval | Demonstrates a local state change | Server checks exact message and revision | Same server check with optional claim advice |
| Office | One visitor simulates both roles | Personal simulation or operator-issued student and staff identities | Signed-in ticket loop tested locally |
| Storage | Per-browser sample history | SQLite for saved tasks, memory for current editor | Same as local offline |

In all modes, a calendar file requires manual import. An imported copy is outside Mudichachu. Marking a message sent is a user report. Only an internal office submission commits an approved snapshot to the assigned queue. The office decision and the student's completion are separate events.

## Live service evidence

All paths are under `https://api.sarvam.ai`. The [gateway](../app/provider.py) checks live mode, reserve limits, host and routes before dispatch. Counting a call records an attempt even if inference fails. Licensing, access for a different account and organizer credit remain separate.

| Service and reference | Application contract | Pilot evidence and fallback |
|---|---|---|
| [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) | POST `/speech-to-text` · `saaras:v4` · code-mixed speech, ta-IN or en-IN. Reviewed mono 16 kHz, 16-bit WAV up to 20 s | Synthetic English retained both dates. Earlier owner Tanglish needed correction repair. Edit the transcript or type |
| [Sarvam 105B](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) | POST `/v2/chat/completions` · `sarvam-105b` · structured quotes, roles, draft wording, correction or explanation. [Prompts](../app/prompts.py) and [validation](../app/insights.py) | Two new plans and one actionable office reply passed. Two other replies failed. Manual line selection, clarification and basic wording remain available |
| [Bulbul v3](https://docs.sarvam.ai/api-reference/text-to-speech/convert) | POST `/text-to-speech` · `bulbul:v3` · Tamil, Ishita. Generate and play separately, bound to reviewed text | Browser decoded a 173-character synthesis. Human assessment pending. Read the current written explanation if playback fails |
| [Document AI](https://docs.sarvam.ai/doc-ai/extract/overview) | POST `/doc-ai/v1/job/extract` · `sarvam-vision-v1` · basic extraction. Bounded GET status and result under `/doc-ai/v1/job/{id}`. [Page validation](../app/pages.py) and [comparison](../app/documents.py) | One fictional PNG, five fields. Fee kept separate from a claim. Extracted spans need visual comparison with the page. Paste text if unavailable |
| [Mayura](https://docs.sarvam.ai/api-reference/text/translate-text) | POST `/translate` · `mayura:v1` · [English reading aid](../app/translation.py). Preserve selected names, check markers, leave labelled dates, amounts and certain time conditions in the original language | Hindi notice and reply passed structural checks. Tamil omitted a marker once and a reply had unmatched terms. Failed checks leave the source in place. No claim of equivalence |
| [Prism](https://docs.sarvam.ai/api-reference/decisions/systemone) | POST `/v2/systemone` · `sarvam-prism` · [two yes/no questions](../app/verification.py) on unsupported commitment and attachment | One clean and one planted example agreed with local rules. No demonstrated incremental gain. Optional advisory only. Never issues approval |

The planning 422 from the earlier pilot lacks the response needed to attribute it confidently to the remote model, wire contract or local checks. The current code records the operation, HTTP status when observed, finish reason, token counts when returned and validation outcome. Alignment can recover whitespace and sentence-initial ASCII case while retaining the exact source slice. Missing requirements, altered codes, missing numeric evidence and unsupported response shapes cannot be silently accepted. Splits are editable proposals. Missing or relative dates need a person.

## Language evidence

| Language | Evidence from this installation | Unverified |
|---|---|---|
| English | Synthetic audio to two role-bound dates, notice comparison, English drafting, reply and closure. Offline instruction-date examples | General accuracy, natural voice diversity |
| Tamil and Tanglish | Earlier owner microphone, fresh Tanglish plan, Tamil explanation and Bulbul WAV. Tamil sample and reminder examples offline | Automatic spoken correction after fix, translation meaning and independent listening |
| Hindi | Two English-to-Hindi translations checked for script, terms, time or values. Written counter phrases and a dated-instruction test | Speech, complete request journey and fluent review |
| Bengali, Gujarati, Kannada, Malayalam, Marathi, Odia, Punjabi and Telugu | Fixed local phrases, role labels and numeral preservation in Chromium. Available as experimental reading targets. Odia uses `od-IN` at the API and `or` in HTML | No live or human evidence for these targets. No full workflow claim |

The [ten counter cards](../web/core/next.mjs) contain fixed questions and labels. Eight common English terms can show a vocabulary hint in each script, only for open steps. The original checklist remains intact, including negation. The download contains only remaining original steps. Reminder suggestions recognize a narrow subset of reviewed English, Hindi and Tamil instructions, with an explicit year. Tamil and Devanagari numerals work with their corresponding month names. A mixed set of digits, a withdrawn line, competing dates, or a detected condition leaves the choice with the user. The suggestion requires review and an explicit save. An unrecognized instruction leaves the date picker available. There is no free-running scheduler.

## Guardrails checked after the pilot

- **Local sound check** — In local offline mode a fresh request can record and play up to 20 seconds. Closing the panel discards the preview. Chromium exercised synthetic input, denial and delayed permission. Physical hardware and pronunciation await the [owner check](FIELD-TRIAL.md#device-only-sound-check).
- **Reading an instruction** — The local English-to-Mayura path can mask up to four exact names. It protects numeric markers and a limited list of English number words, rejects unsupported source scripts after masking and withholds selected conditional or compound negative instructions. Compare the original with the suggestion. Tamil and Hindi have a limited document vocabulary check. Unmatched terms or other target languages put the suggestion behind **Inspect uncertain wording**. A matched word cannot prove correct meaning, polarity or role.
- **Reading a reply** — The separate 105B checklist path can retain validated original steps if a Tamil summary fails. A simulated reply dropped the 4 PM time. The warning, intact steps and earlier outstanding obligation survived in [the browser check](../tests/browser-proposals.js). No model rerun is claimed.

[Final offline acceptance, limitations and reproduction](../eval/final-acceptance.md)

## Boundaries

- The [model catalog](https://docs.sarvam.ai/api/getting-started/models) and [Token Factory](https://docs.sarvam.ai/api/token-factory) inform model choice. Using the gateway is not a separate user-facing feature.
- Dictation cleanup would change source evidence. The speech path keeps the original transcript and a visible user repair. Voice Agents, calls, Cowork, connectors and external workflow engines would require a new trust boundary and a demonstrated need beyond the internal queue. Content Studio and voice cloning have no job in completing a request. No credits are claimed for those products.
- See [pilot controls](PILOT.md) for dispatch requirements and [Document AI retention](https://docs.sarvam.ai/doc-ai/resources/data-retention) for the provider's default 45-day document and result retention. Use fictional or properly redacted data.
