# Release acceptance · 26 December 2026

[Try the public example](https://sudharsan-m-16.github.io/mudichachu/#experience) · [Compare the dates](https://sudharsan-m-16.github.io/mudichachu/#deadlines) · [Capability boundaries](../docs/CAPABILITIES.md) · [Earlier live run](integrated-pilot.md) · [Previous release](office-release.md)

**Scope** — The release checks here used fictional data and zero new Sarvam requests. Browser roles were scripted. There were no new participants. Results below describe the exercised paths. They do not estimate population accuracy.

## What the user can check

| Case | Observation | Remaining uncertainty |
|---|---|---|
| Deadline comparison | An incoming link opens both sources without saving a choice. Keyboard selection, return visits and reloading a saved copy preserved the original request date and a single desk entry. Tested from 320 to 1440 px | Browser-local fictional data |
| Original and translation disagree | The local reader keeps the source visible. In a simulated response with missing terms the suggestion required disclosure. A lost number in a Tamil reply summary suppressed the summary and kept the validated source steps for review. The earlier open step survived | An intact date and keywords cannot prove semantic equivalence |
| Protected wording | Regression cases included compound negatives, counts in English words, masked names, a missing time and an unsupported source script. Ambiguous input was withheld or returned for review | Only the tested grammar and cues are covered |
| Arriving at the office | A saved task offered the remaining checklist and matching word hints. All ten phrase cards fit seven Chromium widths. Vocabulary probes used three widths. Completed steps dropped out. Export retained the original instructions | Fixed text and a limited vocabulary need fluent review |
| When to return | English, Tamil and Hindi examples reached a proposed date, explicit save, reload, reschedule and cancel. The examples `९ जनवरी २०२७` and `௯ ஜனவரி ௨௦௨௭` mapped to 9 January. Review offered 8 January. Mixed digits and withdrawn dates had rejection tests | A calendar file still needs manual import |
| Sound check | Synthetic sound, quiet input, denied and late permission, playback and discard ran at 320, 390 and 1440 px in a loopback browser. No POST. A separate simulated transport exercised silent file preview and correction | No current physical microphone, speaker or natural speech score |
| Identity and recovery | Separate Chromium contexts exercised the student, assigned staff, private task isolation, ticket response, checklist and sign-out. Another test reloaded saved work after a server restart. A local non-root container retained its volume and restored a private backup with replacement credentials | No institution, public backend or external message delivery was involved |
| Startup failure | A delayed capabilities response kept controls hidden until the mode was known. A forced 503 recovered to a usable desk. Keyboard and page-fit checks covered narrow displays and enlarged text | Device and assistive-technology testing remain open |

## Regressions and controls

A clean local clone with the locked environment ran **240 Python tests** with one Starlette test-client deprecation warning and **24 Node tests**. Branch and statement coverage for `app` was **94%**. Ruff, browser module syntax checks, release path checks, Git blob pattern scans and the Pages asset allowlist passed. A focused security selection of 67 Python tests overlaps the full suite. No penetration test was performed. The release checks inspect known secret patterns and paths. They cannot detect every secret.

- The five controlled mail cases included a correct certificate, a planted swap, reordered facts, a correct reimbursement and an altered amount. Both swapped roles and the changed amount were flagged. All five expected decisions matched.
- The synthetic workflow set classified 11/11 evidence cases. A substring baseline accepted eight bad excerpts. The stricter matcher accepted none of those eight. Three notice cases matched expectations. Translation and advisory operations in this set used fixtures.
- The release keeps the original [3/6 assisted result](report.md), historical planner 422 and the [two failed live reply probes and translation loss](integrated-pilot.md). Subsequent regression fixes have offline evidence only.
- Two older browser scripts initially failed. One targeted an ambiguous field and expected a summary that had lost 4 PM. The other expected upload controls in device-only mode. The corrected scripts explicitly check the withheld summary, unresolved steps, and zero uploads on a mock transport.

## Browser checks

Start with [setup and offline suite](../README.md#reproduce). Use separate temporary profiles and a disposable database. Keep provider and deployment variables absent. Playwright CLI and a local Chromium are required.

```sh
uv run --offline python -m scripts.browser_accounts
MUDICHACHU_MODE=offline uv run --offline uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

While the local server runs, open each check in a fresh Playwright CLI profile and close it at the end. Inspect the returned result and browser errors. For example, in a second terminal run

```sh
playwright-cli -s=release open http://127.0.0.1:8000/
playwright-cli -s=release run-code --filename tests/browser-sound-check.js
playwright-cli -s=release close
```

| Target | Checks under [tests](../tests/) |
|---|---|
| Personal offline server | `browser-access.js`, `browser-startup.js`, `browser-sound-check.js`, `browser-notice-tasks.js`, `browser-reply-date.js` |
| Replace `app.main:app` with `reading_app:app --app-dir tests` | `browser-reading.js` and `browser-proposals.js` with simulated provider responses |
| Replace it with `voice_app:app --app-dir tests` | `preview.js` and `browser-voice.js` with silent audio and simulated transport |
| Serve built `dist` at loopback and open `/mudichachu/` | `browser-deadlines.js`, `browser-pages.js`, `browser-tour.js`, `browser-office.js`, `browser-visit.js`, `browser-reply-date.js` and `browser-performance.js` |

Stop each server before switching targets. The [operator guide](../docs/RUNBOOK.md) covers the isolated account and storage exercises. The [field protocol](../docs/FIELD-TRIAL.md) covers the outstanding human checks.

## Local measurements

In Chromium on loopback, the personal startup probe observed 46–65 ms across five widths in two runs. The largest observed layout-shift sum was 0.0187. A separate 450 ms inspection saw up to 0.0199. These are short, environment-dependent observations. Earlier delayed loading had produced a shift near 0.405 at 390 px. Mode discovery now precedes revealing the form. [Performance probe](../tests/browser-performance.js) measures the separate static site with cold browser contexts. On loopback the new deadline release showed 56 ms largest contentful paint at 1440 px and 888 ms median at 390 px across three cold runs (4× CPU slowdown, 150 ms latency, 200 kB/s down). Layout shift was 0.004 and 0.012 respectively. No Lighthouse score or WCAG conformance claim is inferred.
