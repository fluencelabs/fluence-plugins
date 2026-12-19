# Fluence Plugins & MCP Servers

Unified plugin bundle, Official MCP Registry manifests, and Zed extension for Fluence's two production MCP servers:

- **Fluence Cloud MCP (`https://api.fluence.dev/mcp`)** — CPU virtual machines, disks, VPCs, GPU Cloud instances and persistent volumes, and Cloud Agents (`X-API-KEY` header).
- **Fluence Inference MCP (`https://api.fluence.cloud/mcp`)** — `read_url_markdown` (free documentation reader), `web_search` (live web search), and Fluence Inference support tickets (`Authorization: Bearer` header).

## AI Spend

### BB

```sh
bb plugin install 'git:https://github.com/fluencelabs/fluence-plugins.git@^0.1.0' --plugin ai-spend --tag-prefix ai-spend/
```

[Usage views and data access](bb/ai-spend/PLUGIN_OVERVIEW.md)

### Claude Code

```
/plugin marketplace add fluencelabs/fluence-plugins
/plugin install ai-spend@fluence
```

[Commands and data access](claude-ai-spend/README.md)

### VS Code and Cursor

Search Extensions for Fluence, or open it on the [VS Code Marketplace](https://marketplace.visualstudio.com/items?itemName=CloudlessLabs.fluence-spend) or [Open VSX](https://open-vsx.org/extension/fluencelabs/fluence-spend).

### Orca

```sh
orca plugin install fluencelabs/orca-ai-spend
```

On Linux the command is `orca-ide`. Then run the `--approve` command it prints.

### Pi

```sh
pi install npm:pi-ai-spend
```

### cmux

```sh
npx fluence-ai spend --cmux
```

### OpenCode

```sh
npx opencode-fluence spend --install
```

## MCP prerequisite

Export your Fluence API key in the environment that launches your coding client:

```bash
export FLUENCE_API_KEY="your_fluence_api_key"
```

- Cloud compute API keys (`fl_v1_...`): <https://console.fluence.ai>
- Inference API keys: <https://inference.fluence.cloud/r/6xvt5mm99b>

## Install

### Claude Code

```bash
/plugin marketplace add fluencelabs/fluence-plugins
/plugin install fluence@fluence
```

### OpenAI Codex

Add the marketplace repository or install `fluence` from the Codex plugin directory, with `FLUENCE_API_KEY` set in your login shell environment.

### OpenCode 2.2.5+

```bash
npx opencode-fluence prices
npx opencode-fluence install --mcp
```

### Zed

Install **Fluence MCP** (`mcp-server-fluence`) from Zed Extensions (or `zed: install dev extension` pointing at `./zed`) and set `fluence_api_key` under `context_servers.fluence-cloud.settings` and/or `context_servers.fluence-inference.settings`.

## Repository layout

- `.claude-plugin/` — Claude Code plugin and marketplace manifests
- `.codex-plugin/` & `.agents/plugins/` — OpenAI Codex plugin and marketplace manifests
- `.mcp.json` — Remote Streamable HTTP MCP entries for `fluence-cloud` and `fluence-inference`
- `bb/ai-spend/` and `claude-ai-spend/` — AI Spend for BB and for Claude Code
- `skills/` — `fluence-cloud` and `fluence-inference` operational skills
- `mcp-registry/` — Schema-validated `server.json` manifests for `registry.modelcontextprotocol.io`
- `zed/` — `mcp-server-fluence` Zed MCP context-server extension (`zed_extension_api` 0.7)

## License

MIT
