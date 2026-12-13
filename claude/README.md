# Fluence Plugin for Claude

Connects Claude to Fluence's two remote Streamable HTTP MCP servers:

- **Fluence Cloud MCP** (<https://api.fluence.dev/mcp>) — CPU virtual machines, disks, VPCs, GPU Cloud instances and persistent volumes, and Cloud Agents.
- **Fluence Inference MCP** (<https://api.fluence.cloud/mcp>) — `read_url_markdown` (free Markdown page reader), `web_search` (live web search), and Fluence Inference account tickets.

## Configuration

When installing or enabling the plugin in Claude, provide one or both keys in the plugin settings:

- **Fluence Cloud API Key (`fluence_cloud_api_key`)** — create at <https://console.fluence.ai>
- **Fluence Inference API Key (`fluence_inference_api_key`)** — create at <https://inference.fluence.cloud/r/6xvt5mm99b>

## Included skills

- `fluence-cloud` — provisioning, quoting, idempotency (`requestKey`), and teardown rules for CPU VMs, GPU Cloud, and Cloud Agents.
- `fluence-inference` — tool selection and usage rules for `read_url_markdown`, `web_search`, and support tickets.

## Links

- Documentation: <https://fluence.dev/docs/build_with_ai/mcp>
- Support: <https://github.com/fluencelabs/fluence-plugins/issues>
- Privacy Policy: <https://fluence.network/privacy-policy>
- Terms of Use: <https://fluence.network/terms-of-use>

## License

MIT
