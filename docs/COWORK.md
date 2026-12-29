# Connecting the existing Office Copilot

See the [two-service configuration](RENDER.md) for the image, port and rehearsal limits. The operator is preparing the closed account service only. It has no MCP endpoint. Keep the office container separate.

**The existing connector is blocked.** Leave it in place. Do not retry Add and Test, create another connector or attach it to an agent. Ask Sarvam for the review reason, the case ID and the supported process for reviewing a stable HTTPS origin. The owner has authorized offline preparation only for Render. There is no active public connector URL or data grant.

The managed agent, the test client and Mudichachu have different roles. Mudichachu is the authority for task state. The read-only connector returns a selected staff view. An independent HTTPS client can check that interface. Only an observed tool event from **Mudichachu Office Copilot**, matched to the staff view, would demonstrate a connected handover.

## What reached the service

During the 29 December 2026 exercise the owner saw “Couldn't save the MCP server” and subsequently found a blocked entry. No registration response or case ID was available. The temporary origin and its proxy agreed on all nine requests before revocation. The operator could account for all nine.

| Independent checks | Result |
| --- | --- |
| Initialize, acknowledge and list | HTTP 200, 202 and 200. Version `2025-11-25` and eight read-only tools |
| No credential on two clients and an invalid credential | Three HTTP 401 responses |
| Discovery key used for a handover and a request for the desk API | Two HTTP 403 responses |
| GET on the POST-only route | HTTP 405 |

There was no additional request attributable to Cowork at the tunnel or origin. This cannot establish what happened upstream. Authentication and protocol negotiation with Cowork remain untested. The operator revoked the discovery credential. A final verification returned 401. The service and tunnel stopped. No ticket grant, agent turn or billable test followed.

[Sarvam's registration SDK](https://docs.sarvam.ai/managed-agents/openai-compat/mcp-servers) refuses common tunnel domains, literal IP addresses and localhost for new servers. This makes a tunnel a poor candidate. The rule alone cannot identify the cause of this dashboard failure. [Server review](https://docs.sarvam.ai/managed-agents/features/mcp-connectors) exposes `security.state`, `message` and `blocking` when available. Use those fields or support's response for a decision. Do not work around a refusal with hostname aliases.

## Choose the endpoint

| Option | Recommendation | Limit |
| --- | --- | --- |
| Local TLS | Use now for development and signed-in staff checks | A remote Cowork agent cannot reach loopback |
| Quick Tunnel or another tunnel domain | Keep the retired exercise as diagnostic evidence | A tunnel may fail registration. Never reuse the temporary address |
| [Render Free](https://render.com/docs/free) | Candidate for one separately approved fictional rehearsal after Sarvam guidance | Service name stable across boots, credentials deliberately invalidated on restart. External compatibility and account eligibility unverified |

A Render Free web service sleeps after 15 minutes without inbound traffic and loses its files on spin-down or restart. The workspace shares 750 free instance hours per calendar month. Check current workspace hours, outbound transfer and build minutes first. Use an isolated **Free** workspace with **no payment method**. Decline paid services, databases, disks, card requests and upgrades. Stop on insufficient quota or uncertain cost. A persistent live student service would need a different design.

## Rehearse without hosting

Run from the repository root with a locked offline environment. No account, tunnel or provider key is needed.

```sh
uv run --offline pytest -q tests/test_render_office.py tests/test_connector_tls.py tests/test_office_preview.py tests/test_office_mcp.py tests/test_handover.py
```

[The two-ticket fixture](../scripts/fictional_office.py) uses the application in process with disposable student and staff accounts. It exercises review, approval, delivery, two office responses and a revised announcement. The [standalone service](../scripts/render_office.py) listens only for MCP. It never mounts the application, an administration route, static assets or operator controls. The image runs as a non-root user. Supply no desk database, inference secrets, shared environment group or real account data.

## After separate approval

These are instructions for an authorized operator. No command below deploys the service or submits a connector. Obtain permission for hosting, service exposure and any registration change separately. Stop on an unresolved security review. Keep each phase short and supervised.

1. Use a Linux directory outside the checkout on a private filesystem. Run `umask 077`, then `uv run --offline python -m scripts.render_office discover --directory "$HOME/mud-office-discovery"`. Use a new directory name each time. The command creates a private `office.json` with an absolute UTC expiry at most 90 minutes away. No ticket data exists in discovery mode.
2. On Render choose **Web Service → Docker → Free**. Select the reviewed public revision, root directory at repository root, [Dockerfile.office](../Dockerfile.office), context `.`, one instance, automatic deploys off and the image's own start command. Retain the default TCP check. The service deliberately rejects unrelated HTTP paths. Add only `office.json` as a [secret file](https://render.com/docs/configure-environment-variables), mounted under `/etc/secrets/`. Do not add it as a build argument or commit it. Both Docker ignore files exclude it.
3. Confirm the exact assigned hostname and [managed HTTPS](https://render.com/docs/tls). The container checks the [Render web environment](https://render.com/docs/environment-variables), host and a single HTTPS forwarding indicator. It refuses unfamiliar origins, cookies, query strings, forwarded host overrides and noncanonical paths. Any mismatch is a stop condition. No general trust of proxy headers is enabled.
4. Run `uv run --offline python -m scripts.render_office bind --directory "$HOME/mud-office-discovery"`. Supply only the assigned hostname and the public **Office boot challenge** from that instance's log. The private file `shared-key` is bound to this hostname, boot, mode, expiry and selection. The challenge alone cannot grant access. Never send the seed, shared key or secret file to a chat or include them in evidence.
5. Before any registration, a separately authorized HTTPS client must verify the exact address, certificate and host without following redirects. Expect an anonymous POST to fail with 401, authenticated initialization and eight read-only tools to succeed, and a handover call to fail with 403. Never send a token on a URL. Record only the time, protocol, fixed operation names, status codes and counts. There is no need to test private desk paths remotely.
6. Use the approved remediation for the **existing** record. If Sarvam requests replacement, pause for the owner's explicit decision first. Use the settings below only after both approvals. A blocked or pending review is a stop condition.

| Cowork field | Value |
| --- | --- |
| Name | Mudichachu Office Connector |
| Description | Read-only discovery for two fictional administrative requests |
| Server URL | The verified Render HTTPS origin followed by `/mcp`. No assigned origin exists yet |
| Authentication | **Shared key**. Only the value from `shared-key`. Sarvam supplies the Bearer prefix |
| Access | Owner only. Leave **Use in my chats** and workspace sharing off. No scheduled tasks |

OAuth and per-user API keys are different protocols. Stop if only those choices are available, if key rotation is unavailable or if owner-only access cannot be ensured. Do not choose unauthenticated access.

## After a successful security review

1. Obtain the owner's approval for a **separate** fictional data grant. Stop discovery. Create a fresh directory with `uv run --offline python -m scripts.render_office fictional --directory "$HOME/mud-office-data"`. Compare the printed staff report with the expected facts below. Type `FICTIONAL` only after approval. This starts a 15-minute window including deployment time.
2. Replace the secret file for a single approved boot and run `bind` against the new directory and challenge. Rotate the connector through its secure field. Verify the discovery key fails. A restart, changed report or expiry invalidates the previous data key. A new boot never authorizes a retry. The grant permits at most 40 operations including initialization and discovery. No worker can extend the deadline by queuing a request.
3. Attach the reviewed connector only to the existing **Mudichachu Office Copilot** via **Tools and Knowledge → Connectors**. Restrict [tool access](https://docs.sarvam.ai/managed-agents/features/tool-approvals) to `prepare_handover` where possible. No writes, messaging, external accounts or schedules. Obtain a separate cost ceiling and authorization for one real agent turn. End the test if either is unavailable.
4. Save only the redacted tool event, counters, expected application report and returned text. Verify the dates, responsibilities, source lines and counts. Stop the service, remove the mounted secret and detach or clear the expired credential as authorized. Verify access is closed. Never restart a service to recover an exhausted grant. Stop after any failure and preserve its evidence.

## Check a handover

Suggested single-turn instruction for an authorized run

> Call prepare_handover once with empty arguments. Use only its result. Count requests separately from current instructions, split conditional duties, and say what remains unknown. For each reference, show who acts next, each requirement and its condition, dates by role, changes and source locators. Explain which promises need checking. Give a read-only execution summary. If the tool is unavailable, stop without inventing records.

Keep the expected answers out of the agent prompt. Compare the output with the staff application on the same revisions. The [fixture](../tests/test_connector_tls.py) creates tickets through the existing application using separate fictional accounts. On 29 December 2026 in India the expected results were as follows.

| Evidence | Expected |
| --- | --- |
| Selection | Two requests. Three instructions, two unconditional and one conditional. The count still outstanding is unknown. Neither student completion nor personal packing is shared. |
| R1 | The office marked its step resolved. The requester must review the move from Window 3 to 5 (`R1/E3/L1`, `R1/E4`). Pickup on 7 January 2027, 10 AM–1 PM IST. Bring the original student ID. A signed authorization letter applies when collecting for someone else (`R1/E3/L2–L3`). |
| R2 | The requester supplies a signed copy (`R2/E3/L1`). The office should check its 24 December response promise (`R2/E3/L2`). Fulfilment is unknown. |
| Dates | Both application deadlines are 15 January 2027 (`R1/E1`, `R2/E1`). Neither was due on the observation date. |

For the original loopback command and a local revocation check see the [operator instructions](COMPETITION.md#local-handover-and-owner-setup).
