# Design review

[Signature](SIGNATURE.md) explains the current branch, the three approaches considered, the illustrated desk and the decisions to test. See the [desktop](screens/signature-desktop.webp), [phone](screens/signature-phone.webp) and [measured behavior](ACCEPTANCE.md#signature-review--28-december-utc).

## Earlier writing desk review

For the latest release, see the [browser observations](../eval/office-release.md#browser-and-interaction-evidence) and [screen tour](https://sudharsan-m-16.github.io/mudichachu/#demo). The checks below refer to the earlier writing desk.

|Viewport|Before|Request|Corrected email|
|---|---|---|---|
|Desktop|[1440](before-1440.png)|[1440](start-1440.png)|[1440](review-1440.png)|
|Phone|[390](before-390.png)|[390](start-390.png)|[390](review-390.png)|

The earlier phone header lost the Tamil name and the fixture limits were below the input. The new layout keeps the Tamil wordmark and mode visible. On desktop the request sits beside its instructions. Review puts the English message first in both reading and keyboard order, with evidence alongside on wide screens. Highlighted sentences link to source quotes. An edited draft hides approval, correction and readback until the new check. Live audio uses native controls with local preview, discard and explicit sharing. No simulated progress, external fonts or new UI dependencies. Impeccable flagged the warm palette and italic display. Kept warm paper from the brief, removed the italic headline treatment.

## Checks

Chromium via Playwright CLI, WSL loopback with Windows system font fallback, Dec 25. See [browser procedure](ACCEPTANCE.md). Keyboard Tab and Enter, visible focus, no horizontal document overflow, swapped-role warnings, retained-year correction, text-only fixture Tamil, exact copy, edit and stale invalidation passed at 320, 340, 390, 768, 1024 and 1440. The additional access script checked reduced-motion preference, empty input focus, stale review controls during editing, acknowledgment gating, and a 1,250-character unbroken addition at 200% root font size at all except 340. Mock denials and silent WAV preview passed separately. An early test read controls before editing completed. It now waits for the editor.

One clean local reload per width on application revision 4bc8bba. Load is navigation loadEventEnd. Shift sums buffered layout shifts without recent input through two frames after the mode appears. Interaction includes Playwright keyboard overhead through confirmation control visibility. These describe offline desktop browser emulation only.

|Width|Load ms|Early shift|Enter to fixture confirmation ms|
|---:|---:|---:|---:|
|320|19|0.00014|27|
|390|16|0.00011|26|
|768|17|0.00028|26|
|1024|16|0.00020|25|
|1440|19|0.00011|26|

A 320 px reload before deferring the desk until session initialization measured 0.246 early shift. Measurements are individual observations. Selected sRGB contrast ratios were 14.34 for ink on white, 5.89 for muted on paper, 8.02 for white on green, 7.63 for amber warning text, 5.47 for the focus outline on paper and 3.13 for input borders on white. Main buttons have a 46 CSS pixel minimum height. Checkboxes have surrounding clickable labels. Native audio targets and wrapped links were not independently measured. Screen-reader announcements, hardware audio, physical mobile browsers, full-page zoom, OS clipboard in Windows and formal WCAG conformance remain unverified.

## Dec 25 refinement · 1f34d86

|Fictional offline journey|Desktop|Mobile|
|---|---|---|
|Request|[1440](start-1440.png)|[390](start-390.png)|
|Compare evidence|[1440](confirm-1440.png)|[390](confirm-390.png)|
|Read the draft|[1440](draft-1440.png)|[390](draft-390.png)|
|Deliberately swapped roles|[1440](conflict-1440.png)|[390](conflict-390.png)|
|Review the typed correction|[1440](change-1440.png)|[390](change-390.png)|
|Check current Tamil text|[1440](readback-1440.png)|[390](readback-390.png)|
|Approved copy|[1440](review-1440.png)|[390](review-390.png)|

The request area now explains the languages, date and amount check, Tamil readback and approval. Live mode adds Tamil guidance and Sarvam sharing details. The evidence screen prevents removing every request, explains the disabled action and separates a pending change in amber from confirmed values. Old and new values, source wording and the retained year appear together. Keyboard focus moves to a new transcript or caption. Approval and copy stay separate.

The six-width run repeated the desktop and mobile journey. The additional five-width script observed load 16–18 ms, early shifts under 0.001 and fixture interaction 25–29 ms, one measurement per width under the conditions above. A separate browser run with mocked HTTP at 1440 and 390 tested nonempty upload, rejection of empty files, explicit consent, editable transcript, spoken correction semantics, audio loading and stale removal. Test WAVs were silent. No physical or linguistic claim. Warm paper retained intentionally.

## Dec 25 · recovery after speech failures

The live-mode transcript now offers up to twelve number shortcuts. Selecting one focuses the editable source and selects the literal span. The user decides whether to change it. These are simple digit matches, with no implied confidence or verification. An incomplete voice correction preserves the email, explains the failure and focuses a blank role selector for local typed repair. A new proposal and explicit acceptance are still required.

Chromium mock voice checks at 1440, 390 and 320 used silent uploads. Inspected the transcript on desktop and mobile, typed recovery at 320 and offline review on mobile. All three selected the literal day with Enter and returned focus to the transcript. Six uploads, one deliberately incomplete change and one typed recovery. Keep mock captures local because their mode badge exercises the live interface. The linked offline screenshots above were recaptured at 1440 and 390. Only the desktop start image differed in the comparison. No real user trial, hardware playback or certification.

One local sample per width in the five-size access script gave 17–19 ms load, 26–27 ms to fixture confirmation and summed early shifts below 0.001. No unexpected browser errors observed. Tests include keyboard focus, reduced motion and 200% root text on long content. The new caution uses #753e06 on #fff0d4. Visible color cues are paired with text.

## March acceptance follow-up

Live Clear and Revise now request confirmation, defaulting to Keep working. Escape preserves the request. After correction the original request is available separately under the current values. The superseded date was previously visible alongside the replacement. Audio generation now follows explicit caption review. Browser B used the fictional examples, with the corrected desktop and phone screenshots refreshed. The HTTP mock exercised the mixed-script correction, safe manual recovery and history disclosure. The Windows owner used the build before the disclosure and suffix fixes.
