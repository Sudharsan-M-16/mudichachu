# Can I go today? · 27 December 2026

A person asking whether to leave needs an answer and a reason. At `ab70537` the status reader displayed the question to ask the office when the hours were missing. The new dialog says **Not yet. Hours are missing.** The exact date and counter stay in the editable question.

## 28 December follow-up

After seeing the missed trip question, we added a small set of whole-question patterns. Repeating the same 25 cases answered 7/7 eligible questions, up from 6/7. Unsupported ready decisions stayed at 0/18. This is regression evidence. Fresh phrasing still needs independent evaluation.

## Failure record

These are fictional, author-written inputs. Each run compares text and task state. None measures speech recognition, independent comprehension or the quality of a deployed agent.

| Test | First run | After repair |
| --- | --- | --- |
| [24 development questions](desk_questions.mjs) | 16/24 expected outcomes. Seven false ready answers among 21 cases requiring a hold. One valid trip missed | 24/24 after restricting positive decisions to complete current-visit questions. Zero false ready among 21 |
| [25 further questions](desk_transfer.mjs) after the first repair | 5/7 eligible questions recognized. Zero false ready among 18. Withheld “Naan ippo office pogalama?” and “Would it be a waste of a trip?” | 6/7 after adding common Tanglish spellings. Still zero false ready among 18. The indirect question needs a shortcut or rephrasing |

The second set was frozen before its first run at SHA-256 `1f9f4072884d30d33c1b9f621e2ff2f23a5c023106ca5a2da168b49cd0224eb7`. Its rerun informed development. Neither result establishes a population error rate.

The first classifier matched collection keywords in questions about tomorrow, a different collector, document exceptions, other times, and whether a certificate had been produced. Now it only affirms the saved visit after a narrow match and a separate [readiness check](visit.md). A refusal to infer should leave the student a concrete question to try.

The separate [Voice Agent boundary](../docs/ASK-MY-DESK.md) returns a proposed question type. A simulated agent classified an indirect question about bus fare. That tests the review interface only. Before considering an expanded pilot, compare new indirect questions with the shortcuts and local phrase rules. Track first-pass topic matches, transcription mistakes, wrong suggestions accepted, recovery taps and time. Stop on any unauthorized operation, lost condition, provider error or suspected personal charge.

## Time before closing

[Twenty authored cases](visit_time.mjs) test how to answer a new question. Each uses a fictional counter, a clock in India time and a separately typed duration. The positive cases need an exact remaining margin. The other 15 must ask for information, warn or withhold a positive answer.

| Run | Exact outcomes | Positive answers when a hold or clarification was required |
|---|---:|---:|
| Before the feature, `00f263b` | 3/20 | 1/15 |
| After the change | 20/20 | 0/15 |

The baseline matched three clarification cases. It had no duration field. Some prompts fell back to dates or clarification. The existing “Can I go today?” said ready at 12:59:35 PM for a 1 PM close. The shared check now warns when less than a whole minute remains. The new comparison counts from the later of opening and the current time. An exact tie gets a warning and draft.

These are development examples for deterministic logic. The before and after counts include availability of a new feature. They say nothing about reductions in missed pickups or model accuracy. The [browser exercise](../tests/browser-visit-time.js) also checks that Hindi and Tamil estimates stay with the matching controls. Actual comprehension and pronunciation need human review.

## Reproduce

```sh
node eval/desk_questions.mjs
node eval/desk_transfer.mjs
node eval/visit_time.mjs
node --test tests/desk-answer.test.mjs tests/pickup.test.mjs
uv run --offline pytest -q tests/test_voice_agent.py tests/test_dubbing.py
```

For the optional transport alone, run `uv sync --locked --extra voice-agent --no-build` in a disposable checkout, then `uv run --offline --extra voice-agent pytest -q tests/optional_voice_socket.py`. The local socket accepts a single test turn. A second endpoint returns a redirect. The client must stop after that response. No external requests are used in the test.

For browser evidence, run [the account harness](../scripts/browser_accounts.py) with `--scenario announcement --https` and then `--scenario voice-question` on loopback. The former fixes the packing clock and both browsers to one fictional January morning and deliberately offsets one device by 25 minutes. The latter uses an inaudible WAV and a deterministic test service. For the public path use [the installed-pack browser double](../tests/browser-ask-desk.js). Physical recognition, accent, pronunciation and accessibility testing remain separate [field work](../docs/FIELD-TRIAL.md).
