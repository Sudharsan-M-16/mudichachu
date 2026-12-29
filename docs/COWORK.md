# Connecting Office Copilot

The existing **Mudichachu Office Copilot** can be tested against a small selection of fictional office requests. Keep its managed-agent evaluation, an independent HTTPS client test and a tool call made by Cowork as three distinct observations. The public site has no route to office records.

## Choose the endpoint

| Option | Fit for this exercise | Operational limit |
| --- | --- | --- |
| [Cloudflare Quick Tunnel](https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/) | Fastest temporary HTTPS address for this stateless JSON service. No account or public port required. | The hostname changes on restart. No SSE or uptime guarantee. Review can outlast a session. Never reuse a retired address. |
| [ngrok Free](https://ngrok.com/docs/pricing-limits/free-plan-limits) | An assigned account domain can survive a client restart. A better fit if review takes days. | Separate account, explicit authorization, quota checks and a reviewed origin binding are needed. No traffic inspection of credentials. |
| [Render Free](https://render.com/docs/free) | A hosted service can have a stable URL and managed TLS. | Sleep or restart erases local SQLite state. Never reconstruct a grant or reset a counter after a restart. Review persistence, billing and authentication before hosting. |

Only the first option was exercised. The standalone service listens on loopback with an ephemeral certificate and a client that verifies that certificate. It uses one worker, an isolated temporary database, no access logs, no proxy trust, a fixed randomly assigned hostname and a maximum 90-minute lifetime. Cloudflare terminates the external TLS session. The origin still requires TLS. The route checks the exact host, path, secure forwarding indicator and origin. It refuses cookies, queries, unknown hosts, conflicting forwarding headers and unrelated routes. Never point a tunnel at the student app or its development ports.

## Register privately

1. Use **Cowork → Connectors → Add Custom MCP**. Enter **Mudichachu Office Connector** and **Read-only tool discovery for a fictional office handover**. Use only the current operator-verified HTTPS address ending in `/mcp`. The operator supplies the address privately. The static site and `127.0.0.1` cannot serve a remote client.
2. Choose **Shared key**. Paste only the short-lived discovery value. Sarvam supplies the Bearer prefix. Keep **Use in my chats** off and limit access to the owner. Anyone with access to a shared connector can exercise its grant. Stop if the connector or agent must be broadly shared. No authentication and OAuth are incompatible with this implementation. Per-user API key forwarding is not assumed.
3. Confirm the host, then **Add and Test**. Expect eight read-only tools. Record the security state, blocking status and time without keys. [Sarvam reviews new servers](https://docs.sarvam.ai/managed-agents/features/mcp-connectors). A successful tool list alone does not demonstrate approval. If blocked, stop. An updated host needs fresh registration and authorization.
4. Only after approval, select the existing agent and attach the reviewed connector in **Tools and Knowledge → Connectors**. Use the smallest available [tool policy](https://docs.sarvam.ai/managed-agents/features/tool-approvals). The handover needs only `prepare_handover`. Do not enable scheduling, external accounts, messaging or other channels. If an edit requires a version deployment, obtain that approval separately.
5. The discovery credential cannot read a ticket. For an approved data test, retire it and rotate the connector to a separate selected-record key through the provider's secure field. Stop if rotation or owner isolation cannot be verified. Never paste keys into agent instructions or chats.
6. Check the cost of one run and obtain a bounded grant before asking the agent. Keep the other tools disabled where possible. Use only fictional data. Save the returned text, tool event and server audit separately. Revoke the grant, verify another authenticated read returns HTTP 401, detach the connector, clear credentials, and stop the tunnel. Never use a previous one-off host as a permanent URL.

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

Reproduce locally with `uv run --offline pytest -q tests/test_connector_tls.py tests/test_office_preview.py tests/test_office_mcp.py tests/test_handover.py`. These tests use disposable data. They require neither a tunnel nor a Sarvam account. The [local operator steps](COMPETITION.md#local-handover-and-owner-setup) remain unchanged.

## Evidence and limits

An independent HTTPS client observed successful initialization, acknowledgement and eight read-only tool descriptions. Missing or unrelated credentials returned 401. A handover call with the discovery key returned 403. The normal app route was inaccessible. The local TLS client separately matched the staff report, denied invalid tool calls and verified revocation. The data grant is limited to 15 minutes and 40 operations, including discovery messages, and ends earlier if the preview expires. Each data read rechecks the account, office and exact selection. The release receipt records any subsequent provider result.
