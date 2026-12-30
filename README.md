# Mudichachu · முடிச்சாச்சு

A certificate can be ready at the office while the student still has a bus ride, a missing document and two conflicting counter numbers to sort out. Mudichachu turns a spoken or typed request into an editable message and keeps the task open until the student confirms collection.

[**Try the desk**](https://sudharsan-m-16.github.io/mudichachu/) · [Watch Window 3 or 5? on YouTube](https://youtu.be/h_VpOBst3YE) · [Watch the screen tour](https://sudharsan-m-16.github.io/mudichachu/#window-tour) · [What changed in v1.0.6](docs/RELEASE-1.0.6.md) · [Current status](docs/STATUS.md) · [Release evidence](docs/ACCEPTANCE.md)

[![Desktop desk with voice, typing and Tamil, Tanglish and Hindi examples](docs/screens/finish-home-1440.webp)](https://sudharsan-m-16.github.io/mudichachu/)

**Try a follow-up.** Select **Follow-up** and choose தமிழ், Tanglish or हिन्दी. Or select **Use voice**, listen back and correct the text. Compare the date of the original request with the internship deadline. Edit and approve the English message, then check what the simulated office receives when you submit it.

Try typing “Naan 20 August 2032 bonafide certificate ketten. Innum reply varala. En akka collect pannalama?” The draft keeps the request date, reports the missing reply and asks whether a sister may collect. The office still needs to answer.

**Check before paying again.** Open the [fictional office](https://sudharsan-m-16.github.io/mudichachu/#staff), choose **Start from a reply template** and **College · payment receipt**. Select Tamil or Hindi and review the notice. Check the amount, the instruction to avoid a second payment and where to bring the receipt. Change a condition and the fixed reading disappears. [Compare a recorded search with local matching](https://sudharsan-m-16.github.io/mudichachu/#paperwork) to see when you need to read the original yourself.

**Return to a saved task.** Open the homepage again to see the illustrated welcome. Choose [My tasks](https://sudharsan-m-16.github.io/mudichachu/#experience) to resume. If your message uses “कल” twice, choose a date for each occurrence before approving. The original note stays available for comparison.

**Try a change of plan.** Open [Certificate pickup](https://sudharsan-m-16.github.io/mudichachu/#pickup), select **Check what to bring** and **Confirm and save**. Choose **Check an office video** and **Play sample bulletin**. Review the transcript and compare Window 3 with Window 5. Confirm which notice applies and recheck your ID before recording collection. You can also compare two local clips. The [original English and Tamil recordings](docs/PICKUP-UPDATES.md#dashboard-reconciliation) remain private.

| Review the words | Edit both dates in context | See the approved copy |
| --- | --- | --- |
| ![Tamil text in voice review using a simulated recognizer](docs/screens/finish-voice-390.webp) | ![Original note and editable English follow-up](docs/screens/finish-draft-390.webp) | ![Simulated staff inbox after explicit submission](docs/screens/finish-staff-390.webp) |

**Use fictional details.** The sample runs in your browser with no Sarvam calls. Dictation needs an installed language pack. Screenshots use synthetic input. The [account app](docs/RUNBOOK.md#two-local-accounts) has separate student and staff sessions.

[**9 of 11 products exercised**](docs/FINAL-ACCEPTANCE.md#what-a-judge-can-reproduce) covers eight controlled API pilots and one [Content Studio dashboard dub](docs/PICKUP-UPDATES.md#dashboard-reconciliation). Staff played the English and Tamil files locally and shared checked text only. Voice Agents used a simulator. [Cowork registration](docs/COWORK.md) remains blocked.

[Architecture](docs/ARCHITECTURE.md) · [Capabilities](docs/CAPABILITIES.md) · [Evaluation](eval/report.md) · [Competition build](docs/COMPETITION.md)

**Which line answers my question?** [Compare the two rankings](https://sudharsan-m-16.github.io/mudichachu/#paperwork). Local search now finds the intended line for all four previously missed paraphrases. The [evaluation](eval/report.md#search-and-reading-decisions) separates those known examples from questions that should receive no highlight.

**Two roles.** In a [guided two-device exercise](docs/ACCEPTANCE.md#android-and-windows-over-usb), the owner submitted one fictional request on Android and handled it in the Windows office inbox. The saved record showed the Window 5 reply, two checked steps and student completion. This used a private laptop server over USB. The separate [automated Render exercise](docs/ACCEPTANCE.md#hosted-practice-desk) also checked that a private note stayed private. Both sessions are closed. Use the public simulation or [local accounts](docs/RUNBOOK.md#two-local-accounts).

**Sharing with the office.** In the account app, approve the exact message and select **Save to My Desk**. It stays private. Select **Review office submission** to check the wording and deadline. Staff receive the copy only when you select **Submit to** the named office. Your source note, reminders and packing choices stay private.

**Review before sharing.** In the public sample, approve a request, then expand **Email or WhatsApp draft**. Review the exact text and optionally enter one recipient. Stop here to keep the draft in the browser. Opening Gmail, a mail app or WhatsApp passes the text to that app. Check the recipient and wording there. Use **Copy text** if the draft is truncated. You send it yourself and paste any reply back into the task. [How this differs from office submission](docs/RUNBOOK.md#check-an-external-draft-without-sending).

**Check the wording.** The account app flags some changes to [which documents are alternatives and who must act](eval/report.md#document-choices-and-responsibility) in Tamil and Hindi suggestions. The owner confirmed private recording, playback and discard in Windows and Android Chrome. [See what each language supports](docs/CAPABILITIES.md#language-evidence).

**Persistent accounts.** In a [supervised Render and Neon exercise](docs/ACCEPTANCE.md#render-with-neon), two browser profiles exchanged one approved request. Staff changed the counter from Window 3 to Window 5. The student reviewed the change and completed both steps. Fresh sign-ins after the restart sequence recovered the same record. The temporary accounts were removed. [Reproduce locally](docs/RENDER.md#reproduce-locally) with disposable PostgreSQL. SQLite remains the default.

## Try it locally

### Try the redesigned desk

For a private offline copy, [package the standalone desk and phone view](docs/COMPETITION.md#from-a-voice-note-to-a-follow-up). To serve the sample on loopback, use the following commands.

```sh
python3 scripts/build_pages.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the sample](http://127.0.0.1:8080/mudichachu/). For the account app, use a separate terminal and open [localhost](http://127.0.0.1:8000/).

```sh
uv sync --locked
MUDICHACHU_MODE=offline uv run --offline uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

## Reproduce

```sh
uv run --offline pytest
node --test tests/*.test.mjs
node eval/desk_transfer.mjs
uv run --offline python -m eval.release_checks
uv run --offline python -m eval.finish_checks
uv run --offline python -m eval.office_precision development
uv run --offline python -m eval.office_precision transfer
uv run --offline python -m eval.desk_language development
uv run --offline python -m eval.desk_language transfer
node eval/source_lookup.mjs
uv run --offline pytest -q tests/test_office_preview.py tests/test_connector_tls.py
```

[Eleven-product evidence and acceptance guide](docs/FINAL-ACCEPTANCE.md) · [Walkthrough](docs/SIGNATURE.md) · [Pilot results and failures](eval/integrated-pilot.md) · [Acceptance ledger](docs/ACCEPTANCE.md) · [Security and operations](docs/RUNBOOK.md)

[Office Copilot setup and verification](docs/COWORK.md) covers the temporary discovery test, the separate fictional data grant and revocation. The public website has no connector credentials or access to that service.
