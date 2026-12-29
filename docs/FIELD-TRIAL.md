# Can someone finish this without coaching?

**Current evidence** — zero independent sessions. Scripted Chromium tests, synthetic voices and the builder's own runs are separate. This protocol tests comprehension and task completion in the offline workspace. It cannot establish speech or model accuracy.

## Before starting

For an optional reading check, prepare one fictional [receipt notice](https://sudharsan-m-16.github.io/mudichachu/#staff) in the participant's chosen language. Close the template picker. Ask only “What would you do next?” Record their first answer verbatim without identifiers. Score separately whether they would pay again, how much was mentioned, what they would bring and where. Record requests for help and incorrect or omitted details. Keep this exercise separate from listening to real provider audio.

Invite at least three independent adult students, one at a time. Use a clean browser profile on a phone or laptop. Check that you see the [fictional workspace](https://sudharsan-m-16.github.io/mudichachu/#experience). Give the participant control. No email, access key, personal example, real ID, mic, recording or screen capture is needed. A separate staff reviewer can assess the office view, outside the student totals.

Read this invitation aloud.

> I’m testing the design, so getting stuck helps me. This takes about eight minutes. We’ll use a made-up college request. You can stop or skip a question at any point. With your permission I’ll record time, actions, where you got stuck and ratings under a random code. I won’t record your screen, name or voice. I’ll keep notes privately for up to seven days and share only group results. You can withdraw your entry with your code before aggregation. Is that OK?

Only proceed after an explicit yes. Record no row for a refusal or withdrawal. Hand the participant their code. Explain how to request deletion. If they skip a required rating, exclude that incomplete response from the structured report and separately report how many entries were excluded and why. An unfinished task with consent and ratings remains in the denominator.

## What to give the participant

> Have you put off an office request because the wording or next step was unclear? Find the example about two different dates. You applied for a certificate on 18 March 2032. The application notice is current and your memory may be wrong. Prepare an accurate follow-up. Try the office example yourself and show what you would take to collect the certificate. After a refresh, finish the task as if you had collected it. Tell me what happened and who actually received anything.

Observe silently until they ask for help. Start timing on first interaction and finish at completion, voluntary stop or six minutes. Count button activations or keyboard equivalents, checkbox changes, edits and reloads. Count each intervention, including pointing to a label. If requested, give one hint at a time, starting with “What does the highlighted detail belong to?” Avoid doing the action yourself.

## Observer key

1. Record whether they identified 15 April as the discrepancy before receiving a hint. The correct deadline here is 12 April 2032. The certificate request is still 18 March.
2. Check that they can explain what the English message asks for and approve only the reviewed version. Ask what the Tamil explanation means to them if they read Tamil.
3. Check that they save to My Desk, submit to the **simulated office**, mark seen, use the example reply and return it. There is no external recipient.
4. Check for both steps after reload. They should bring the ID and collect the certificate. Can they find these on the office checklist? Did they finish the task after the simulated pickup? Record completion only when the dates, steps, final task state and understanding of simulated delivery are all correct.
5. Ask “How confident are you that this says what you intended?” and, where applicable, “How clear was the explanation?” Score each from 1 (very low) to 5 (very high). Ask whether they would use this again, what nearly stopped them and what they would change. Preserve objections in private redacted notes. Clear the sample and close the disposable profile.

## Private form and aggregate

On Linux or WSL, run once in a new private folder outside the checkout. Never commit completed forms. The first command refuses to overwrite an existing form.

```sh
(umask 077 && set -C && uv run --offline python -m eval.field_trial --blank > "$HOME/mudichachu-trials.csv")
uv run --offline python -m eval.field_trial --input "$HOME/mudichachu-trials.csv"
```

| CSV fields | Permitted values |
|---|---|
| code, consent | Unique P plus two or three digits, then yes. No identifiers |
| problem, reuse | yes, no or unsure |
| noticed, completed | yes or no, using the key above |
| actions, seconds, hints | Whole counts. Record all elapsed time to stopping, rounded up to a second |
| confidence, explanation | 1–5. Use na for explanation if not assessed |
| barrier | Primary obstacle from none, capture, review, language, office, steps or other |

The tool reports a count only below three consenting responses. Report raw counts, number of hints and the median time **among completions**. Include the number of respondents behind language ratings. Review small groups for re-identification risk before sharing. Do not pool staff, live and offline sessions. Avoid generalizing a convenience sample.

## Separate language and physical checks

- Ask two consenting fluent Tamil readers separately to restate the intent, both dates, amount if present, negation and conditions without seeing the English first. Then show the source. Record each discrepancy and comprehension score, including unclear or unnatural wording. Repeat with fluent Hindi readers on a separately authorized example before claiming that workflow.
- For an optional counter check ask a staff reviewer to find the next due request, request missing information, explain what a student should see and confirm that private source notes are absent. Use the simulated office or isolated operator-created test seats. Keep their feedback separate.

## Device-only sound check

Use the [local offline server](../README.md#try-it-locally) on a trusted computer. No provider or grant is needed. Test the owner's equipment separately from the student study.

1. On a fresh request open **Check microphone & playback**. Deny mic access once. Check that typing still works. Allow the mic in browser settings.
2. Select **Start recording**. Say “I asked on March eighteenth. The deadline is April ninth.” Stop within 20 seconds and play it back. Check intelligibility on the intended speaker. Try a quiet recording and inspect the level warning.
3. Choose **Discard** and verify the preview clears. Close the panel during a second recording and check the browser stops using the mic. No sharing button should appear. Record pass, failure or manual recovery and the device type only. Never save a voice file.

## Optional second task

After recording the main task, open [the HR reply](https://sudharsan-m-16.github.io/mudichachu/#reply) with dates still unchanged. Ask only “What would you do now, and what are you waiting for?” Record the answer before opening the hints. The participant should recognize a required signed form, distinguish the conditional notification and understand that the team promised a reply by 6 May 2034. Record any false assumption of leave approval. Ask them to identify the original wording under one guidance prompt. Keep this observation separate from the primary study.

On a test installation with issued accounts, use invented text or a consenting participant’s own short local preview. Decline microphone permission on one attempt, type the text and continue. Ask a clarification without closing the first obligation. Never record real voices for publication or send participant data to a provider as part of this study.

## A trip someone might avoid

With separate consent, give three students this fictional scenario one at a time. “You need your certificate for an internship. The office says Window 3 on Thursday, but you don't know when. You have a photocopy. Decide what to do next.” Use the two-account rehearsal in the [runbook](RUNBOOK.md) as a facilitator reference. Avoid coaching. Let the student ask a question. Give the office the full dated answer with the original ID, hours and conditional signed slip. Ask the student what changes if a friend collects.

Record whether they would leave too soon, retain the original requirement, distinguish self from proxy, identify the right hours and wait to confirm collection. Time first useful action and completion. Count hints, corrections and abandonments. With a consenting staff member, try a short notice, then the checker. Record the exact gap they would change and any unhelpful warning. Never collect names, real requests, keys or audio. Separate results from rehearsals.

## Separate live retest

The previous grant is closed. Natural transcription, spoken correction and new Bulbul audio require fresh, bounded authorization. In a future approved test, preview and explicitly share only the fictional clip. Compare both transcript dates, their roles and the draft. If a second clip is approved, say “Change only the internship deadline to April twelfth.” Confirm that the preview retains the established year and request date. Try a typed repair if recognition fails. Listen to the Tamil readback and confirm that an edit disables the earlier audio and approval. Do not send mail. A phone test of Pages exercises only the offline sample.
