---
name: ai-spend
description: "Check overall coding-agent token usage, active subscriptions, metered API spend, Fluence savings, and per-thread prompt-cache receipts via `bb ai-spend`."
---

# AI Spend (`bb ai-spend`)

Read-only CLI for overall coding-agent token usage (input, output, cache hit rate) across local subscriptions (Claude Code, Codex, Antigravity, Gemini CLI, Grok, OpenCode) and metered APIs (Fluence, OpenRouter, external providers), plus single-thread cost receipts.

## Commands

| Command | Purpose |
| --- | --- |
| `bb ai-spend summary [--period all\|30d\|7d\|today] [--json]` | Show total tokens (in/out/cached), active subscriptions with plan tiers, metered API spend, and potential savings on Fluence (default period: `30d`). |
| `bb ai-spend thread <threadId> [--json]` | Show thread-only spend, retail cost, savings, model, token count, and cache hit rate. |

## Configuration

- Optional secret setting `apiKey`: `bb plugin config ai-spend set apiKey <key>` (read-only fallback order: plugin setting → `FLUENCE_API_KEY` → macOS Keychain `fluence-ai-api-key` / `codex-fluence-api-key` → literal key in `~/.config/opencode/opencode.json`).
- Optional `baseUrl` setting defaults to `https://api.fluence.cloud/v1`.
- Never prints or logs API keys or secrets.
- Uses read-only metadata/usage endpoints and local logs only; never triggers paid inference calls.
