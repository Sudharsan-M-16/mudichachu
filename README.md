# Mudichachu · முடிச்சாச்சு

Turn a spoken or typed college request into a message you approve, catch changed instructions before a wasted trip, and keep the task open until you actually collect your certificate.

**Private branch preview** · [Rehearsal and release checklist](docs/COMPETITION.md) · [Test results](docs/ACCEPTANCE.md#voice-first-release-checks--28-december-2026)

On `redesign/finish-it`, choose **Use voice** or pick **Follow-up** and try Tamil, Tanglish or Hindi. Check the request date and the internship deadline side by side with the original. Edit the English draft and approve it before choosing whether to share it. The published links below open the earlier release.

[**Try the desk**](https://sudharsan-m-16.github.io/mudichachu/) · [Watch the screen tour](https://sudharsan-m-16.github.io/mudichachu/#window-tour) · [Check a pasted notice](https://sudharsan-m-16.github.io/mudichachu/#noticeTools)

[![Pickup on hold while the student checks a changed counter](docs/screens/hold.webp)](https://sudharsan-m-16.github.io/mudichachu/#pickup)

**Try it in a minute.** Type “I asked for my bonafide last Friday. Internship closes tomorrow. Can my sister collect it?” Choose the exact date and review the message. Or [compare Window 3 with Window 5](docs/PICKUP-UPDATES.md) and see why packing your ID alone is insufficient.

**What’s live?** The public sample runs in your browser with fictional data, simulated staff and zero provider calls. Use fictional notes. The [local account app](docs/RUNBOOK.md) supports separate student and staff sessions. [Eight Sarvam services](docs/CAPABILITIES.md) returned results in controlled pilots. Saaras v4 preserved both window numbers in one five-second bulletin. Tamil dubbing stopped before upload.

## Try it locally

### Try the redesigned desk

For a private offline copy, [package the standalone desk and phone view](docs/COMPETITION.md#from-a-voice-note-to-a-follow-up). To serve the sample on loopback, use the following commands.

```sh
python3 scripts/build_pages.py
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Open [the sample](http://127.0.0.1:8080/mudichachu/). For the account app, use a separate terminal and open [localhost](http://127.0.0.1:8000/).

```sh
uv sync --locked
MUDICHACHU_MODE=offline uv run --offline uvicorn app.main:app --host 127.0.0.1 --port 8000 --no-proxy-headers --no-access-log
```

## Reproduce

```sh
uv run --offline pytest
node --test tests/*.test.mjs
node eval/desk_transfer.mjs
```

[Eleven-product evidence and acceptance guide](docs/FINAL-ACCEPTANCE.md) · [Walkthrough](docs/SIGNATURE.md) · [Pilot results and failures](eval/integrated-pilot.md) · [Acceptance ledger](docs/ACCEPTANCE.md) · [Security and operations](docs/RUNBOOK.md)
