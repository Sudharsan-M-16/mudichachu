# The office moved the counter

## Dashboard reconciliation

29 December 2026. According to the support response supplied by the owner, the English-to-Tamil dashboard project never started processing, produced no output and consumed zero credits. The earlier display of In Progress for four hours is preserved as a failed attempt. The project reference stays private. The local API rejection below is a separate attempt whose upstream cause and billing were not established.

Support recommended a fresh project. No new job is authorized. A five-second fictional English source has been checked locally. It tests only the change from Window 3 to Window 5. [API pricing](https://docs.sarvam.ai/creative/api/dubbing/faq) at ₹40 per source minute for one language with the editor off implies about ₹3.34 before tax. A dashboard countdown cannot establish account-specific API eligibility. No provider approval, playback, fluent review or successful dub is claimed.

## Recorded pilot · 28 December 2026

A five-second fictional English bulletin returned “Certificate pickup has moved from window 3 to window 5.” Saaras v4 took 417 ms in this one test. The separate Tamil dubbing pilot stopped at job creation. The local gateway returned 422. The upstream reason and billing are unknown. One creation attempt, zero uploads, starts, polls, exports or downloads. No retry and no Tamil output.

A student saved Window 3. A later bulletin says Window 5. The useful answer is a pause, both sources and one question to resolve before travelling.

## Try it without a key

1. Open the [certificate example](https://sudharsan-m-16.github.io/mudichachu/#pickup). Choose **Check what to bring**. Review the three lines and choose **Confirm and save**.
2. Choose **Check an office video → Play sample bulletin**. The sample animates the counter change. Use **Hear sample** for the original words if the browser offers a matching local voice. Replaying preserves edits and requires a new review. Open **Use a clip on this device** to preview a local MP4. A failed file choice keeps your own typed draft and clears approval. You can always type the full transcript.
3. Check the English against the original and choose **Compare with my checklist**. Open **Check pickup**. The task pauses even if the bag was ready. Refreshing the browser preserves this decision.
4. Choose **Compare update**. Review the old instruction, the new English and any reviewed caption. Check the date, hours, documents and applicability with the office. If unsure, use the suggested question. A shared ticket can open an editable draft.
5. If the change is confirmed, select **Use Window 5**. Check the bag again. The original ID and the conditional proxy slip remain separate. Confirm actual collection yourself. A saved check expires each day and hours still apply.

## Try it with two local accounts

The [Window change tour](https://sudharsan-m-16.github.io/mudichachu/#window-tour) shows cropped screens from the local exchange. The separate office check is part of the fictional scenario. No message is sent from the question preview.

Use the [private setup](RUNBOOK.md#two-local-accounts) and fictional data. Staff mark the submitted certificate request as seen, set the decision to resolved, and insert a dated pickup instruction with an original student ID. The student reviews the reply and saves the checklist. Staff refresh the inbox and select **Add a pickup video** on that same request. Use a short, consented English MP4 or type the words. Compare an existing Tamil dub on the same screen if available. The staff member shares only the reviewed text with that student. Open or refresh the student desk to retrieve the correction. An already open view has no background subscription. Refresh before leaving.

For a repeatable local HTTPS exercise with disposable accounts and a pinned certificate, run `uv run --offline python -m scripts.browser_accounts --https --scenario announcement --chromium /path/to/chrome` with Playwright CLI installed. It uses a fixed fictional date and typed words. The [script](../tests/browser-announcement.js) tries a mismatched Tamil number before continuing in English.

## Evidence and recovery

- A personal transcript, office simulation and assigned office stay distinct. A student can record a private transcript without claiming a staff identity. The shared ticket carries office wording only. Video, voice, private bag checks and the student's decision stay out of the office queue.
- A pending change blocks packing, waiting and completion. Store at most eight updates on one request. Each one needs its own decision. A student who has verified an update is unrelated can explicitly set it aside. The paper trail survives both decisions.
- The English matcher accepts a complete sentence such as “Certificate pickup has moved from Window 3 to Window 5.” Window numbers in this sentence may be digits or the English words one through twelve. Comparison uses numbers and retains the original words. It checks a single dated pickup line with the same starting window. Conditions, negation, multiple locations, missing context and a different starting window require clarification. No free-form location inference or machine validation of document validity is claimed.
- A correction changes the displayed window for that source only. Original lines and history survive. A changed action reopens, and the old bag check expires. Conflicting sources, dates outside the request, closed hours and outstanding documents can still prevent a ready result.
- The caption check converts these spoken window labels to numbers for comparison, checks digit groups in order and rejects hidden formatting or restricted codes. The operator must report a fluent review before sharing a Tamil caption. That declaration is a human responsibility. The software cannot establish meaning or pronunciation. Device speech uses only a matching installed voice.

## Content Studio pilot

**Off by default. No live dub has been verified.** The [isolated operator entry](../scripts/dubbing_pilot.py) and [transport](../app/dubbing.py) are separate from normal startup. They cannot run on Pages or the HTTPS deployment. The authenticated loopback pilot accepts one short, owner-approved fictional English clip for one exact staff handle, ticket revision and human transcript. The student receives reviewed text only. No staff voice is cloned.

The operator checks the permission and the full clip before binding it. A local ffprobe check requires one audio and one video track, each 1–8 seconds, and at most 1,000,000 bytes. The app checks the exact file digest at upload. A mismatched file or changed revision cannot start a job. The operator must have a separate promotional-only approval, no automatic recharge and an existing unblocked base ledger. No general live mode is needed. Leave it off unless authorized.

With that authorization, use an isolated private installation and the operator's protected environment. Set `MUDICHACHU_MODE=offline`, `MUDICHACHU_WORKSPACE=accounts`, `MUDICHACHU_PILOT=1`, `GRANT_CONFIRMED=yes`, `MUDICHACHU_DUB_GRANT=one-pickup-ta` and the private `MUDICHACHU_DB`. Use `uv run --offline python -m scripts.dubbing_pilot --help` for the local file, transcript and ticket arguments. The internal ID and revision are in the signed-in officer's own ticket response. Do not publish these. Initialization exclusively creates a separate 15-minute ledger. Only the isolated server process needs the provider key. Run `uv run --offline uvicorn scripts.dubbing_pilot:application --factory --host 127.0.0.1 --port 8000 --no-access-log` on the configured loopback origin. Do not expose it through a tunnel or enable HTTP debug logging. Stop the process when the check is over. Do not reset or recreate consumed ledgers.

| Limit per approval | Bound |
|---|---|
| [Create](https://docs.sarvam.ai/api-reference/creative-agents-dubbing/create-dub) | One POST to `/dubbing/jobs`, `en-IN` to `ta-IN`, `ishita` preset, one speaker, cloning and editor flow explicitly false, watermark retained |
| Upload and [start](https://docs.sarvam.ai/api-reference/creative-agents-dubbing/start-dub) | One signed PUT for that job, one start POST. Abort before upload if the response fails to confirm cloning is off |
| Processing and [exports](https://docs.sarvam.ai/api-reference/creative-agents-dubbing/export-status) | Up to four progress reads and two export reads. Require complete, current Tamil video and SRT. No retry after errors |
| Downloads | One video up to 2 MB and one subtitle file up to 8,192 bytes. Only the documented same-host signed paths, no redirects, no API key on signed requests. An unfamiliar storage host stops the pilot |
| Grant | Up to 11 individual requests. Count each attempt before dispatch. [API pricing](https://docs.sarvam.ai/creative/api/dubbing/faq) at ₹40 per source minute per language puts eight seconds below ₹5.34 before tax. Verify actual credits and pricing before authorizing |

A provider may retain or bill for a job that has already started even if the local session ends or a later check fails. Closing the UI cannot revoke processing already submitted. No live storage or deletion guarantee is assumed. If the job stops, use the reviewed English or manually review a permitted existing dub. Do not repeat the request. Only fictional materials belong in this pilot.

Tests use [mocked HTTP](../tests/test_dubbing.py) and [real local authorization](../tests/test_announcement.py). Matching the published contract leaves account access, supported export host, latency, real billing, translation and speech quality open.
