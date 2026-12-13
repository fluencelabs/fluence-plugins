# Fluence MCP Extension for Zed

Connects Zed's Agent Panel to both production Fluence MCP servers:

- `fluence-cloud` (`https://api.fluence.dev/mcp`, `X-API-KEY` header) — CPU virtual machines, disks, VPCs, GPU Cloud instances and volumes, and Cloud Agents.
- `fluence-inference` (`https://api.fluence.cloud/mcp`, `Authorization: Bearer` header) — `read_url_markdown`, `web_search`, and Fluence Inference support tickets.

## Configuration

Add your API key under `context_servers` in Zed `settings.json`:

```json
{
  "context_servers": {
    "fluence-cloud": {
      "settings": {
        "fluence_api_key": "YOUR_FLUENCE_CLOUD_API_KEY"
      }
    },
    "fluence-inference": {
      "settings": {
        "fluence_api_key": "YOUR_FLUENCE_INFERENCE_API_KEY"
      }
    }
  }
}
```

- Fluence Cloud API keys (`fl_v1_...`): <https://console.fluence.ai>
- Fluence Inference API keys: <https://inference.fluence.cloud/r/6xvt5mm99b>
