# Mudichachu · முடிச்சாச்சு

[**Open My Desk**](https://sudharsan-m-16.github.io/mudichachu/) · [Try a pickup](https://sudharsan-m-16.github.io/mudichachu/#pickup) · [Screen tour](https://sudharsan-m-16.github.io/mudichachu/#demo) · [Local setup](#try-it-locally) · [What ran live](docs/CAPABILITIES.md)

**The office closed the ticket. Your certificate is still at the office.**

You need it for an internship. You can explain that in Tanglish, but the email needs to be in English. The notice gives a different deadline from the one you remember. And the reply says to bring your original ID.

Mudichachu keeps the request, the evidence and the work left to do together. Speak or type, check the dates against the original words, read the meaning in Tamil and approve the exact message. When the office replies, turn its instructions into a checklist you can take to the counter.

*முடிச்சாச்சு means “It’s done.” You decide when that’s true.*

![A student rides a paper plane over campus beside a note with voice, typing and draft controls.](docs/screens/signature-desktop.webp)

[Phone view](docs/screens/signature-phone.webp) · [Reviewer guide](docs/SIGNATURE.md) · [Checks](docs/ACCEPTANCE.md#signature-review--28-december-utc)

### Try the redesigned desk

The GitHub Pages links at the top open the earlier public version. The screenshots show the private `redesign/signature` branch. To try it locally, run these commands from the repository root with Python 3.

```sh
python3 scripts/build_pages.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the local preview](http://127.0.0.1:8080/mudichachu/). Use only fictional details. Your notes are saved in this browser. No key or account is required.

### Start with your own words

Try **“I asked for my bonafide last Friday. Internship closes tomorrow. Can my sister collect it?”**

1. Choose **Make a draft**. The follow-up keeps Friday as the day you asked. Permission for your sister stays a question.
2. Edit the text, choose **Review message** and expand **Compare with my private note**. Read the whole draft. Unfamiliar wording can carry through to the editor.
3. **Approve message** saves the wording. **Submit to simulated office** starts a fictional exchange. Editing requires fresh review.
4. **My tasks** brings you back to your next action. To try the other side, open **Menu → Try the office inbox**.

Choose **Check a pickup** for the separate visit example. If a reviewed instruction requires a signed collection slip for someone else, you can download a blank draft. Check the office’s own requirements before using it. You still have to confirm what you packed.

**Would you get on the bus?** In the pickup example, save the steps, then choose **Check an office video**. The old checklist says Window 3. The bulletin says Window 5. Check the transcript and compare both sources. Ask **என்ன மாறியது?** in Tamil and review a follow-up. The desk waits for your decision about the change. [Try the full sequence](docs/SIGNATURE.md#the-changed-window).

**Use voice** opens controls for dictation or up to 20 seconds of local recording and playback. On supported devices you can also dictate with an installed language pack, correct the words and add them to the task. Typing always works. For consented Saaras transcription and the staff Dictate comparison, see [the local pilot](eval/staff-reply.md).

## Try the office loop

The [public workspace](https://sudharsan-m-16.github.io/mudichachu/) runs entirely in your browser. You play both sides of a fictional exchange. No sign-in, audio upload, external messages or provider calls. The [local app](#inside-the-local-app) supports separate student and office accounts.

1. **[Compare the dates](https://sudharsan-m-16.github.io/mudichachu/#deadlines).** Choose **Use 12 April**. The internship deadline changes. The certificate request stays on **18 March**. If you’ve tried it before, choose **Reset example** to start again.
2. **Check the email.** Choose **Confirm & draft**, expand a highlighted sentence and open **Explain in Tamil**. Approve this wording, then **Save to My Desk**.
3. **Play the office.** Choose **Submit to simulated office → Mark as seen → Use example → Return simulated reply**.
4. **Finish the errand.** Choose **Review reply in My Desk → Review office checklist → Confirm and save**. Reload, open **Take checklist with me** and choose a language. Check off the ID and pickup separately, mark the task complete and look in **Activity**.

Try [swapping the two dates in a draft](https://sudharsan-m-16.github.io/mudichachu/#trust). Both dates are present. Both sentences are wrong.

<details>
<summary>Turn a reply into a calendar reminder</summary>

For an editable calendar example, reply with “Bring the signed form by 4 PM on 9 April 2032.” Review the proposed check on 8 April before saving. Downloading a reminder prepares a file. You import it into your calendar.

The date suggestion uses a narrow grammar for English, Tamil and Hindi. It can read Tamil or Devanagari digits in supported instructions and keeps the original quote for inspection. If it cannot identify a single clear date, the manual picker remains available.

</details>

## Can I leave for the office yet?

**Your checklist says Window 3. The latest bulletin says Window 5.** [Watch both sides in six screens](https://sudharsan-m-16.github.io/mudichachu/#window-tour) or [try the change](https://sudharsan-m-16.github.io/mudichachu/#pickup). Save the sample instructions, choose **Check an office video** and play the sample bulletin. You can listen with an installed English voice. Compare the words. A new instruction pauses a prepared visit. You decide what applies and recheck your bag. [See how staff preview clips and how the optional Tamil dub is tested](docs/PICKUP-UPDATES.md).

**[Ask my desk](docs/ASK-MY-DESK.md)** beside an open task. Tap **Can I go today?**, type it, or use an installed speech pack. Check the saved words behind the answer. A changed counter or missing hours puts the trip on hold. **Draft the question** gives you editable wording. You decide whether to share it. [Mobile view](docs/screens/ask-hold.png) · [What the question reader missed](eval/desk.md)

**[Will I make it?](docs/ASK-MY-DESK.md#will-i-make-it)** If the office closes at 4 PM and it’s 3:35, knowing you packed your ID is only half the answer. Enter your own time for travel, waiting and collection. Mudichachu counts whole minutes and offers a draft asking for another time if there’s no room to spare.

An office reply says “Window 3” but leaves out the hours. Mudichachu helps you ask for the missing detail. When the office answers, check the new instructions against the old ones. Tell the desk who is collecting and what you have packed. A signed slip for someone collecting on your behalf stays conditional.

With two prepared visits, compare the overlap and your available time. You confirm the site and how long you need. Rehearse the conversation with short Tamil or Hindi prompts. Each errand keeps its own checklist.

If a form comes back, compare the stated reason with your own draft before trying again. Look up [the exact source line](https://sudharsan-m-16.github.io/mudichachu/#paperwork). Staff can also [check an announcement](https://sudharsan-m-16.github.io/mudichachu/#staff) before sharing it.

<p>
  <img width="31%" alt="The student knows the window and date but lacks the hours." src="docs/screens/collection-missing.png">
  <img width="31%" alt="An editable Tamil question with the original window and date." src="docs/screens/collection-tamil.png">
  <img width="31%" alt="After the office answers, the student packs the original ID. The proxy slip is inapplicable." src="docs/screens/collection-ready.png">
</p>

*Fictional exchange between two local accounts. The clock is fixed for this demonstration.* [Try the packing check](https://sudharsan-m-16.github.io/mudichachu/#pickup) with a complete reply. Switch who is collecting and watch the bag change. A time window comes from the reviewed words, never from a guess about holidays or whether a counter is open today. The task stays open until you confirm collection.

**On the other side of the counter**, [review a draft notice](https://sudharsan-m-16.github.io/mudichachu/#staff). Try “Bring ID.” Then load the full pickup example and choose a Tamil or Hindi reading guide. Check the complete text before downloading. Only supported phrases receive a guide. Nothing is posted.

## “We’ll reply by 6 May.” Did they approve my leave?

[Open the three-line reply](https://sudharsan-m-16.github.io/mudichachu/#reply). HR wants a **signed form**. You only need to notify HR **if your dates change**. The team promised **a reply**, so a reminder to check back makes sense. A leave approval would be a different message.

| Read the promise | Check each line | Keep the original |
|---|---|---|
| [![The fictional HR reply with the promise expanded](docs/screens/reply-roles.png)](docs/screens/reply-roles.png) | [![A document, a condition and the office’s commitment awaiting review](docs/screens/reply-propose.png)](docs/screens/reply-propose.png) | [![Fixed Hindi guidance above each original English instruction](docs/screens/reply-guide.png)](docs/screens/reply-guide.png) |

[Try the leave request](https://sudharsan-m-16.github.io/mudichachu/#leave). Save the approved request, use the simulated office’s example and review all three lines. Pick Tamil or Hindi for short prompts about the labels. Keep the exact words in view. Check off your part, then review **7 May 2034** as a possible reminder to check for their reply.

## Inside the local app

Two separate users can sign in on a single private installation. The office sees an immutable copy of the approved message and shared history. The student retains their private drafts, chosen source evidence, notes and checklist. An office decision and the student’s completion are separate events.

| Verify the source | Review the exact wording |
|---|---|
| [![Local student sees two January deadlines and must choose](docs/screens/conflict.png)](docs/screens/conflict.png) | [![Local English draft and its confirmed source details](docs/screens/review.png)](docs/screens/review.png) |
| **Handle the request** | **Take the next step** |
| [![Staff review the submitted copy in a separate session](docs/screens/office.png)](docs/screens/office.png) | [![Office checklist with a fixed Tamil phrase for pickup](docs/screens/takeaway.png)](docs/screens/takeaway.png) |

These screens show a fictional January example in offline account mode. [Watch the screen tour](https://sudharsan-m-16.github.io/mudichachu/#demo) or [test the two roles yourself](docs/RUNBOOK.md#two-local-accounts).

- **Got a voice note?** Preview up to 20 seconds, type what you heard or consent to transcription in an authorized pilot. Review the words before turning them into steps. Staff can also dictate a response and compare the two versions before sharing.
- **Still unclear?** Ask a question on the same office ticket. The next answer leaves earlier obligations open until you finish or explicitly replace them. Take the open steps to the counter or download a private text record.
- **Someone outside the office queue?** An issued student account can create a [one-reply link](docs/RUNBOOK.md#try-a-private-reply). Anyone holding it may see one approved message and leave an unverified response. The checklist distinguishes their written words from your notes about the audio. Verify a date with the office before setting a reminder. The loopback installation works only on that computer.

## How Mudichachu uses Sarvam

In [one local Chromium run](eval/integrated-pilot.md), **six Sarvam services** were exercised across a complete request and separate probes. A synthetic English voice said 16 August. An uploaded PNG said 14 August. A scripted reviewer chose the notice, kept 8 July as the request date and approved the exact draft. Another account returned collection instructions. The student reviewed the signed form, ID and 4 PM collection condition, then marked the task complete. The saved task survived a restart.

In a [second local test](eval/staff-reply.md), a staff member’s fictional 13-second clip went through **Saaras** and **Dictate**. Both kept the same words. Dictate separated the three instructions. The student got three source excerpts, while a Tamil summary failed a number check and stayed hidden. Seven services were tried across the two pilots.

The [optional voice routing pilot](docs/ASK-MY-DESK.md#optional-voice-routing-pilot) and [Tamil dubbing pilot](docs/PICKUP-UPDATES.md#content-studio-pilot) are isolated experiments with simulated service results. Both are off. The public desk uses local questions and manual transcript review.

**An eighth service helps when the words don’t match.** A student asks “பணம் எப்போ திரும்ப வரும்?” The office says it expects to credit eligible expenses within ten working days of approval. [See how the app finds the sentence](https://sudharsan-m-16.github.io/mudichachu/#paperwork), including the condition. A [four-question test](eval/source-search.md) compared local word matching with Token Factory. The browser sample replays those results. You can search your own saved examples locally.

| Service | Responsibility | Limits seen in the pilot |
|---|---|---|
| [Saaras v4](app/provider.py) | Transcribe consented speech | Both dates survived transcription. A prior owner test needed manual correction |
| [Token Factory](app/source_search.py) | Compare one question with lines in a reviewed source using EmbeddingGemma 2 | First line correct in 4/4 fictional cases, local words 1/4. No unanswerable cases in the live set |
| [Dictate](app/dictation.py) | Compare staff speech with a formatted reply | One synthetic English clip. Two line breaks added, no accuracy gain observed |
| [Sarvam 105B](app/provider.py) | Split requests, extract facts, draft, explain and propose reply steps | Two new two-task plans passed after an earlier 422. Two other reply probes failed |
| [Document AI](app/documents.py) | Extract notice fields from a reviewed page | One PNG tested. Compare results with the original |
| [Mayura](app/translation.py) | Help read English notices or replies | Two Hindi checks passed structurally. One Tamil output was withheld and another needs a fluent review |
| [Bulbul v3](app/provider.py) | Speak the current Tamil explanation | Browser decoded audio. Human listening quality remains unscored |
| [Prism](app/verification.py) | Flag unsupported promises or attachment claims | Agreed with local rules on two probes. No measured advantage |

[Product and language matrix](docs/CAPABILITIES.md) · [Timings, tokens and failures](eval/integrated-pilot.md) · [Earlier task pilot](eval/task-pilot.md) · [Original frozen evaluation](eval/report.md)

**Evidence limits.** A scripted run took 18.598 seconds including provider waits. Independent student trials and fluent reviews are pending. The original assisted evaluation still stands at 3/6 under uneven budgets. Five controlled factual checks cover specific clean and planted examples. Neither set establishes general accuracy.

The reader keeps the **English source** alongside each translation. If key document terms cannot be matched, inspect the uncertain wording separately. A Tamil reply summary that drops a number is withheld while verified original steps remain available for review. Ten offline cards supply fixed questions, role labels and vocabulary for remaining steps. See the [offline checks](eval/final-acceptance.md). Fluent review is pending.

## Try it locally

Linux or WSL, Python 3.12 and [uv](https://docs.astral.sh/uv/). The initial sync needs access to the locked packages.

```sh
git clone https://github.com/Sudharsan-M-16/mudichachu.git
cd mudichachu
uv sync --locked
MUDICHACHU_MODE=offline uv run --offline uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

Open [the local desk](http://127.0.0.1:8000). Try **Check details → Confirm & draft**. Change the internship deadline to “January 15,” check the retained year and confirm. Explain in Tamil, review and approve. Editing invalidates approval and readback. Offline mode uses fixtures for communication and manual checklist review. Arbitrary live speech and model generation require a [separately authorized local pilot](docs/PILOT.md). The documented run is closed.

| Mode | Persistence and access |
|---|---|
| [Public sample](https://sudharsan-m-16.github.io/mudichachu/) | Fictional data in this browser. Manage samples and saved desk records separately |
| Local personal | Saved tasks in SQLite bound to a browser profile. Simulated office |
| [Local accounts](docs/RUNBOOK.md#two-local-accounts) | Separate student and staff keys, one assigned office per identity, SQLite and expiring sessions |
| Hosted live inference | Unavailable. Pages is static. The container rejects live mode on a public origin |

For a [private sound check](docs/FIELD-TRIAL.md#device-only-sound-check), open **Check microphone & playback** below a fresh request in local offline mode. Play back a fictional sentence, then discard it. This test stays in the browser, uses no API credits and cannot transcribe speech.

## How it works

```mermaid
flowchart LR
  A[Speech or text] --> B[Proposed facts]
  N[Notice] --> C{Student compares sources}
  B --> C
  C -->|Resolve or clarify| D[Confirmed roles]
  D --> E[Draft and readback]
  E -->|Correct| C
  E -->|Review| F[Approved version]
  F --> G[User handoff]
  F --> H[Saved request]
  H -->|Submit a copy| I[Assigned office]
  I -->|Reply| J[Student reviews steps]
  G -->|Paste a reply| J
  J --> K[Checklist and reminders]
  K --> L[Student marks complete]
```

The browser shares one [desk interface](web/core/desk-ui.mjs) across modes. The live adapter uses [FastAPI](app/main.py), [role checks](app/accounts.py), [task transactions](app/tasks.py) and a [metered provider gateway](app/provider.py). Local code checks protected dates and amounts against source roles. Review the remaining claims yourself. When drafting fails you can review basic wording without giving up confirmed details.

## Privacy and recovery

Use fictional or redacted data. Live inputs leave the device after explicit sharing. [Document AI retention](https://docs.sarvam.ai/doc-ai/resources/data-retention) defaults to 45 days. Calendar files, clipboard content and prefilled mail links leave the workspace when you use them. You choose the recipient and press send.

Save important work to My Desk. The working editor and copy permission expire with the session. A saved approved snapshot remains. Private link audio has a separate 24-hour limit and is removed on review. Saved records have a 30-day inactivity window. Export or delete local records under **Settings**. Protect backups separately. This is a single-installation pilot without institutional login, guaranteed mail delivery or automatic reminders.

## Reproduce

The [pickup and language checks](eval/visit.md) include a second set of 22 synthetic visit decisions and a restricted HTTPS rehearsal. See the [earlier office release](eval/closed-loop.md) for the original lifecycle and backup tests. The [previous acceptance report](eval/final-acceptance.md) includes the earlier backup drill. The [older release results](eval/office-release.md) and [live pilot failures](eval/integrated-pilot.md) remain available.

```sh
uv run --offline ruff check --isolated app eval tests scripts
uv run --offline coverage run --branch --source=app -m pytest -q
uv run --offline coverage report -m
uv run --offline python -m eval.run --offline
uv run --offline python -m eval.workflow_eval
uv run --offline python -m eval.reply_scope
node eval/pickup.mjs
node eval/pickup_acceptance.mjs
node eval/desk_questions.mjs
node eval/desk_transfer.mjs
node eval/visit_time.mjs
node eval/source_lookup.mjs
node --test tests/*.test.mjs
python3 scripts/build_pages.py
python3 scripts/check_release.py --pages --history
```

Node 22+ is used for browser-module tests. Serve `dist` as the root to test the `/mudichachu/` path. For the optional YouTube player, set `youtubeURL` in [site/config.mjs](site/config.mjs) to the final captioned HTTPS watch or youtu.be URL. Both screen tours stay local. The optional player connects only when the visitor chooses to watch.

[Architecture](docs/ARCHITECTURE.md) · [Runbook and rollback](docs/RUNBOOK.md) · [Status](docs/STATUS.md) · [Acceptance history](docs/ACCEPTANCE.md) · [Participant protocol](docs/FIELD-TRIAL.md) · [Demo guide](docs/SUBMISSION.md)

Designed and built by Srisudharsan Mukundan for the Sarvam AI Year-End Hackathon, Stop Procrastinating.
