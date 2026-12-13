---
name: fluence-cloud
description: Provision and manage Fluence CPU virtual machines, disks, networks, GPU Cloud instances and persistent volumes, and Cloud Agents through the Fluence Cloud MCP server (https://api.fluence.dev/mcp).
---

# Fluence Cloud MCP

Server URL: `https://api.fluence.dev/mcp` (Streamable HTTP authenticated via the plugin's `fluence_cloud_api_key` setting; no `Authorization` header, no URL query string, no browser `Origin` header).

## Mandatory operational rules

- **Confirm billable and destructive actions with the user before calling:** `provision_vm`, `terminate_vm`, `create_storage`, `delete_storage`, `create_public_ip`, `delete_public_ip`, `gpu_createGpuInstance`, `gpu_deleteGpuInstance`, `gpu_createGpuVolume`, `agents_create`, `agents_stop`, `agents_delete_preset`, `detach_vm_security_group`.
- **Idempotency (`requestKey`):** Always include a deterministic `1..128` char `[A-Za-z0-9._:-]+` `requestKey` on `create_vm`, `create_storage`, `create_vm_data_disk`, `create_vm_boot_disk`, `create_public_ip`, `create_vpc`, `create_subnet`, `create_security_group`, `terminate_vm`, `gpu_createGpuInstance`, `gpu_createGpuVolume`, `agents_create`, and `agents_send`. On timeout or unknown outcome, retry with the identical `requestKey` and arguments. On a refused `gpu_createGpuInstance` (`insufficient_balance`, `no_offer_matches`), fix the cause and generate a fresh `requestKey`.
- **Concurrency:** Each account runs at most 2 concurrent MCP calls. On `busy`, wait for an in-flight call to complete and retry with identical arguments (`busy` calls never started).

## CPU VM workflow

1. Discover locations, offerings, images, and SSH keys: `list_clusters` -> `list_vm_offerings` -> `list_images` -> `list_ssh_keys`.
2. Estimate cost before provisioning: `estimate_vm` (requires `sshKeyIds`).
3. Create unbilled draft: `create_vm` (`requestKey`, `spec`). Omitting `sshKeyIds` attaches all active account SSH keys; `[]` attaches none.
4. Start VM and billing: `provision_vm` (`vmId`).
5. Poll `get_vm` and `list_vm_interfaces` until `assignedIps` is non-empty (`launched` can precede IP assignment).
6. Tear down cleanly: `terminate_vm` stops compute, while disks and public IPs remain billed until removed via `delete_storage` and `delete_public_ip` (use `discard_vm` for unprovisioned drafts).

## GPU Cloud workflow

- Requires `gpu:read` for discovery/quotes and `gpu:write` for mutations.
- Find offers via `gpu_pickGpuOffers` (`minVramGib`) or `gpu_listGpuOffers` / `gpu_getGpuOfferFacets`.
- Always call `gpu_quoteGpuInstance` before `gpu_createGpuInstance` with identical `requirements` and workload to inspect `perHour` and `minimumCharge`.
- For persistent storage: `gpu_listGpuVolumeOffers` -> `gpu_quoteGpuVolume` -> `gpu_createGpuVolume` -> attach via `requirements.volumes` at creation or `gpu_attachGpuVolume` (`live` volumes only; unmount inside guest before `gpu_detachGpuVolume`).
- Poll `gpu_getGpuInstance` after `gpu_deleteGpuInstance` until `isTerminal` is `true`.

## Cloud Agents workflow

- Requires Cloud Agents connected once in `https://console.fluence.ai` (`managed_service_not_connected` returns `connectUrl`).
- Prompts sent via `agents_create` and `agents_send` execute in remote Cloud Agent VMs hosted on Fluence Cloud (run by Fluence Labs), where the configured AI model on Fluence Inference (run by Fluence Labs) writes the agent response.
- Scopes: `agents:read` (`agents_list`, `agents_get`, `agents_messages`, `agents_log`, `agents_events`, `agents_list_presets`, `agents_list_environments`), `agents:run` (`agents_create`, `agents_send`, `agents_interrupt`, `agents_stop`), `agents:write` (preset mutations).
