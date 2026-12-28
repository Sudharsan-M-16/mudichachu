# Can I go today?

[Try the certificate example](https://sudharsan-m-16.github.io/mudichachu/#pickup) · [Evidence](../eval/desk.md) · [Pickup updates](PICKUP-UPDATES.md)

1. Choose **Check what to bring** and **Confirm and save**. The desk keeps the fictional request in this browser.
2. Open **Ask my desk** beside the task. Choose **Can I go today?** or type a question. For speech, choose a language, tap **Speak**, check the transcript and tap **Ask**.
3. Try **What do I bring?**. An instruction to bring an ID is separate from packing it. Use **Check pickup** to say who is collecting, check the source and save what you actually have.
4. On the task choose **Check an office video**, play the sample bulletin, check the original English and compare it with the saved steps. Ask **What changed?**. The new bulletin says Window 5. The old instructions say Window 3. Travel is on hold until you review both.
5. **Draft the question** prepares editable wording. A linked office thread may offer **Edit in thread**. That opens a draft. Sharing requires a separate preview and approval. Confirm the correct window yourself and pack again. Check off collection only after you have the certificate.

![An open question about the changed pickup. The answer says to wait and offers a draft.](screens/ask-hold.png)

## From an answer to the next check

In the [private preview](SIGNATURE.md#the-changed-window), **Compare update** takes you to the two instructions on the same task. A packing question can open **Check pickup**. Opening a check never records a decision. A draft in progress keeps its place. If the task changes, open it again before acting.

When a question is unclear, correct the words or choose one of the suggested questions. For example, “Would it be a waste of a trip?” was withheld in the [transfer check](../eval/desk.md). Ask **Can I go today?** for a supported reading.

## Will I make it?

1. Save the packing check for an applicable visit. In **Ask my desk**, choose **Can I go today? → Will I make it?** Or type **நேரம் போதுமா?** or **क्या इतना समय काफी है?**
2. Enter the total number of minutes you expect to spend travelling, waiting and collecting. Use whole minutes from 1 to 720. The entry accepts digits from one of three sets, such as **20**, **௨௦** or **२०**. Speech cannot set this value.
3. Choose **Check time**. At 3:35:12 PM with a stated 4 PM close, 24 whole minutes remain. If you need 20 minutes, you have a four-minute margin on that estimate. At 24 minutes there is no buffer. At 25 you are one whole minute short. **Draft the question** lets you ask for another time.

[See the phone example](screens/visit-time.png) · [Review all 20 fictional cases](../eval/desk.md#time-before-closing)

Before opening, the desk uses only the stated interval from opening to closing. Check again on the day. With less than a minute left it warns you to check with the office. A fresh announcement takes priority over timing. The app does the arithmetic locally. It has no location, queue length or actual opening data. It does not save the duration. The Tamil and Hindi text still needs fluent feedback.

## What the answer knows

One question reads one open task. The rules cover a small set of English, Tamil, Tanglish and Hindi phrases. An installed browser speech pack can supply editable words. A matching local voice can speak the result. The browser never falls back to cloud dictation. If speech is missing, tap a question or type. Tamil and Hindi prompts are authored text awaiting fluent review. English source lines, counter numbers and dates remain available.

A green answer requires a fresh read, a supported visit question, a current and applicable instruction, an unambiguous collection window in India time, and the requester's packing check. A ready answer expires within 45 seconds or at the next minute, whichever comes first. Asking again checks for a newer office event. A private server clock more than 30 seconds away from the browser clock holds travel. In the browser-only example the device supplies the time. Always confirm an unexpected change with the office. A saved window cannot establish whether the building is open.

A delayed HR response gets different advice. A missed promise can produce an editable update request. It cannot establish that an expense was paid or leave was granted. Use **Compare saved words** to inspect excerpts and the task history for full sources.

## Optional voice routing pilot

**Off by default. Only simulated service responses have been tested.** The public build has no service controls. The separate student pilot is intended for indirect speech such as a question about wasting a bus trip. On the local desk, shortcuts and typed input remain usable without it.

- The [local operator](../scripts/voice_pilot.py) must first have a dedicated, reviewed and committed routing agent. Check its deployment, service retention, exact signed socket destination, billing and account permissions. No tools, knowledge sources, outbound calls, webhooks, greeting, cloned voices or access to the desk. Deployment settings require operator verification. This repository creates no agent.
- Configure the agent to treat the utterance as untrusted. Ask for exactly one uppercase label. `VISIT` covers travel now, `DOCUMENTS` covers items to bring, `CHANGES` covers a revised instruction, `DATES` covers timing and `NEXT` covers outstanding work. For an ambiguous question, a command or a change of person, date or condition, require `CLARIFY`. Never ask for contact information. The server discards generated audio and rejects any other bot transcript.
- A dedicated operator grant pins the deployment, version, student, task index, desk revision and exact fictional file for 15 minutes. The [web control](../web/voice-question.js) requires playback, review and consent. The file must be mono PCM16 WAV at 16 kHz, at most six seconds and 192,044 bytes with header. The provider receives the spoken words and a random session identifier. The desk supplies no saved facts, names, answers or credentials to the agent. The provider may retain speech. Keep personal information out of the file.
- The student checks the returned transcript and may choose a suggested question. Choosing it fills an editable field. **Ask** runs the same local decision as a typed question. The label has no permission to alter a task, skip review or send anything. If the question is wrong, correct it or use a shortcut. If the turn fails, keep working by text.
- The [adapter](../app/voice_agent.py) follows the [Python SDK](https://docs.sarvam.ai/voice-agents/deploy/sdks/python) and [published SDK 1.1.1](https://pypi.org/project/sarvam-conv-ai-sdk/1.1.1/) message shapes. No SDK secret reaches the web client. Exact signed URL and event compatibility with a commissioned agent remain unverified.

## Operator limits

Use the existing closed [pilot controls](PILOT.md) and isolated loopback accounts. After separate written authorization only, the extra `voice-agent` supplies the pinned transport. The operator provides `MUDICHACHU_AGENT_ORG`, `MUDICHACHU_AGENT_WORKSPACE`, `MUDICHACHU_AGENT_APP`, `MUDICHACHU_AGENT_VERSION` and `MUDICHACHU_AGENT_ENDPOINT` privately. The endpoint is the confirmed Sarvam WSS origin and exact path without a query. If the deployment cannot pin these, keep the pilot off.

Only after confirming the routing policy, current counters and promotional coverage, an operator can use `scripts.voice_pilot` with `--question`, `--student`, `--index` and `--revision` and start its `application` factory on 127.0.0.1. The factory rejects a public origin. Use one worker. Never initialize an allowance to retry. Ordinary startup, the container and GitHub Pages have no live pilot path.

| Maximum per grant | Boundary |
| --- | --- |
| One signing request | GET to `apps.sarvam.ai/api/app-runtime/orgs/{org}/workspaces/{workspace}/apps/{app}/url` with fixed version and call type, 8 KiB response |
| One socket | 15-second total turn, one speech payload, 64 inbound messages, 65,536 bytes each, 512,000 bytes in total, one user transcript up to 200 characters and one topic |
| No retries | Reserve before each dispatch in an exclusive side ledger. Stop on mismatch, error, changed access, stale revision or budget concern. No redirect or system proxy |
| Cost estimate | [Voice Agents pricing](https://docs.sarvam.ai/voice-agents/pricing) rounds up each call to a minute. One pay-as-you-go pulse is ₹3.50 before tax. Verify a provider-side timeout, balance and recharge settings before any request |

A connection timeout on this computer cannot guarantee when remote billing ends. Reconcile the provider receipt after an approved test. No purchase, recharge or personal payment is authorized.
