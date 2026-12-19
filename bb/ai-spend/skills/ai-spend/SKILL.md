---
name: ai-spend
description: "Check overall coding-agent token usage, active subscriptions, metered API spend, Fluence savings, per-thread prompt-cache receipts, and the user's place among the Top 100 AI builders via `bb ai-spend`."
---

# AI Spend (`bb ai-spend`)

CLI for overall coding-agent token usage (input, output, cache hit rate) across local subscriptions (Claude Code, Codex, Antigravity, Gemini CLI, Grok, OpenCode, Pi) and metered APIs (Fluence, OpenRouter, external providers), plus single-thread cost receipts.

## Commands

| Command | Purpose |
| --- | --- |
| `bb ai-spend summary [--period all\|30d\|7d\|today] [--json]` | Show total tokens (in/out/cached), active subscriptions with plan tiers, metered API spend, and potential savings on Fluence (default period: `30d`). |
| `bb ai-spend ranking` | Show the user's place among the AI builders, or the place they would take. Sends nothing until they join. |
| `bb ai-spend ranking --join` | Start joining: prints a page the user finishes on. After that this machine sends daily totals (tool, plan, model, API provider, tokens, API cost), never prompts, code or file names. Run only when the user asks to join. |
| `bb ai-spend ranking --leave` | Remove this machine and delete everything it sent. |
| `bb ai-spend thread <threadId> [--json]` | Show thread-only spend, retail cost, savings, model, token count, and cache hit rate. |

## Configuration

- Optional secret setting `apiKey`: `bb plugin config ai-spend set apiKey <key>` (read-only fallback order: plugin setting → `FLUENCE_API_KEY` → macOS Keychain `fluence-ai-api-key` / `codex-fluence-api-key` → literal key in `~/.config/opencode/opencode.json` → literal key in Pi's `models.json` or `auth.json`).
- Optional `baseUrl` setting defaults to `https://api.fluence.cloud/v1`.
- Never prints or logs API keys or secrets.
- Uses read-only metadata/usage endpoints and local logs only; never triggers paid inference calls.
