# AI Spend

How many tokens and dollars your coding agents used, in a pane beside the chat in Claude Code.

```
/plugin marketplace add fluencelabs/fluence-plugins
/plugin install ai-spend@fluence
```

Needs Node.js 22.15 or newer; of Node 23, 23.8 or newer.

| Command | |
| --- | --- |
| `/ai-spend` | Opens the pane |
| `/ai-spend today` | Opens it on a period: `all`, `30d`, `7d` or `today` |
| `/ai-spend join` | Joins the Top 100 from this machine |
| `/ai-spend leave` | Leaves it and deletes what this machine sent |

## What leaves your computer

Your coding tools' logs are read on your computer. Prompts, answers, code, file names and repository names are never sent, and there are no analytics.

| When | Where | What |
| --- | --- | --- |
| At session start, after a turn (every five minutes at most), at midnight and when the pane opens | `api.fluence.cloud` | A request for the public price list |
| With the same refresh | `inference.fluence.cloud` | A request for the public Top 100 thresholds, with nothing about you |
| Only if a Fluence API key is found, with the same refresh | `api.fluence.cloud` | The key, to read that account's own usage, plan and funds |
| Only when you press **Join** or run `/ai-spend join`, before you confirm in the browser | `inference.fluence.cloud` | A random machine ID, the system and app name (such as "Mac · Claude Code"), 30-day tokens and 24 activity squares |
| Only after you confirmed in the browser | `inference.fluence.cloud` | Daily totals: tool, plan, model, API provider, tokens, API cost |
| Only when you press a **Share** button | `inference.fluence.cloud` | The figures and colours of the card, saved behind a public link |

The Fluence API key is optional. It is looked up in this order: `FLUENCE_API_KEY`, the macOS Keychain entries `fluence-ai-api-key` and `codex-fluence-api-key`, `~/.config/opencode/opencode.json`, Pi's `~/.pi/agent/models.json` and `auth.json`.

Plan names come from the sign-in files of Claude Code (`~/.claude/.credentials.json`, the Keychain entry `Claude Code-credentials` or `~/.claude.json`), Codex (`~/.codex/auth.json`) and Antigravity (`~/.gemini/antigravity-cli`). Only the plan's name is used; nothing else in them is kept or sent.

On your computer the plugin writes an index of log files to `~/.cache/ai-spend` and, when you join, the machine ID to `~/.fluence/usage-source.json`; until you confirm in the browser, the join waits in `~/.fluence/usage-join.json`.

## Remove

Run `/ai-spend leave`, then `/plugin uninstall ai-spend@fluence`, then delete `~/.fluence/usage-source.json` and `~/.cache/ai-spend`.

## License

MIT
