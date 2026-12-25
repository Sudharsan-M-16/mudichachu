# Writing desk · browser review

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
