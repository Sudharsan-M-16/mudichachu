# Office workflow release evidence · 26 December 2026

[Live pilot](integrated-pilot.md) · [Capabilities](../docs/CAPABILITIES.md) · [Operator guide](../docs/RUNBOOK.md) · [Historical tests](day2.md)

**What changed.** A single local installation now supports assigned student and staff roles. A conflicting notice requires review, an approved request becomes an immutable office copy, and a reply can leave the student with a checklist even after the office considers the request resolved.

## Release checks

A fresh local clone of `911b35e` used Python 3.12, locked dependencies, Node 24, a disposable database and no service credentials. Tests ran through actual HTTP routes or controlled transports where noted. Reproduction commands are in the [README](../README.md#reproduce).

| Check | Observation |
|---|---|
| Python | 234 passed. The Starlette test client emitted one httpx deprecation warning |
| Coverage | 94% combined across `app`. 2,560 statements, 122 missed. 824 branches, 76 partial. Includes neither browser code nor independent human evidence |
| JavaScript | 21 passed. Syntax checks covered local, shared, site and browser test modules |
| Controlled email checks | 5/5. Original, exchanged date roles, reordered intact lines, original claim, altered amount |
| [Synthetic workflow harness](workflow_eval.py) | 11/11 evidence labels, 3/3 notice comparisons. Substring matching accepted eight invalid spans. The stricter check accepted none of those eight. Placeholder and advisory fixtures passed |
| Accounts | Separate desktop and mobile Chromium contexts. Conflict choice, explicit sharing, restricted office queue, reply acceptance, completion, sign-out in another tab and second-student isolation passed |
| Storage and concurrency | Stale student and staff writes, cross-unit access, key revocation during a request, unauthenticated commands, concurrent writes and restart recovery exercised by [account tests](../tests/test_accounts.py) and [task tests](../tests/test_tasks.py) |
| Recovery | Docker with non-root user, disposable private volumes, restart and an integrity-checked snapshot. Original credentials failed on the recovery volume. Replacement credentials recovered the correct task and a separate empty desk |
| Credential checks | The index, reachable Git blobs and 48 built assets passed [path and pattern checks](../scripts/check_release.py). The public artifact is allowlisted. These checks cannot rule out unknown secret formats |
| Dependency snapshot | Checked 26 pinned registry package versions against their PyPI release metadata. No listed advisories returned. This excludes the container base OS and is not a comprehensive vulnerability assessment |

## Browser and interaction evidence

- [Pages](../tests/browser-pages.js) exercised seven widths from 320 to 1440 px, a date correction with year retention, approval, reset, clipboard, downloads, history and conflicts. [Office](../tests/browser-office.js) covered reload, completion and reopening. [Keyboard](../tests/browser-desk-focus.js) checked focus continuity across checklist redraws. [Tour](../tests/browser-tour.js) checked six actual local screens, pause and keyboard navigation without API requests. The configured YouTube path used an intercepted test player, never a real video ID.
- [Counter cards](../tests/browser-visit.js) rendered ten script variants at seven widths with role-bound dates, keyboard exit, focus restoration and minimized download. [Reply reminders](../tests/browser-reply-date.js) passed on Pages and local FastAPI. A scripted clock kept the fixture date in the future. No date was committed before review. The event UID survived reload, rescheduling incremented the sequence and cancellation removed the download.
- Automated axe checks reported zero violations in 20 local account captures and five sample states during development. The reviewer inspected screenshots manually, including signed-in office, notice conflict, checklist and narrow layouts. These checks do not establish WCAG compliance, screen-reader usability or physical mobile behavior.
- [Measurement script](../tests/browser-performance.js) ran against the local static build in cold Chromium contexts with caching disabled. Desktop at 1440 px without throttling observed LCP 60 ms and CLS 0.00583. Three 390 px runs used 4× CPU slowdown, 150 ms latency, 1.6 Mbps down and 0.75 Mbps up. LCP was 840, 852 and 848 ms, median 848 ms. CLS was 0.00431. The script observes through 1.8 s after load and font readiness. This is a laboratory sample rather than field performance or a Lighthouse score.

Run the offline two-role browser check on an installation with Playwright CLI and Chromium.

```sh
uv run --offline python -m scripts.browser_accounts --chromium /absolute/path/to/chrome
```

For Pages, serve `dist` locally. Open `http://127.0.0.1:8080/mudichachu/` in a fresh Playwright CLI context. Use `playwright-cli run-code --filename tests/browser-tour.js` and close the session with `playwright-cli close`. Use a fresh context for each stateful script. The application-level browser tests use fixture inputs. A local browser is not an independent participant.

## Failures and interpretation

One earlier role-browser invocation failed with a generic error after checklist download. A diagnostic run did not reproduce the failure. The harness now waits for the acknowledged state of each checkbox and reports a safe step label. The isolated role check and the clean-clone invocation passed. The original cause remains uncertain.

An earlier snapshot could restore previously revoked keys. A regression test demonstrated this. Copies now disable all account credentials without modifying the source, and the container recovery drill requires reissue. Separately, saving a follow-up had incorrectly restarted the sent-message suppression period. Only a user-reported send now qualifies.

The historical planner 422, two failing reply probes, failed Tamil marker check, unscored translation and prior assisted 3/6 remain in the evidence. The new safeguards have offline regression coverage. They were not reissued to the provider. Independent participant count is zero. The [study protocol](../docs/FIELD-TRIAL.md) separates those results from scripted tests.

## Public check

The [first office release](https://github.com/Sudharsan-M-16/mudichachu/commit/2e0b7ee59144a84409aaaacde34a45852d35c085) passed [CI](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/51898694047) and [Pages publication](https://github.com/Sudharsan-M-16/mudichachu/actions/runs/51898694035). All 48 HTTPS assets matched the build byte for byte. The seven-width sample, six-screen tour, simulated office loop and reply reminder checks passed on the public URL. The same CDP measurement procedure observed desktop LCP 120 ms and mobile LCP 676, 668 and 680 ms with mobile CLS 0.00431. This is a small headless Chromium sample from one network location. No live backend was part of that deployment.
