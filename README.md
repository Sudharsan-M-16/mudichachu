# Mudichachu · முடிச்சாச்சு

**Say it your way. Get it done.**

[**Open the offline workspace**](https://sudharsan-m-16.github.io/mudichachu/#experience) · [Website](https://sudharsan-m-16.github.io/mudichachu/) · [Local setup](#try-it-locally) · [Architecture](docs/ARCHITECTURE.md) · [Verification](eval/day2.md)

A student remembers the internship deadline as **15 April**. The notice says **12 April**. Which one should the college office see?

Mudichachu helps people finish administrative requests they’ve been putting off. In the local application, speak in Tamil or Tanglish, check each date against its source and hear the meaning of the English draft in Tamil. Save the reviewed message, track the reply and decide when the task is really done.

[![My Desk with task capture, a deadline conflict and a travel claim](docs/workspace.png)](https://sudharsan-m-16.github.io/mudichachu/#experience)

## Try the office loop

1. In [My Desk](https://sudharsan-m-16.github.io/mudichachu/#experience), choose **Two deadlines → Compare with notice → Use 12 April**. The certificate request still belongs to 18 March. Use **Reset example** if you already tried it.
2. Confirm the facts, read **Explain in Tamil**, then approve this version. Choose **Save to My Desk**.
3. Select **Submit to simulated office → Mark as seen → Use example → Return simulated reply**. You play both roles. The office simulation has no external recipients.
4. **Review reply in My Desk → Review office checklist → Confirm and save**. Reload. Check off the ID and pickup separately. Finish with **Complete task** and review **Activity**.
5. Try [swapping both dates](https://sudharsan-m-16.github.io/mudichachu/#trust). The values are present, but both roles are wrong.

| [Office view](docs/simulated-office.png) | [Student view](docs/reply-checklist.png) |
|---|---|
| <img src="docs/simulated-office.png" width="620" alt="Simulated office reviews an approved request and a proposed reply"> | <img src="docs/reply-checklist.png" width="180" alt="Two outstanding checklist items in My Desk on mobile"> |

| Experience | What runs | What you need |
|---|---|---|
| [Public website](https://sudharsan-m-16.github.io/mudichachu/) | Interactive fictional tasks, written Tamil, simulated replies and local browser history | A browser |
| Local offline app | FastAPI, example requests, pasted notice comparison, review, real draft handoffs and calendar files | Python 3.12 and uv |
| Local live app | Saaras speech recognition, Sarvam 105B extraction and drafting, Bulbul Tamil audio | Separate [live authorization and limits](docs/PILOT.md) |

You choose the recipient and press send. The public website never calls Sarvam. A highlighted sentence confirms only the checked details. Review the rest of the wording yourself.

## Inside the local app

| Check the request | Resolve the mismatch | Review and approve |
|---|---|---|
| ![Fictional certificate example](docs/start-390.png) | ![Pasted notice and request disagree](docs/notice-390.png) | ![Separate correction example with Tamil review](docs/review-390.png) |

### Local My Desk

The local app now stores tasks in SQLite. Open **My Desk** below the editor, type a task and select **Save one task**. Or approve a draft and choose **Save approved snapshot**. A snapshot preserves the reviewed message and protected facts. Correcting or following up creates a separate draft needing approval. Saved versions remain read-only.

1. After sending the message yourself, choose **I sent it · waiting**. Set a date to see when a follow-up is due. The desk shows suggestions when opened. No background messages or notifications run.
2. Paste a fictional reply. In offline mode put each step on its own line, preview the manual checklist and confirm. In an authorized live session you can explicitly share a reply with Sarvam 105B to propose a classification, source excerpts and Tamil explanation. Verify each excerpt and any omitted conditions. Unclear replies need clarification.
3. Accepting a reply clears the old reminder. Check off each resolved item and choose **Complete task**. The server rejects stale versions and superseded proposals.

Live multi-intent planning is experimental. The first real attempt failed validation. Save one task at a time as a fallback.

**[Latest evaluation](eval/task-pilot.md)** · One known synthetic speech request reached exact approved copy and SQLite save. One separate live reply preserved the ID requirement and 4 PM cutoff. Only manual and simulated replies went through checklist completion in the browser. No independent student trials yet.

### Public workspace and request examples

[Desktop preview](docs/pages-1440.png) · [Mobile preview](docs/pages-390.png) · [Sample checks](eval/pages-protocol.md)

Pages and the local app share the task and office interface. The public adapter uses fictional request examples, manual checklists and written Tamil. The **Certificate** example lets you correct one deadline and reapprove. Try **Travel claim** to check ₹2,450 or [review a pasted notice](https://sudharsan-m-16.github.io/mudichachu/#noticeTools). No provider, microphone, automatic delivery, shared staff account or live inference runs on Pages.

Use only fictional information. **Settings** exports or deletes saved desk records, including replies and history. **Manage samples** separately exports, imports or clears example progress. Reset both on shared devices. Anyone with access to this browser profile or the site's origin can read stored data. A saved snapshot is independent of its example. Only the loopback backend can authorize a real draft handoff.

Build with Python 3.12 and test with Node 22+.

```sh
node --test tests/*.test.mjs
python3 scripts/build_pages.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open the path `/mudichachu/` on port 8080. Run `playwright-cli run-code --filename tests/browser-pages.js` in a fresh Chromium session opened at that path. The test resets fictional progress. The Pages workflow publishes only the explicit asset list on pushes to main. For a captioned demo, put the full YouTube watch URL in [site/config.mjs](site/config.mjs). The player connects only after a click. Inspect the screenshot fallback with an empty URL.

### Try a sample in 30 seconds

Once the [local desk](#try-it-locally) is open, use **Check details → Check against a notice**. Paste this fictional line.

> Internship deadline: 12 January 2027

Choose **Compare dates**. Drafting stays locked until you choose a source. Select **Use notice date → Confirm & draft**. Check the two highlighted sentences, then **Explain in Tamil**. Review the wording before approving.

The sample compares one pasted English deadline line with an explicit year. It does not read files. It uses fixed examples and Tamil text, with no provider calls. Live speech, free-form requests and audio need a separately authorized local session.

After approval, copy the message, open a prefilled Gmail or mail app draft, share through WhatsApp or download a calendar reminder. Only you can send. **Draft a follow-up** replaces the current draft with an editable status enquiry using the confirmed facts. Copy the original first. The follow-up requires a new review and approval.

### Try it locally

Linux or WSL, Python 3.12, uv, a modern browser with a Tamil system font. The first sync needs the locked packages in cache or access to PyPI.

```sh
uv sync --locked
MUDICHACHU_MODE=offline uv run --offline uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

Open [the local desk](http://127.0.0.1:8000) in one tab. Use **Check details → Confirm & draft**. Choose **Internship application deadline**, type **January 15**, preview and confirm the retained year. Explain in Tamil, check the wording, approve and copy. Try exchanging the dates in Edit email. Both roles should conflict. Clear starts over.

**Windows forwarding into WSL2**. If Windows forwards 127.0.0.1:8001 to WSL 127.0.0.1:8000, stop the prior process yourself before restarting. Launch from the project directory and open [the forwarded desk](http://127.0.0.1:8001).

```sh
MUDICHACHU_ORIGIN=http://127.0.0.1:8001 MUDICHACHU_MODE=offline uv run --offline uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

Local mode accepts the configured loopback address on port 8000 or 8001. For a single-process, keyless HTTPS sample see the [deployment runbook](docs/RUNBOOK.md).

Offline uses three fictional examples and supports edits to their date or amount values. Try “Ask my professor.” for clarification, then replace it with the recommendation example. Free composition, transcription and synthesized audio need live access. Offline Tamil is fixture text for the original recipe with current values. Arbitrary edits require English review or a facts-only fallback.

### How it works

```mermaid
flowchart TD
  A[Typed request or editable transcript] --> B[105B proposals and exact quotes]
  V[Local microphone preview or WAV] -->|Explicit sharing| S[Saaras v4]
  S --> A
  B --> C[Student checks and confirms]
  C --> H[Server separates intent and locked facts]
  H --> D[105B contextual prose]
  D -->|Rejected| L[Student checks or writes request locally]
  L --> E
  D --> E[Server places confirmed lines and checks the full email]
  S --> P[Local role and replacement preview]
  M[Manual field selection] --> P
  P --> Q[Student confirms the change]
  Q --> E
  Q -->|Revise edited prose| D
  E -->|Current revision| T[105B Tamil explanation with protected lines]
  T -->|Generate Tamil audio| U[Bulbul v3]
  E --> R[Student reviews and approves]
  R --> X[Exact copy]
```

This diagram shows live operation. A conflict blocks approval. A correction or edit invalidates the previous approval and readback. Offline mode uses local examples through the same rendering and approval gates.

[Browser](web/app.js) → [FastAPI session and approval](app/main.py) → [provider boundary](app/provider.py) → [schema, rendering and full-message checks](app/domain.py) → [correction and readback](app/review.py). No database, external browser assets or mail access.

* [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) takes an explicitly shared recording or standard mono 16 kHz PCM16 WAV, up to 20 seconds and 1 MiB. Code-mixed transcript is editable.
* [Sarvam 105B](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) extracts proposals, drafts from confirmed context and explains the current masked email. [Prompts](app/prompts.py) and strict validators constrain outputs.
* [Bulbul v3](https://docs.sarvam.ai/api-reference/text-to-speech/convert) uses [Ishita for Tamil](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices), with separate generation and playback controls. Failed audio leaves text.

**One owner completed a real Windows workflow with manual recovery.** Both Tanglish recordings were transcribed correctly. The initial draft kept both dates but repeated awkward wording. Automatic interpretation missed a mixed-script correction. Selecting the deadline and entering April 12 preserved the request date and year. The owner heard the correct Tamil explanation, found the speech natural but the language complicated, and pasted the exact approved email into Notepad. A subsequent edit cleared approval and readback. The follow-up parser and wording changes have only offline verification. [See all attempts](eval/report.md).

Try swapping both dates in the email without changing their values. The [planted swap](docs/conflict-390.png) triggers two role errors. Any edit cancels approval and clears the Tamil review. The surrounding prose still needs human review.

### Current release checks

The [Day 2 evidence](eval/day2.md) covers 166 offline Python tests, 14 Node tests and real browser checks on the two desk adapters. The [earlier provider pilot](eval/task-pilot.md) includes a failed task split. Offline changes since then still need a live retest. No independent student outcomes have been recorded.

### Historical evidence · Dec 25

|Test|Observed outcome|
|---|---|
|Four frozen typed tasks|Two immediate copies and one after clarification. One rejected reimbursement. One email added unrequested praise.|
|Two genuine owner speech cases|Neither completed. Both correction prompts ran out of tokens. Saaras returned ₹867 for the ₹865 brief. Assisted extraction separately rejected a longer currency quote.|
|Plain 105B comparison|No fully correct task in six. Different call limits and human interventions preclude a superiority claim.|
|First five separate development probes|One successful structured deadline proposal. Two string amounts, an inline slot and a truncated correction were rejected. No production model changes at that checkpoint.|
|[Structured comparison](eval/report.md#dec-25--structured-inference-comparison)|New prose-only drafts passed 1/1 paired and 3/3 independent checks with supplied facts. Candidate extraction failed 3/3 independent tasks, so none completed end to end. The draft was subsequently withdrawn after device testing.|
|[Numeric-context development pairs](eval/drafting.md)|Isolated prose worked on 3/3 supplied contexts. Prior settings worked on 2/3 and one was recovered locally. Neither arm tested extraction.|
|Earlier synthetic development request|One uninterrupted session through decoded Tamil WAV and approved API copy. No physical evidence from that example.|
|[Windows acceptance](eval/report.md#windows-acceptance--first-attempt-failed)|Physical recording and both date roles passed. The first experimental draft failed its prose quantity check. No retry or playback in that session.|
|March Windows scenario|First session interrupted by reset. Fresh session reached exact Notepad copy after manual correction. Six calls, 14.209 seconds combined provider time. No independent participant data.|

**Check what was heard.** Select a number to edit the transcript before extraction. Source quotes can faithfully reproduce a recognition error. A canonical paise digit string is converted losslessly to an integer only for an amount. Exact INR evidence must independently match. For protected requests, [structured drafting](app/structured.py) replaces uniquely matched values with role references. The server places the confirmed lines. Unmatched quantities or rejected output lead to a [basic draft](app/composition.py) after you review or write the request locally. Requests without protected facts use the original prose contract. Spoken corrections use local rules after transcription. Try “Change the internship deadline to April 8.” Check the retained year before confirming. If a spoken change is incomplete, choose the field and type only the replacement. The original six tasks have never been rescored. Independent checks of spoken edits and simpler Tamil explanations are the next priorities. See [protocol](eval/protocol.md) and [per-operation results](eval/report.md#dec-25-utc--completed-frozen-evaluation).

### Privacy and limits

[Owner-only live pilot and attempt controls](docs/PILOT.md) · [Latest verification](docs/STATUS.md)

Each browser profile has an in-memory session lasting at most 30 minutes. Tabs in that profile share work. Restarting clears in-progress drafts and unconfirmed proposals. Explicitly saved tasks persist in a local plaintext SQLite database under the ignored local directory. A separate HttpOnly browser cookie gives access for up to 30 days after a write. Expired rows are removed on subsequent database access. Browser profiles are separate, but tabs share access. This is for trusted loopback use only. Delete saved tasks in the desk before clearing cookies. Clear in the editor does not erase the desk. Keep up to 40 tasks, the last four earlier replies per task and 30 recent change events. Use fictional data. The app sends text or explicitly shared audio to Sarvam in live mode. Opening Gmail or WhatsApp passes the approved text in a URL to the chosen service and may leave it in history. Check the actual draft for truncation. A reminder file contains a generic event. Import it into your calendar to activate it.

Use a trusted device. Clear removes the in-memory work, not prior clipboard contents, provider records or attempt totals. Keep the live pilot on loopback. Use explicit years, English month names or ISO dates and explicit ₹, Rs or INR amounts. Spell out the role in voice corrections and change one value at a time. If transcription is ambiguous, edit the transcript or use a typed correction. A quote shows where a detail came from. Review its meaning, every other claim and Tamil wording yourself. General requests always need manual review.

### Reproduce

Offline tests and five controlled factual checks require no credentials. The [evaluation audit](eval/report.md) separates observed provider failures from the new offline regressions.

```sh
MUDICHACHU_MODE=offline uv run --offline coverage run --branch --source=app -m pytest -q
uv run --offline coverage report -m
uv run --offline python -m eval.run --offline
uv run --offline ruff check --isolated app eval tests scripts
uv run --offline python scripts/check_release.py
```

[Acceptance evidence](docs/ACCEPTANCE.md) includes browser reproduction. [Phone view](docs/review-390.png) · [Design and browser findings](docs/DESIGN.md) · [Owner recording and submission checklist](docs/SUBMISSION.md).

Pre-event planning included discussions with ChatGPT and Claude. Codex assisted implementation, testing and documentation from those specifications. The owner must verify event eligibility and publication rights. GitHub Pages hosts the browser sample only. Organizer acceptance and licensing are separate.
