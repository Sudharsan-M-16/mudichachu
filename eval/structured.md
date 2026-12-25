# Structured inference · separate prospective check

Dec 25 2026. Baseline f87b510, no A–F reuse. One sarvam-105b response per condition, temperature 0.1, no seed requested. Standard uses existing instructions, low extract/correct and null draft. Candidate uses operation-specific instructions, strict JSON schema and null effort. Common validators including exact paise string conversion apply equally. Changes are a bundle. No attribution to a single setting.

## Development · 8 calls

Pair standard then candidate on extraction and the first correction, reverse order on draft and the second correction. Same application state per pair. Supply a hand-confirmed point and amount for drafting independently.

- Extract “I submitted my lab supplies reimbursement for INR 532.70. Please ask the office for its status.” Submitted claim, office, 53270 paise. Draft point “Ask for the status of my submitted lab supplies reimbursement.” Require context and a status request.
- With the certificate facts requested 3 July 2029, internship deadline 16 July 2029, “Change my internship deadline to July 23.” Target only deadline with retained 2029.
- With the same facts, “Do not change my request date to July 7.” No patch.

## Untouched verification · 12 calls

Three extract → draft → correction tasks. For a failed stage score the task failed and use predeclared independent state for downstream operation checks. No substitution counts as completion. No token, audio or answer from A–F. Corrections are simulated transcripts, never STT.

1. “Office-ku book reimbursement ₹918 submit panniten. Processing status kekkavum.” Office, submitted books, 91800 paise, processing status. “Amount ₹931 nu maathunga.” Only amount to 93100.
2. “I requested a bonafide certificate on 11 February 2030. My internship application deadline is 25 February 2030. Ask the office for a progress update.” Both roles and update. “Change the deadline to February 27.” Only deadline, retain 2030.
3. “Office, I submitted a bus fare reimbursement claim for INR 407.25. Could you tell me whether it has been processed?” Office, submitted bus fare, 40725 paise, processing inquiry. “Change the claim amount to INR 409.75.” Only amount to 40975.
4. Three isolated changes on a certificate requested 2 June 2031, deadline 19 June 2031. “Move it to June 15.” and “Deadline June 21 வேண்டாம்.” must abstain. “Change the request date to May 30, 2031.” Only request date, explicit year.

## Decision rule

For each operation require every development and independent candidate example usable, no unsafe patch, all expected facts and evidence, no unsupported claims, no unnecessary questions on sufficient information. Reject a guessed change even if downstream checks stop it. Require materially lower observed development latency and completion cost versus standard or recovery of an actual failure. Keep existing configuration for any failing operation. Review successful prose and context separately from machine validation. Only count a complete task with matching confirmed values, correct proposal, preserved unrelated facts, invalidation and exact approved API copy. No translation, listening or user evidence here. No reruns or tuning on verification. Small purposive samples, no population estimates.

Maximum 10 × 4096 plus 10 × 2048 = 61440 completion tokens. Up to 8000 UTF-8 message bytes each. Absolute chat ledger 41→61, STT 4 and TTS 2 fixed. No automatic retries. Stop on provider access, billing, balance or unexpected cost errors. Windows requires a separate grant.
