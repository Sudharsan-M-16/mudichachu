# Owner-operated live pilot

The existing [V5 conversation](COMPETITION.md#live-boundaries) is paused. Its one-use allowance does not cover any other service. The earlier one-question prototype and the [dubbing creation path](PICKUP-UPDATES.md) stay disabled.

**Previous model pilots are closed.** The [staff speech comparison](../eval/staff-reply.md) used its two speech attempts and one reply analysis. The [26 December pilot](../eval/integrated-pilot.md) completed one scripted journey and separate probes. Earlier windows are historical. The public website and Docker drill do not need an API key.

## One browser conversation

The [billing guide](https://docs.sarvam.ai/api/platform/billing) describes one prepaid balance across workspaces. A balance alone cannot show which promotional conditions apply to a particular attempt. Keep automatic recharge off and confirm zero personal charges before binding a test. The phone-free grant covers one signing request, one socket, 42 seconds in the app, at most 35 seconds of microphone input and a single ₹3.50 pre-tax minute. No retries, separate model calls or telephony. A separate [dub plan](PICKUP-UPDATES.md#replacement-preflight) has no spending authority.

Both pilot transports check their expected destinations and [validate the signed query](../app/provider.py) without logging or re-encoding it. Unexpected hosts, ambiguous field names, malformed escapes, control characters and echoes of the application credential stop the connection. Never request a signature to discover a hostname.

The existing Mudichachu Live V5 starts in Tamil and supports English. Management readback confirmed Nila, interruption support and a 60-second maximum. V6 is a draft. Keep V5 unchanged. The owner checked recording, playback and discard in Windows and Android Chrome. The actual conversation remains paused.

The [Web SDK](https://docs.sarvam.ai/voice-agents/deploy/sdks/web) obtains a signed connection when starting. The [published SDK package](https://www.npmjs.com/package/@sarvam/voice-agents-sdk/v/0.0.42) reads the address from the signing response. Its `dist/modules/socket-manager.js` supplies no fixed browser destination. The [server](../app/voice_agent.py) requires the exact unsigned WSS host and path before reserving the attempt. Ask Sarvam which host and path apply to browser voice sessions in this workspace. A signed URL grants access. Keep it out of chat, tickets, source and logs.

Use the original private operator checkout and an isolated process. Pass the named check to `python -m scripts.conversation_pilot` with the pinned `voice-agent` extra installed. The three checks below cannot start a conversation. None confirms remote API permissions.

| [Pilot command](../scripts/conversation_pilot.py) | What it checks |
| --- | --- |
| `check-sdk` | Hashes of the local SDK 0.0.42 archive and its browser audio module |
| `check-local` | Offline mode, pinned transport, original counters, unused grant and a private single-assignment credential file. Keep the project key out of the process. The operator file lives in a private configuration directory with mode 0600 on the file. Never source it in a shell. |
| `check-target` | Syntax of private deployment settings without reading the credential or issuing a grant. Set `MUDICHACHU_AGENT_ORG`, `MUDICHACHU_AGENT_WORKSPACE`, `MUDICHACHU_AGENT_APP`, `MUDICHACHU_AGENT_VERSION` (5) and `MUDICHACHU_AGENT_ENDPOINT` privately. Set `MUDICHACHU_AGENT_POLICY` to `committed-v5-reviewed-60s-no-external-actions` only after reviewing that configuration. |

The V5 policy allows built-in knowledge lookup, language switching, voicemail handling and ending a conversation. Transfer is disabled. No external action is authorized. Seven initial values cover a generic student, request type and status, document instructions, next step and two summaries. The [task projection](../app/live_voice.py) rejects unrecognized instructions, stale revisions and unreviewed changes. A reported outcome cannot change a task.

For a provider-free rehearsal, use a checkout with the verified private SDK archive and a local Chromium executable. The two profiles submit a fictional request, review the office reply, change Window 3 to Window 5 and check consent and cancellation with a simulated provider.

```sh
uv run --offline --extra voice-agent python -m scripts.browser_accounts --scenario conversation --reviewed-pickup --chromium "$CHROMIUM"
```

For the single live attempt, confirm the [funding and time limits](COMPETITION.md#live-boundaries) and the participant's presence first. Only then may the operator bind the exact fictional revision for 15 minutes. In **Ask my desk** review the seven fields before consenting. Ask about the new counter and whether a sister can collect. Stop if the answer invents permission or omits the original ID or conditional letter. Keep the local timing receipt, participant observations and provider usage separately. Never repeat an attempt automatically or replace an existing ledger.

### What still blocks the browser test

The isolated local checks found the dedicated credential and the unused allowance. They did not authenticate remotely. The browser SDK package and the public guide supply no fixed socket address. The HTTPS signer and the streaming destination serve different purposes. Do not infer one from the other or send a discovery request.

Ask Sarvam for the exact unsigned browser `wss://host/path` without parameters and written confirmation that the workspace can cover one [₹3.50 pre-tax minute](https://docs.sarvam.ai/voice-agents/pricing) including applicable tax entirely with eligible promotional credit. Check the [terms for free credits](https://www.sarvam.ai/terms-of-service) and current funds before binding. No signature, token, credential or private receipt belongs in a support message. A verified destination, coverage and the operator's physical session are all required. Preserve the unused allowance on any uncertainty.

## A future evaluation

1. Freeze fictional inputs and expected outcomes before opening a new window. Include script, language, quote, semantic role, forbidden claims, time limits and manual recovery budget. Exclude personal recordings and real notices.
2. Confirm the operator's promotional balance, disabled paid recharge, [pricing](https://docs.sarvam.ai/api/getting-started/pricing), [limits](https://docs.sarvam.ai/api/getting-started/rate-limits) and consent to the specific data being shared. Obtain explicit authorization for a cumulative cap per operation, including failures, status reads and result retrieval. No free retries are assumed.
3. Keep the original operator checkout and its private counters. Never copy a public clone over the pilot installation. Missing or damaged counters after prior use require reconciliation. Never initialize a second set to reopen capacity. A separate database or restart does not create a new budget.
4. Use one trusted Linux process on loopback. Supply the service credential to the server through a private environment, never in a browser, command line argument, screenshot, workflow, Docker image or public file. Use offline mode until all checks pass.
5. Only for that newly approved run, the [provider](../app/provider.py) requires `MUDICHACHU_MODE=live`, `MUDICHACHU_PILOT=1`, `GRANT_CONFIRMED=yes` and the server variable `SARVAM_API_KEY`. The development continuation additionally requires `MUDICHACHU_CONTINUATION=development` and `MUDICHACHU_DEV_CEILING` as three colon-separated cumulative speech, chat and synthesis limits. Extension operations use a separate `MUDICHACHU_EXT_CEILING` tuple for pages, translations and Prism. A document job has at most eight status reads and one result read. A fresh authorization must include the reading allowance. Keep all files private.
6. Start only the local app as described in the [runbook](RUNBOOK.md), replacing the offline setting for that authorized session. Check the mode before sharing any content. The `uv --offline` flag affects package resolution only. It cannot prevent an enabled app from communicating with Sarvam.
7. Stop on exhaustion, unexpected cost, authentication or billing errors, unexpected data transfer or a rate-limit response. No automatic paid retry. The operation is charged against the allowance before dispatch. A transport timeout is still an attempt. A local 422 can follow a successful provider response.
8. End the server session, remove live configuration and confirm offline health before returning the machine. Retain counters. Record aggregate latency, attempt counts, token counts when reported, checks, failures and intervention type separately. Publish only reviewed summaries.

## Optional staff dictation

A separate cumulative limit, `MUDICHACHU_DICTATE_CEILING`, enables the pinned [Dictate clip service](https://docs.sarvam.ai/api-reference/dictate/clip) for authenticated staff. Leave it unset by default. For a site that has **never** used this service, only an authorized operator can initialize its separate sidecar with `app.provider.start_dictation` in the granted development context. It uses exclusive creation. Do not initialize on restart, after a missing file or to extend a grant. Back up and restore all counters together. A consumed, absent or invalid allowance disables the choice.

Choose a seen ticket, make a private preview of at most 20 seconds, choose the spoken language, then select Saaras or Dictate and confirm clip sharing. Changing clip, language or service invalidates consent. Compare the transcript with the audio. Formatting is optional and withheld on degraded responses or word changes. Review the editable reply and destination before sharing. The requester can separately consent to analysis. No service is called by opening an inbox or a Reply Link.

## What to measure next

Assess new cases rather than repeating successful ones. Prioritize a natural Tanglish spoken correction, an ambiguous reply, a condition with negative wording and a fluent reader's comparison of the source and translated requirements. Device and human observations belong in the [field trial](FIELD-TRIAL.md). No external delivery is required for these checks.

## Controls and limits

The server uses a file lock and atomic replacement for cumulative attempt counters. The gate covers request types and allowlisted endpoints, including asynchronous document reads. Responses have size and time limits. Diagnostic samples omit input text, tokens used for access, prompts and raw response bodies. A confirmed correction or edit requires a new review. Advisory inference cannot grant approval. Per-operation ceilings do not enforce a rupee balance. Keep the financial check external and never enable paid recharge.

Refer to the [capability table](CAPABILITIES.md) for data paths, model identifiers and the distinction between structural checks and a fluent-language review.
## Isolated source comparison

The [completed search exercise](../eval/source-search.md) used a separate cumulative search counter. Its four attempts have been consumed. Preserve all ledgers, including the search sidecar, across restarts and backups. Never reset or replace a live ledger. The test grant cannot enable speech, chat, translation or uploads.

Under separate written authorization only, the gateway expects the existing live pilot controls, `MUDICHACHU_CONTINUATION=source-search` and an absolute `MUDICHACHU_SEARCH_CEILING` between 1 and 4. An operator initializes a *new* grant on a fresh installation once with `start_search` in [provider.py](../app/provider.py). Creation fails when the ledger exists. The app never creates a grant from a request. The only remote action is `POST /v2/embeddings` with the pinned model. The application ceiling is 4 KiB of JSON, one question and 2–12 lines. The controlled run used a stricter four-input batch and a 512-byte limit. Counters reserve before dispatch, with no retries. Keep the [current pricing](https://docs.sarvam.ai/api/getting-started/pricing), balance and recharge settings under operator review.

The local fallback remains available at zero provider use. Search ranks text for human inspection. A match can be wrong, a notice can be stale and an explanation can miss a condition. Review both the highlighted text and the surrounding lines.
