# mudichachu. · முடிச்சாச்சு

**Stop Procrastinating** · Say it your way. Get it done.

Speak in Tamil, Tanglish or English. Turn an overdue academic request into a professional English email, check its dates and amounts, and review the meaning in Tamil before you copy it.

A student needs a certificate for an internship. An English follow-up that swaps the request date and deadline still contains both dates. Mudichachu checks which date belongs to each sentence. The student sees the source words, confirms the details, reviews the email and copies it. Nothing is sent.

**Local release · DEGRADED.** [Try the fictional offline walkthrough](#try-it-locally) · [Evidence and limitations](#release-evidence--dec-25) · Demo video pending owner recording.

![Request desk with a fictional input](docs/start-1440.png)

[See the full desktop and mobile journey](docs/DESIGN.md) · [Corrected email and Tamil meaning](docs/review-1440.png) · [Planted date swap](docs/conflict-390.png)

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

Only the exact configured HTTP origin is accepted. The default is 127.0.0.1:8000. The sole alternative is 127.0.0.1:8001. Keep one tab and one server.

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

[Browser](web/app.js) → [single-session FastAPI state and approval](app/main.py) → [provider boundary](app/provider.py) → [schema, rendering and full-message checks](app/domain.py) → [correction and readback](app/review.py). No database, external browser assets or mail access.

* [Saaras v4](https://docs.sarvam.ai/api-reference/speech-to-text/transcribe) takes an explicitly shared recording or standard mono 16 kHz PCM16 WAV, up to 20 seconds and 1 MiB. Code-mixed transcript is editable.
* [Sarvam 105B](https://docs.sarvam.ai/api-reference/chat/chat-completions-v2) extracts proposals, drafts from confirmed context and explains the current masked email. [Prompts](app/prompts.py) and strict validators constrain outputs.
* [Bulbul v3](https://docs.sarvam.ai/api-reference/text-to-speech/convert) uses [Ishita for Tamil](https://docs.sarvam.ai/api/api-guides-tutorials/text-to-speech/voices), with separate generation and playback controls. Failed audio leaves text.

**One owner completed a real Windows workflow with manual recovery.** Both Tanglish recordings were transcribed correctly. The initial draft kept both dates but repeated awkward wording. Automatic interpretation missed a mixed-script correction. Selecting the deadline and entering April 12 preserved the request date and year. The owner heard the correct Tamil explanation, found the speech natural but the language complicated, and pasted the exact approved email into Notepad. A subsequent edit cleared approval and readback. The follow-up parser and wording changes have only offline verification. [See all attempts](eval/report.md).

### Release evidence · Dec 25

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

### Owner-only live pilot

**No remaining authorization.** See [current ledger checkpoint](docs/STATUS.md) for totals. Frozen evaluation and separate development windows have closed. A new budget must preserve all counters. Check organizer permission, key access and enough remaining grant first. Never pay or enable recharge. Use a redacted case. Set only SARVAM_API_KEY in ignored .env. This workspace already has counters. Only a genuinely new installation with no previous usage should initialize them once with `uv run --offline python -m app.provider`. The command below is for a new, authorized pilot only. It intentionally cannot spend against this exhausted default pilot. It assumes the Windows forward. Omit MUDICHACHU_ORIGIN for direct WSL access. Restore existing totals if missing, never reinitialize after attempts.

```sh
MUDICHACHU_ORIGIN=http://127.0.0.1:8001 MUDICHACHU_PILOT=1 MUDICHACHU_MODE=live GRANT_CONFIRMED=yes uv run --offline --env-file .env uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-access-log
```

uv's offline flag governs package resolution. **Live sends data to Sarvam.** Only click Share & transcribe with consent. Check balance before and after one complete [pilot](docs/SUBMISSION.md). Inspect .local/calls.json. Attempts including failures count before dispatch. The optional MUDICHACHU_CONTINUATION selects a separately authorized fixed sequence. The latest Windows window closed at 8 STT, 73 chat and 3 TTS. All prior grants are spent or retired. It never adds allowances at restart. Live configuration requires the pilot flag. Without a continuation it applies the stricter cumulative ceilings of 2 STT, 6 chat and 2 TTS to the same ledger across restarts. Unused capacity does not authorize calls. Event limits are 80 STT, 250 chat and 40 TTS. Stop on a cap, insufficient balance, access errors or unexpected charges. A 401, 402 or 403 persistently blocks subsequent calls. Do not clear the ledger. Pause on 429. No automatic retry.

Use a trusted device. All tabs and other local clients share one session. Clear removes the in-memory work, not prior clipboard contents, provider records or attempt totals. Never expose this server. Use explicit years, English month names or ISO dates and explicit ₹, Rs or INR amounts. Spell out the role in voice corrections and change one value at a time. If transcription is ambiguous, edit the transcript or use a typed correction. A quote shows where a detail came from. Review its meaning, every other claim and Tamil wording yourself. General requests always need manual review.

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

Pre-event planning included discussions with ChatGPT and Claude. Codex assisted implementation, testing and documentation from those specifications. The owner must verify event eligibility and publication rights. No hosted deployment, organizer acceptance or license grant is implied.
