use serde::Deserialize;
use std::{env, fs};
use zed::settings::ContextServerSettings;
use zed_extension_api::{
    self as zed, serde_json, Command, ContextServerConfiguration, ContextServerId, Project, Result,
};

const CLOUD_SERVER_ID: &str = "fluence-cloud";
const INFERENCE_SERVER_ID: &str = "fluence-inference";
const CLOUD_MCP_URL: &str = "https://api.fluence.dev/mcp";
const INFERENCE_MCP_URL: &str = "https://api.fluence.cloud/mcp";
const PLACEHOLDER_KEY: &str = "YOUR_FLUENCE_API_KEY";
const BRIDGE_FILENAME: &str = "fluence-mcp-bridge.mjs";
const BRIDGE_SOURCE: &str = include_str!("bridge.mjs");

const SETTINGS_SCHEMA: &str = r#"{
  "type": "object",
  "properties": {
    "fluence_api_key": {
      "type": "string",
      "description": "Fluence API key used to authenticate remote MCP calls."
    }
  },
  "required": ["fluence_api_key"],
  "additionalProperties": false
}"#;

#[derive(Debug, Default, Deserialize)]
struct FluenceContextServerSettings {
    fluence_api_key: Option<String>,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
struct EndpointSpec {
    url: &'static str,
    auth_mode: &'static str,
    key_portal: &'static str,
    installation_instructions: &'static str,
    default_settings: &'static str,
}

fn resolve_endpoint(server_id: &str) -> Result<EndpointSpec> {
    match server_id {
        CLOUD_SERVER_ID => Ok(EndpointSpec {
            url: CLOUD_MCP_URL,
            auth_mode: "x-api-key",
            key_portal: "https://console.fluence.ai",
            installation_instructions: include_str!(
                "../configuration/installation_instructions_cloud.md"
            ),
            default_settings: include_str!("../configuration/default_settings_cloud.jsonc"),
        }),
        INFERENCE_SERVER_ID => Ok(EndpointSpec {
            url: INFERENCE_MCP_URL,
            auth_mode: "bearer",
            key_portal: "https://inference.fluence.cloud/r/6xvt5mm99b",
            installation_instructions: include_str!(
                "../configuration/installation_instructions_inference.md"
            ),
            default_settings: include_str!("../configuration/default_settings_inference.jsonc"),
        }),
        other => Err(format!("Unknown Fluence context server id: `{other}`")),
    }
}

fn resolve_api_key(server_id: &str, settings: ContextServerSettings) -> Result<String> {
    let spec = resolve_endpoint(server_id)?;
    let env_fallback = settings
        .command
        .and_then(|cmd| cmd.env)
        .and_then(|mut map| map.remove("FLUENCE_API_KEY"));

    let from_settings = match settings.settings {
        Some(value) => {
            let parsed: FluenceContextServerSettings =
                serde_json::from_value(value).map_err(|err| err.to_string())?;
            parsed.fluence_api_key
        }
        None => None,
    };

    let candidate = from_settings
        .filter(|v| !v.trim().is_empty() && v.trim() != PLACEHOLDER_KEY)
        .or_else(|| {
            env_fallback.filter(|v| !v.trim().is_empty() && v.trim() != PLACEHOLDER_KEY)
        });

    match candidate {
        Some(key) => Ok(key.trim().to_string()),
        None => Err(format!(
            "Missing `fluence_api_key` for `{server_id}`. Set `context_servers.{server_id}.settings.fluence_api_key` in Zed settings.json (keys: {}).",
            spec.key_portal
        )),
    }
}

fn ensure_bridge_script() -> Result<String> {
    let path = env::current_dir()
        .map_err(|err| format!("failed to read extension working directory: {err}"))?
        .join(BRIDGE_FILENAME);
    let needs_write = match fs::read_to_string(&path) {
        Ok(existing) => existing != BRIDGE_SOURCE,
        Err(_) => true,
    };
    if needs_write {
        fs::write(&path, BRIDGE_SOURCE)
            .map_err(|err| format!("failed to write {BRIDGE_FILENAME}: {err}"))?;
    }
    Ok(path.to_string_lossy().to_string())
}

struct FluenceModelContextExtension;

impl zed::Extension for FluenceModelContextExtension {
    fn new() -> Self {
        Self
    }

    fn context_server_command(
        &mut self,
        context_server_id: &ContextServerId,
        project: &Project,
    ) -> Result<Command> {
        let server_id = context_server_id.as_ref();
        let spec = resolve_endpoint(server_id)?;
        let settings = ContextServerSettings::for_project(server_id, project)?;
        let api_key = resolve_api_key(server_id, settings)?;
        let bridge_path = ensure_bridge_script()?;

        Ok(Command {
            command: zed::node_binary_path()?,
            args: vec![bridge_path],
            env: vec![
                ("FLUENCE_MCP_URL".to_string(), spec.url.to_string()),
                (
                    "FLUENCE_MCP_AUTH_MODE".to_string(),
                    spec.auth_mode.to_string(),
                ),
                ("FLUENCE_API_KEY".to_string(), api_key),
            ],
        })
    }

    fn context_server_configuration(
        &mut self,
        context_server_id: &ContextServerId,
        _project: &Project,
    ) -> Result<Option<ContextServerConfiguration>> {
        let spec = resolve_endpoint(context_server_id.as_ref())?;
        Ok(Some(ContextServerConfiguration {
            installation_instructions: spec.installation_instructions.to_string(),
            default_settings: spec.default_settings.to_string(),
            settings_schema: SETTINGS_SCHEMA.to_string(),
        }))
    }
}

zed::register_extension!(FluenceModelContextExtension);

#[cfg(test)]
mod tests {
    use super::*;
    use zed::serde_json::{from_value, json};

    #[test]
    fn resolves_cloud_and_inference_endpoints() {
        let cloud = resolve_endpoint("fluence-cloud").unwrap();
        assert_eq!(cloud.url, "https://api.fluence.dev/mcp");
        assert_eq!(cloud.auth_mode, "x-api-key");

        let inference = resolve_endpoint("fluence-inference").unwrap();
        assert_eq!(inference.url, "https://api.fluence.cloud/mcp");
        assert_eq!(inference.auth_mode, "bearer");

        assert!(resolve_endpoint("unknown").is_err());
    }

    #[test]
    fn prefers_non_empty_settings_key_and_falls_back_to_command_env() {
        let from_settings: ContextServerSettings = from_value(json!({
            "command": { "env": { "FLUENCE_API_KEY": "env-key" } },
            "settings": { "fluence_api_key": "  settings-key  " }
        }))
        .unwrap();
        assert_eq!(
            resolve_api_key("fluence-cloud", from_settings).unwrap(),
            "settings-key"
        );

        let fallback: ContextServerSettings = from_value(json!({
            "command": { "env": { "FLUENCE_API_KEY": "env-key" } },
            "settings": { "fluence_api_key": "YOUR_FLUENCE_API_KEY" }
        }))
        .unwrap();
        assert_eq!(
            resolve_api_key("fluence-inference", fallback).unwrap(),
            "env-key"
        );
    }

    #[test]
    fn rejects_missing_or_placeholder_credentials() {
        let missing: ContextServerSettings = from_value(json!({
            "settings": { "fluence_api_key": "YOUR_FLUENCE_API_KEY" }
        }))
        .unwrap();
        let err = resolve_api_key("fluence-cloud", missing).unwrap_err();
        assert!(err.contains("fluence_api_key"), "{err}");
        assert!(err.contains("console.fluence.ai"), "{err}");
    }
}
