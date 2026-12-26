# Owner-operated live pilot

**Closed. No attempts remain authorized.** The [staff speech comparison](../eval/staff-reply.md) used its two speech attempts and one reply analysis. The [26 December pilot](../eval/integrated-pilot.md) completed one scripted journey and separate probes. Earlier windows are historical. The public website and Docker drill do not need an API key.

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
