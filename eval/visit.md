# When is it worth going to the office?

27 December 2026 · Scripted checks with fictional data. No service calls or participant results in this evaluation.

[Try a pickup](https://sudharsan-m-16.github.io/mudichachu/#pickup) · [Check a notice](https://sudharsan-m-16.github.io/mudichachu/#staff) · [Run locally](../docs/RUNBOOK.md#restricted-https-rehearsal)

## Acceptance criteria

Only show **Ready for pickup** when the reviewed instructions establish an applicable, current window and location, the requester confirms the source and the applicable items are packed. A proxy requirement has to survive until someone says who collects. Leave the task open. If an answer is incomplete, preserve the wording and give the student a way to ask. Never let an office promise act as approval.

## Results

| Exercise | Observed outcome | Limit |
|---|---|---|
| [12 development examples](pickup-cases.json) | A simple mention of collection got 3/12 right and would send nine people too early. The visit rules got 12/12 right, with two ready and ten waits. | A deliberately weak word-match baseline |
| [22 separate cases](pickup-acceptance.json) | All six supported trips matched the expected place and hours. All 16 other trips were withheld. | Independently authored synthetic examples frozen against `c05ec04`. No participant or language-quality inference |
| [16 response decisions](reply_scope.py) | 6/16 expected decisions at `6b2668d`. After changes, four clarifications, six withheld suggestions and six retained responses matched 16/16. | Simulated model output used in development |
| [Older workflow](workflow_eval.py) | The first clean run at `21eefbd` dropped to 10/11. The stricter time guard withheld a Tamil arrival phrase missing PM. After a narrow repair, 11/11 evidence and 3/3 notice cases passed. | Deterministic recovery. The original model output did not improve |
| [Browser translation fixture](../tests/browser-reading.js) | A dropped document triggers comparison with the original. The Hindi clock remains protected. Telugu needs review. | Mock transport |
| [Reply preview and save](../tests/browser-proposals.js) | A missing 4 PM stays withheld. A standalone 9:45 AM arrival with a matching numeral gets an explicitly labelled fixed Tamil phrase, visible both before and after saving. | Adjacent conditions, wrong digits, a competing day period or a second instruction prevent this repair |

The visit sets are checksum-locked. Read the cases before interpreting these numbers. The rules recognize specific complete English collection sentences and item lists. They cannot determine whether an institution is open, a document is authentic, a translation is idiomatic or a user actually went.

## Real UI, fictional office

- [Two local accounts](../tests/browser-pickup.js) used a fixed test clock on 7 January 2027. An office marked a future update resolved and saw a warning. A request for a security code could not be shared. On a missing-hours reply, the student reviewed an editable question, asked the office, compared the revision and checked a conditional slip and original ID. The office finished first. The student confirmed completion separately.
- [Public sample](../tests/browser-pickup-sample.js) exercised 1440, 768, 390 and 320 CSS pixels. Discard did not create a task. The example required an explicit save, a proxy slip depended on the collector and a closed window or changed desk removed stale readiness. [Notice review](../tests/browser-staff-check.js) exercised the same four widths, keyboard review, exact original and fixed guides, stale approval, local file export and inert markup. Neither sample needed a provider.
- Axe-core 4.14.1 reported no violations across five account pickup states, twelve sample pickup states and eight notice review states. This covers automated rules on those views only. Keyboard, screen reader and real phone trials still matter.
- Chromium on loopback with cache disabled, 4× CPU slowdown, 150 ms latency and 200 KB/s throughput at 390 px returned LCP 988, 988 and 964 ms. The ready signal took 3391, 3382 and 3375 ms. Layout shift was about 0.012 each time. These measures describe a local emulation.
- Restricted HTTPS used the [temporary harness](../scripts/browser_accounts.py). Student, staff and guest contexts were isolated. Checked one-use reply, stale view, expiry, consent, cookie flags, safe error headers and replay refusal. A withdrawn link cannot claw back information already read. Separately, a non-root container survived restart and restored a disposable backup with replacement keys. No internet-facing backend or second physical device was involved.

## Reproduce

Start with the [locked local setup](../README.md#try-it-locally) and the [checks](../README.md#reproduce). Run the [account scenarios](../docs/RUNBOOK.md#restricted-https-rehearsal) separately. Open a freshly built Pages copy in Playwright CLI and use the linked browser scripts in clean profiles. For the two fixture scripts use only the disposable [reading app](../tests/reading_app.py), with the origin matched to that loopback process.

See the [previous release](closed-loop.md), [paired speech observations](staff-reply.md) and [original live failures](integrated-pilot.md). Those results stand. A fluent review and [independent user trials](../docs/FIELD-TRIAL.md) are still outstanding.
