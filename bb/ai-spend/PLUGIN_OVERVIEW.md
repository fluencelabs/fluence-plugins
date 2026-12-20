## Activity

Each square represents one local day. Color identifies the model family with the most tokens that day. Intensity shows total token volume. The logos identify the apps that ran the models.

The home widget has compact, activity and full views. Compare today, seven days, 30 days or up to 52 weeks of local history. The full view separates subscription usage from metered APIs.

## Costs

Saved shows the difference between Fluence charges and reference prices. Can save estimates how much less the same metered calls would cost through Fluence. Subscription tokens stay out of the savings estimate. Estimates depend on available usage records and model pricing.

The thread header or thread info panel shows a receipt when the client provides enough metered usage data. Settings → AI Spend → Widgets selects which widgets appear (thread header, thread info panel, home page).

## Share

Share opens X, Facebook or Threads with a link to a public card for the selected period, or copies the link. The card shows what the widget shows, in the colors of your BB theme: token totals, subscriptions with plan names, metered API costs and daily activity.

## Top 100 AI builders

Under the Fluence figure the widget shows your place, or the place your tokens would take. Click it to join. Nothing is sent before you join. After that, this machine sends daily totals: tool, plan, model, API provider, tokens and API cost. It never sends prompts, code or file names. Leaving deletes everything it sent.

## Data access

The plugin reads supported local session files and databases for Claude Code, Codex, OpenCode, Antigravity, Gemini CLI, Grok, Pi, Cline and Roo Code. It stores a usage index on the device. It does not send prompts to Fluence or run inference. Daily totals leave the device only after you join the Top 100.

When you pick a network or copy the link, the plugin saves the card’s figures and colors at Fluence under a short link. Anyone with the link can read them. Custom API names appear as “Other API”.

It requests model pricing from Fluence. To include account usage, it can read a key from plugin settings, the FLUENCE_API_KEY environment variable, macOS Keychain or an OpenCode configuration. The configured API endpoint receives the key for authenticated requests. Use a key with read-only usage access.

## CLI

```sh
bb ai-spend summary --period 7d
bb ai-spend thread <threadId>
bb ai-spend ranking
```
