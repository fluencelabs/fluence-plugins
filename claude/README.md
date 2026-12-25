# Fluence Plugin for Claude

Connects Claude to Fluence's two remote Streamable HTTP MCP servers operated by **Fluence Labs**:

- **Fluence Cloud MCP** (<https://api.fluence.dev/mcp>) — CPU virtual machines, disks, VPCs, GPU Cloud instances and persistent volumes, and Cloud Agents.
- **Fluence Inference MCP** (<https://api.fluence.cloud/mcp>) — `read_url_markdown` (free Markdown page reader), `web_search` (live web search), and Fluence Inference account tickets.

## External AI Model Notice

Two capabilities in this plugin send the user's request to another AI model that writes the answer, operated by **Fluence Labs** (<https://fluence.network>):

- **`web_search` on `fluence-inference`:** Forwards the search query to another AI model (`perplexity/sonar`, developed by Perplexity and run through Fluence Inference by **Fluence Labs**), which writes the grounded web search answer.
- **Cloud Agents (`agents_create`, `agents_send`) on `fluence-cloud`:** Forwards coding task prompts to isolated Cloud Agent virtual machines hosted on Fluence Cloud (run by **Fluence Labs**), where the user's configured AI model served via Fluence Inference (run by **Fluence Labs**) writes the agent response.
- **Direct API tools (no external AI model):** `read_url_markdown`, support ticket tools, and CPU VM, GPU Cloud, storage, and networking tools invoke deterministic **Fluence Labs** infrastructure APIs directly.

## Configuration

Provide one or both API keys in the Claude plugin settings:

- **Fluence Cloud API Key (`fluence_cloud_api_key`)** — create at <https://console.fluence.ai>
- **Fluence Inference API Key (`fluence_inference_api_key`)** — create at <https://inference.fluence.cloud/r/6xvt5mm99b>

## Example prompts

1. "List available Fluence GPU offers with at least 80 GiB VRAM and quote hourly pricing before creating anything."
2. "Estimate the monthly cost of an Ubuntu 24.04 CPU VM in Fluence Cloud using my active SSH keys."
3. "Fetch the Fluence MCP documentation page as Markdown with `read_url_markdown`, or run `web_search` for recent release notes."

## Troubleshooting

- **`401 Unauthorized`:** Verify `fluence_cloud_api_key` (from <https://console.fluence.ai>) for `fluence-cloud` tools and `fluence_inference_api_key` (from <https://inference.fluence.cloud/r/6xvt5mm99b>) for `fluence-inference` tools.
- **`busy` error on `fluence-cloud`:** Accounts allow 2 concurrent Cloud MCP requests; wait for the in-flight call to complete and retry with identical arguments and `requestKey`.
- **`managed_service_not_connected` on Cloud Agents:** Open the returned `connectUrl` in <https://console.fluence.ai> once to enable Cloud Agents on the account.

## Included skills

- `fluence-cloud` — provisioning, quoting, idempotency (`requestKey`), and teardown rules for CPU VMs, GPU Cloud, and Cloud Agents.
- `fluence-inference` — tool selection and usage rules for `read_url_markdown`, `web_search`, and support tickets.

## Links

- Documentation: <https://fluence.dev/docs/build_with_ai/mcp>
- Support: <https://github.com/fluencelabs/fluence-plugins/issues>
- Privacy Policy: <https://console.fluence.ai/files/FLUENCE_PRIVACY_POLICY.pdf>
- Terms of Service: <https://console.fluence.ai/files/FLUENCE_TERMS_OF_SERVICE.pdf>

## License

MIT
