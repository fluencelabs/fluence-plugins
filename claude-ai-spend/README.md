# AI Spend

How many tokens and dollars your coding agents used, in a pane beside the chat in Claude Code.

```
/plugin marketplace add fluencelabs/fluence-plugins
/plugin install fluence-ai-spend@fluence
```

Needs Node.js 22.15 or newer; of Node 23, 23.8 or newer.

| Command | |
| --- | --- |
| `/ai-spend` | Opens the pane |
| `/ai-spend today` | Opens it on a period: `all`, `30d`, `7d` or `today` |
| `/ai-spend statusline off` | Hides today's figure under the prompt; `on` shows it |
| `/ai-spend join` | Joins the Top 100 from this machine |
| `/ai-spend leave` | Leaves it and deletes what this machine sent |

## Examples

- **What did my agents use this month?** Run `/ai-spend 30d`: tokens and plan of each subscription, dollars of each API provider, a square for every day.
- **What has today cost so far?** Run `/ai-spend today`, or read the line under the prompt.
- **Show it to the team.** Open the pane, pick a period and press **Copy link**.

## What it reads

The logs that coding tools leave on your computer: Claude Code, Codex, Gemini CLI, Antigravity, Grok, OpenCode, Cline, Roo Code and Pi. From them it takes the time, model, provider and token counts of each answer. Prompts, answers, code, file names and repository names are never kept or sent.

Plan names come from `~/.claude.json`, Codex's logs and `~/.gemini/antigravity-cli`. OpenCode's `opencode.json` and Pi's `models.json` and `auth.json` tell which providers are subscriptions and which bill by use.

It does not open a keychain, and keys or tokens in those files are not used, kept or sent. To add your Fluence account's own usage and plan, type a Fluence API key into the plugin's settings; Claude Code keeps it in its credential store.

## What it runs

A plugin has no Node.js of its own, so this one starts yours, without a shell:

| Program | When |
| --- | --- |
| `node --version` | Once per session, to find a Node.js that is new enough: the one on your `PATH`, then those of Homebrew, Volta, mise, asdf, nvm and fnm |
| `node <plugin folder>/engine/ai-spend.mjs` | To read the logs and reach Fluence. The word after it is one of `report`, `join`, `resume`, `leave`, `share` and `open` |
| `open`, `xdg-open` or `rundll32` | To open a page in your browser, only after you press **Join**, a **Share** button or a link |

Its hooks answer `/ai-spend`, draw the pane and the line under the prompt, and start a refresh when a session starts or a turn ends. They take nothing from the conversation.

## What leaves your computer

There are no analytics.

| When | Where | What |
| --- | --- | --- |
| At session start, after a turn (every five minutes at most), at midnight and when the pane opens | `api.fluence.cloud` | A request for the public price list |
| With the same refresh | `inference.fluence.cloud` | A request for the public Top 100 thresholds, with nothing about you |
| Only if you typed a Fluence API key, with the same refresh | `api.fluence.cloud` | The key, to read that account's own usage, plan and funds |
| Only when you press **Join** or run `/ai-spend join`, before you confirm in the browser | `inference.fluence.cloud` | A random machine ID, the system and app name (such as "Mac · Claude Code"), 30-day tokens and 24 activity squares |
| Only after you confirmed in the browser | `inference.fluence.cloud` | Daily totals: tool, plan, model, API provider, tokens, API cost |
| Only when you press a **Share** button | `inference.fluence.cloud` | The figures and colours of the card, saved behind a public link |

On your computer the plugin writes an index of log files to `~/.cache/ai-spend` and, when you join, the machine ID to `~/.fluence/usage-source.json`; until you confirm in the browser, the join waits in `~/.fluence/usage-join.json`.

[Privacy Policy](https://console.fluence.ai/files/FLUENCE_PRIVACY_POLICY.pdf) · [Terms of Service](https://console.fluence.ai/files/FLUENCE_TERMS_OF_SERVICE.pdf)

## Troubleshooting

| The pane says | What to do |
| --- | --- |
| AI Spend needs Node.js 22.15+ or 23.8+ | Install a newer Node.js, then open the pane again |
| No connection | Check that `api.fluence.cloud` and `inference.fluence.cloud` are reachable, then press **Try again** |
| Could not read usage | Press **Try again**. If it stays, delete `~/.cache/ai-spend` |

Support: [GitHub issues](https://github.com/fluencelabs/fluence-plugins/issues) or support@fluence.ai.

## Remove

Run `/ai-spend leave`, then `/plugin uninstall fluence-ai-spend@fluence`, then delete `~/.fluence/usage-source.json` and `~/.cache/ai-spend`.

## License

MIT
