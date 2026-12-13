---
name: fluence-inference
description: Search the live web, fetch public documentation as clean Markdown, manage Fluence Inference support tickets via https://api.fluence.cloud/mcp, and configure local coding harnesses for Fluence Inference.
---

# Fluence Inference MCP & Harness Setup

Server URL: `https://api.fluence.cloud/mcp` (Streamable HTTP, `Authorization: Bearer ${FLUENCE_API_KEY}`).
Inference API Base URL: `https://api.fluence.cloud/v1` (`/v1/chat/completions`, `/v1/responses`, `/v1/messages`, `/v1/embeddings`, `/v1/models`).

## MCP tools on `https://api.fluence.cloud/mcp`

| Tool | Scope | Billing | Purpose |
|---|---|---|---|
| `read_url_markdown` | `inference` | Free | Fetch public HTTP/HTTPS documentation (up to 2 MiB, 4 redirects, 10s timeout, SSRF-guarded) as clean Markdown (`max_chars` 1..32000, default 16000). |
| `web_search` | `inference` | Token-billed (`perplexity/sonar`) | Live web search for current SDKs, API docs, and facts (`query`, `max_results` 1..10). Honors key rate limits and ZDR settings. |
| `list_support_tickets` | `account:read` | Free | List `open` or `closed` Fluence Inference support tickets (50 per page). |
| `read_support_ticket` | `account:read` | Free | Read latest 100 messages and any proposed account actions (`confirm_url` confirmed by owner in console). |
| `create_support_ticket` | `account:write` | Free | Open a support ticket (pass optional UUID `ticket_id` for retry idempotency; waits up to 50s for initial reply). |
| `reply_to_support_ticket` | `account:write` | Free | Reply to an open ticket (pass optional UUID `message_id` for retry idempotency). |

## Tool selection rules

- Prefer `read_url_markdown` whenever the documentation URL is already known (zero balance cost).
- Use `web_search` to discover current URLs or facts, then read specific pages with `read_url_markdown`.
- Include Fluence request IDs (`x-request-id`), model IDs, HTTP status codes, and timestamps when opening support tickets with `create_support_ticket`.

## Local coding harness configuration

- All coding tools (Claude Code, Codex, OpenCode, Cursor, Cline, Roo Code, Zed, Aider, Continue): `npx fluence-ai init`
- OpenCode 2.2.5+ standalone provider + `Plan X% left` usage plugin + zero-key price table: `npx opencode-fluence prices` and `npx opencode-fluence install`
- Public model catalog (no API key needed): `GET https://api.fluence.cloud/v1/models?output_modalities=all`
