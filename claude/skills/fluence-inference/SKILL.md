---
name: fluence-inference
description: Search the live web, fetch public documentation as clean Markdown, and manage Fluence Inference support tickets via https://api.fluence.cloud/mcp.
---

# Fluence Inference MCP

Server URL: `https://api.fluence.cloud/mcp` (Streamable HTTP authenticated via the plugin's `fluence_inference_api_key` setting, operated by Fluence Labs).

## MCP tools on `https://api.fluence.cloud/mcp`

| Tool | Scope | Billing | Purpose |
|---|---|---|---|
| `read_url_markdown` | `inference` | Free | Fetch public HTTP/HTTPS documentation (up to 2 MiB, 4 redirects, 10s timeout, SSRF-guarded) as clean Markdown (`max_chars` 1..32000, default 16000). No AI model is invoked. |
| `web_search` | `inference` | Token-billed (`perplexity/sonar`) | Live web search for current SDKs, API docs, and facts (`query`, `max_results` 1..10). Sends the search query to another AI model (`perplexity/sonar` by Perplexity, run through Fluence Inference by Fluence Labs) that writes the grounded answer. Honors key rate limits and ZDR settings. |
| `list_support_tickets` | `account:read` | Free | List `open` or `closed` Fluence Inference support tickets (50 per page). |
| `read_support_ticket` | `account:read` | Free | Read latest 100 messages and any proposed account actions (`confirm_url` confirmed by owner in console). |
| `create_support_ticket` | `account:write` | Free | Open a support ticket (include optional UUID `ticket_id` for retry idempotency; waits up to 50s for initial reply). |
| `reply_to_support_ticket` | `account:write` | Free | Reply to an open ticket (include optional UUID `message_id` for retry idempotency). |

## Tool selection rules

- Prefer `read_url_markdown` whenever the documentation URL is already known (zero balance cost).
- Use `web_search` to discover current URLs or facts, then read specific pages with `read_url_markdown`.
- Include Fluence request IDs (`x-request-id`), model IDs, HTTP status codes, and timestamps when opening support tickets with `create_support_ticket`.
