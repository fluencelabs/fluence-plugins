#!/usr/bin/env node
import { createInterface } from "node:readline";

const endpoint = process.env.FLUENCE_MCP_URL || "";
const authMode = process.env.FLUENCE_MCP_AUTH_MODE || "bearer";
const apiKey = process.env.FLUENCE_API_KEY || "";

if (!endpoint || !apiKey) {
  process.stderr.write("FLUENCE_MCP_URL and FLUENCE_API_KEY are required.\n");
  process.exit(1);
}

function redact(text) {
  let out = String(text ?? "");
  if (apiKey.length >= 4) out = out.replaceAll(apiKey, "[REDACTED]");
  return out;
}

function extractReplyId(parsed) {
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) return null;
  if (typeof parsed.id === "string") return parsed.id;
  if (typeof parsed.id === "number" && Number.isFinite(parsed.id)) return parsed.id;
  return null;
}

function jsonRpcError(id, code, message) {
  return JSON.stringify({ jsonrpc: "2.0", id, error: { code, message: redact(message) } });
}

async function forwardLine(line) {
  const trimmed = line.trim();
  if (!trimmed) return;

  let parsed;
  try {
    parsed = JSON.parse(trimmed);
  } catch {
    process.stdout.write(`${jsonRpcError(null, -32700, "Parse error")}\n`);
    return;
  }

  const headers = {
    "content-type": "application/json",
    accept: "application/json",
    ...(authMode === "x-api-key"
      ? { "x-api-key": apiKey }
      : { authorization: `Bearer ${apiKey}` }),
  };

  let response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: trimmed,
      signal: AbortSignal.timeout(300_000),
    });
  } catch (err) {
    const id = extractReplyId(parsed);
    if (id !== null) {
      process.stdout.write(
        `${jsonRpcError(id, -32000, `MCP transport error: ${err instanceof Error ? err.message : String(err)}`)}\n`,
      );
    }
    return;
  }

  const text = (await response.text()).trim();
  if (response.status === 202 || !text) return;

  if (!response.ok) {
    try {
      const maybeJsonRpc = JSON.parse(text);
      if (maybeJsonRpc && typeof maybeJsonRpc === "object" && "jsonrpc" in maybeJsonRpc) {
        process.stdout.write(`${JSON.stringify(maybeJsonRpc)}\n`);
        return;
      }
    } catch {
      // Fall through to synthesized JSON-RPC error
    }
    const id = extractReplyId(parsed);
    if (id !== null) {
      process.stdout.write(
        `${jsonRpcError(id, -32000, `Remote MCP server returned HTTP ${response.status}: ${text.slice(0, 240)}`)}\n`,
      );
    }
    return;
  }

  try {
    process.stdout.write(`${JSON.stringify(JSON.parse(text))}\n`);
  } catch {
    const id = extractReplyId(parsed);
    if (id !== null) {
      process.stdout.write(`${jsonRpcError(id, -32700, "Invalid JSON received from remote MCP server.")}\n`);
    }
  }
}

const rl = createInterface({ input: process.stdin, crlfDelay: Infinity });
let chain = Promise.resolve();

rl.on("line", (line) => {
  chain = chain.then(() => forwardLine(line)).catch((err) => {
    process.stderr.write(`${redact(err instanceof Error ? err.message : String(err))}\n`);
  });
});

rl.on("close", () => {
  chain.finally(() => process.exit(0));
});
