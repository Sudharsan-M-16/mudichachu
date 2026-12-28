# A letter you can finish

[Open the local desk](../README.md#try-the-redesigned-desk) · [Desktop](screens/signature-desktop.webp) · [Phone](screens/signature-phone.webp) · [Evidence](ACCEPTANCE.md#signature-review--28-december-utc)

**The office says the certificate is ready. Is it worth making the trip?** The student still has to check the counter, bring the right documents and collect the certificate. Mudichachu keeps those decisions with the original request.

This review applies to `redesign/signature`. Use a clean browser profile, fictional details and the locally built site. The links to GitHub Pages elsewhere in the repository still describe the earlier public release.

## Try it without instructions

Ask someone with their consent to use the sample on an empty profile. Give them the following situation and leave the controls to them.

> You asked for a bonafide certificate last Friday. Your internship application closes tomorrow. You want to know whether your sister can collect the letter. Prepare a follow-up that you would feel comfortable sharing.

Watch the first choice. Can they find speech or typing, check both dates and understand if anything was sent? Record what happened, how much help they needed and any incorrect assumption. Keep personal details and recordings out of the repository.

<details>
<summary>Reviewer guide for the follow-up</summary>

1. Use **Use voice** or type the note. With a compatible installed speech pack, review the transcript before adding it. Otherwise play back a short recording locally and type. Close the panel to discard the audio.
2. Choose **Make a draft**. Look for the day of the request, the separate deadline and an unanswered question about the sister. Check the wording even when the local rules found a match.
3. Choose **Review message** and compare against the note. Edit and review again. Approval keeps a copy. **Submit to simulated office** is a second, explicit choice.
4. Return to **My tasks**. The saved task takes priority over the opening illustration. You can open the fictional staff view from **Menu → Try the office inbox**. In the account app, only the server-assigned office sees its inbox.

</details>

## The changed window

Start this independent example from **Check a pickup** or [open it directly](http://127.0.0.1:8080/mudichachu/#pickup). The date and status depend on the India-time clock. Outside the sample hours, read the actual status.

| Action | What to verify |
|---|---|
| Select **Check what to bring** and review the sample before saving. | The instructions mention an original ID and a conditional slip. The student has yet to confirm either item. |
| Choose **Check an office video → Play sample bulletin**. Check the English transcript and compare it with the checklist. | Window 3 and Window 5 appear together. The trip is on hold. The first action is **Compare update**. |
| Open **Ask my desk**. Select தமிழ் and tap **என்ன மாறியது?** | Read both source lines. **Compare update** opens a review. **Draft the question** opens text for editing. Neither choice grants approval. |
| Ask a question outside the supported set, such as “Can my sister visit tomorrow?” | The desk should ask for clarification. Edit the existing question or select a prompt. |
| Imagine that an office contact has confirmed Window 5 and the unchanged date, hours and documents. Compare and explicitly confirm that update. | The previous packing check is invalid. A fresh check asks who is collecting. Compare the requirements for yourself and someone else. |
| Check the source and pack for the fictional visit. Check each remaining action only once fulfilled or confirmed inapplicable. | A packing check, an office resolution and physical collection have different meanings. The completion stamp follows the requester’s own decision. Reopen the task to undo completion. |

The [window tour](http://127.0.0.1:8080/mudichachu/#window-tour) uses a separate fictional January case with two local logins. Pause and select the frame for a closer look. The [workplace example](http://127.0.0.1:8080/mudichachu/#reply) separates the employee’s paperwork from HR’s response.

## Design decisions

Three working studies explored a transit diagram, a library ledger and an illustrated letter. The route made a straight path look inevitable, even when the office might revise its answer. The ledger made history easy to scan but left the first action buried. The letter gave the note its own space and left room for the original words beside corrections.

A folded envelope doubles as a check mark. The paper plane travels over a campus on the opening screen. The student appears again with the certificate at completion. The drawings are original generated illustrations for this project. They depict fictional people and places.

- The first screen is the editor. On a phone the illustration fits beside the title, the microphone stays by the note and the main actions sit below it. Returning users see saved work first.
- Warm paper and dark ink carry most text. Vermilion marks an action. Teal identifies office and confirmed states. A changed source also has an explicit hold, labels and the original wording.
- Fraunces carries the headlines and Manrope the controls. Locally served Noto faces give Indian scripts room for vowel marks and line breaks. [Font licenses](../web/fonts) travel with the build.
- The recording meter responds to an active local recording. The comparison shows what moved. The **முடிச்சாச்சு!** imprint appears once on explicit completion. Reduced motion keeps the states readable without requiring animation.

## Review before release

- Use keyboard only. Open and close voice, the tour and a pickup check. Focus should follow the selected action. Close a question and immediately move to another control.
- Deny microphone access. Type instead. Verify that a change in another tab blocks stale pickup review. On a short phone screen, check both the keyboard-open and keyboard-closed layout.
- Use [two isolated accounts](RUNBOOK.md#two-local-accounts) for a real local handoff. A [private reply](RUNBOOK.md#try-a-private-reply) is scoped to a single approved message and remains unverified.
- A fluent reviewer should check the day, hours, counters, condition and negative wording in both languages. Browser dimensions and speech doubles cannot establish comprehension, accent or physical-device reliability.
- Keep the existing release available until owner acceptance. To compare the preceding design, open `redesign/finish-it` in a separate checkout. Use separate profiles so the samples stay independent. Follow the [release and rollback procedure](RUNBOOK.md#publish-and-roll-back) only with authorization.
