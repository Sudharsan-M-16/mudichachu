# Keyless HTTPS sample

Only fictional samples are available in this profile. The server rejects a live provider on a public origin. Keep all provider credentials out of the image and service. No deployment is authorized by this document.

### Local preflight

From the project root build with `docker build -t mudichachu:sample .`. For a bounded local smoke test run the following.

```sh
id=$(docker run -d --rm --read-only --tmpfs /tmp --memory=512m -p 127.0.0.1:18018:8000 -e MUDICHACHU_ORIGIN=https://sample.example.org mudichachu:sample)
trap 'docker stop --time 2 "$id" >/dev/null' EXIT
sleep 2
curl --fail --max-time 5 -H 'Host: sample.example.org' http://127.0.0.1:18018/ready
docker stop --time 2 "$id"
trap - EXIT
```

### Owner deployment checklist

1. Confirm permission and account credit coverage first. Stop if a payment, card or uncovered usage is required. A budget alert is not a spending cap.
2. In Lightsail select the approved region and one container service. Use Nano and scale 1. Record the HTTPS endpoint without its trailing slash. Check the existing deployment and retain the prior image version for rollback.
3. Build the reviewed Linux image. Using the [Lightsail image upload instructions](https://docs.aws.amazon.com/cli/latest/reference/lightsail/push-container-image.html), register it under a unique label with the approved service. Keep the full registered name including version.
4. Export REGION, SERVICE, ORIGIN and IMAGE. Run `scripts/lightsail-sample.sh --preview` to inspect the keyless [deployment](https://docs.aws.amazon.com/cli/latest/reference/lightsail/create-container-service-deployment.html). Only after specific deployment authorization run `OWNER_APPROVED_SAMPLE=yes scripts/lightsail-sample.sh --deploy`. The script requires an existing service. It does not create infrastructure.
5. Wait for the active deployment. Verify /health, /ready, signed-out access, HTTPS cookie flags, two independent browsers, the README conflict example and a phone on mobile data. Test pending sessions expiring and restarting. Never enter personal information.
6. Roll back by setting IMAGE to the previous reviewed sample version, previewing and redeploying after approval. For a first deployment without a safe predecessor, disable the service and check billing. Redeployment discards sessions.

### Boundaries

One worker stores up to 128 sessions. API requests are limited to 90 per minute per observed peer. Forwarded headers are untrusted, so a proxy may share that allowance across visitors. Confirm actual proxy behavior before claiming visitor IP protection. Logs for hosted API requests include an opaque request ID, operation, status, elapsed time and zero estimated credits. No access logs.

[Budget prototype](../app/budget.py) accepts an injected DynamoDB client. It requests an atomic debit against a pre-funded global row and an increment against a visitor and product counter. The table would require a string id key, a global row with numeric remaining units and boolean blocked, and optional expires TTL on counters. Missing costs or failed writes block dispatch. See [transaction API](https://docs.aws.amazon.com/amazondynamodb/latest/APIReference/API_TransactWriteItems.html). Only a fake client has been tested. No public provider factory, AWS credentials, table or billing conversion is configured. Keep public calls disabled until worst-case prices, persistent billing stops, IAM, failure fallback and AWS integration are verified.

### Day 2 workspace release

Build Pages with `python3 scripts/build_pages.py`. Serve only `dist/mudichachu` under the project prefix. A branch push runs the offline workflow. After it passes, fast-forward main and verify the separate Product website workflow, asset bytes and signed-out office flow. For rollback, revert the reviewed change set with a new commit and run the same gates. Never rewrite public history. Export browser data before moving to an incompatible release.

For local recovery, stop the app, run `uv run --offline python scripts/backup_tasks.py .local/tasks.sqlite3 .local/desk-backup.sqlite3` with a fresh private destination and keep the original. Check the printed schema, row count and integrity. Restore only a known-good copy to a separate scratch path first. Test with the same trusted profile since task access depends on its cookie. Backups contain plaintext. Keep them private, remove obsolete copies, and never restore or reset provider counters as part of task recovery.

The container is a keyless sample. Its hosted profile cannot run live inference or use the local desk API. Confirm the image serves `/core/desk-ui.mjs`, `/core/demo-story.mjs` and `/fonts/fraunces-latin-wght-normal.woff2` in addition to both probes. The active probes report process and mode only.
