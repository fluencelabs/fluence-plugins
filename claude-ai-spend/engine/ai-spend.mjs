// packages/claude-ai-spend/src/helper.ts
import { spawn } from "node:child_process";
import { text as readAll } from "node:stream/consumers";

// packages/bb-plugin-ai-spend/core/ranking.mjs
import { randomBytes } from "node:crypto";
import { chmodSync, mkdirSync as mkdirSync2, readFileSync as readFileSync2, renameSync as renameSync2, rmSync, writeFileSync as writeFileSync2 } from "node:fs";
import os2 from "node:os";
import path2 from "node:path";

// packages/bb-plugin-ai-spend/core/family-names.mjs
var FAMILIES = {
  a: "Anthropic",
  b: "DeepSeek",
  c: "GLM",
  d: "GPT",
  e: "Gemini",
  f: "Gemma",
  g: "Grok",
  h: "Kimi",
  i: "Llama",
  j: "MiMo",
  k: "MiniMax",
  l: "Mistral",
  m: "Other",
  n: "Qwen"
};
var familyCode = (family) => Object.keys(FAMILIES).find((letter) => FAMILIES[letter] === family) ?? "m";
function classifyModelFamily(modelSlug) {
  const slug = String(modelSlug ?? "").trim().toLowerCase().replace(/^(?:(?:fluence(?:-anthropic)?|codex|opencode|claude-code|justprosh|openrouter)\/)+/, "");
  if (/claude|anthropic|^(opus|sonnet|haiku)\b/.test(slug)) return "Anthropic";
  if (/gpt|codex|(?:^|[/_-])o[134](?:$|[-_])/.test(slug)) return "GPT";
  if (slug.includes("gemini")) return "Gemini";
  if (slug.includes("deepseek")) return "DeepSeek";
  if (/glm|zhipu|z-ai\//.test(slug)) return "GLM";
  if (/kimi|moonshot/.test(slug)) return "Kimi";
  if (/qwen|qwq/.test(slug)) return "Qwen";
  if (slug.includes("grok")) return "Grok";
  if (slug.includes("minimax")) return "MiniMax";
  if (/mistral|codestral|devstral/.test(slug)) return "Mistral";
  if (slug.includes("llama")) return "Llama";
  if (slug.includes("gemma")) return "Gemma";
  if (slug.includes("mimo")) return "MiMo";
  return "Other";
}
function computeTokenHeatLevel(totalTokens) {
  if (!Number.isFinite(totalTokens) || totalTokens <= 0) return 0;
  if (totalTokens < 2e6) return 1;
  if (totalTokens < 25e6) return 2;
  if (totalTokens < 12e7) return 3;
  if (totalTokens < 5e8) return 4;
  return 5;
}

// packages/bb-plugin-ai-spend/core/codes.mjs
var TOOLS = {
  cx: ["codex", "Codex"],
  cl: ["claude", "Claude Code"],
  ag: ["antigravity", "Antigravity"],
  gm: ["gemini", "Gemini CLI"],
  gk: ["grok", "Grok"],
  oc: ["opencode", "OpenCode"],
  cp: ["copilot", "Copilot"],
  cn: ["cline", "Cline"],
  rc: ["roo-code", "Roo Code"],
  pi: ["pi", "Pi"],
  xx: ["other", "Other"]
};
var APIS = {
  fc: ["fluence", "Fluence"],
  jp: ["justprosh", "JustProsh"],
  or: ["openrouter", "OpenRouter"],
  ds: ["deepseek", "DeepSeek API"],
  an: ["anthropic-api", "Anthropic API"],
  oa: ["openai-native", "OpenAI API"],
  tg: ["together", "Together"],
  fw: ["fireworks", "Fireworks"],
  gq: ["groq", "Groq"],
  ms: ["mistral", "Mistral"],
  xa: ["xai", "xAI"],
  pp: ["perplexity", "Perplexity"],
  cb: ["cerebras", "Cerebras"],
  sn: ["sambanova", "SambaNova"],
  di: ["deepinfra", "DeepInfra"],
  nv: ["novita", "Novita"],
  sf: ["siliconflow", "SiliconFlow"],
  nb: ["nebius", "Nebius"],
  hb: ["hyperbolic", "Hyperbolic"],
  ps: ["parasail", "Parasail"],
  bt: ["baseten", "Baseten"],
  rp: ["replicate", "Replicate"],
  mn: ["moonshot", "Moonshot"],
  zh: ["zhipu", "Zhipu"],
  zi: ["zai", "Z.ai"],
  dc: ["dashscope", "DashScope"],
  al: ["alibaba", "Alibaba"],
  vl: ["volcengine", "Volcengine"],
  mm: ["minimax", "MiniMax"],
  xx: ["other", "Other API"]
};
var API_ALIASES = {
  "fluence-anthropic": "fluence",
  anthropic: "anthropic-api",
  togetherai: "together",
  "fireworks-ai": "fireworks"
};
var PLANS = ["Plan", "Free", "Plus", "Pro", "Max", "Team", "Enterprise", "Ultra", "—"];
function codeOf(table, id) {
  return Object.keys(table).find((code) => table[code][0] === id) ?? "xx";
}
var toolCode = (id) => codeOf(TOOLS, id);
var apiCode = (id) => codeOf(APIS, API_ALIASES[id] ?? id);

// packages/bb-plugin-ai-spend/core/spend-engine.mjs
import { execFile } from "node:child_process";
import { createHash } from "node:crypto";
import {
  createReadStream,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  statSync as statSync2,
  writeFileSync
} from "node:fs";
import os from "node:os";
import path from "node:path";
import { createInterface } from "node:readline";
import { Readable } from "node:stream";
import { promisify } from "node:util";
import * as zlib from "node:zlib";

// packages/bb-plugin-ai-spend/core/antigravity.mjs
import { statSync } from "node:fs";
import { setImmediate } from "node:timers/promises";
var conversations = /* @__PURE__ */ new Map();
function clearAntigravityCache() {
  conversations.clear();
}
function fields(bytes, wanted) {
  if (!(bytes instanceof Uint8Array)) return null;
  let pos = 0;
  function varint() {
    let n = 0;
    for (let shift = 0; shift < 70 && pos < bytes.length; shift += 7) {
      const byte = bytes[pos++];
      n += (byte & 127) * 2 ** shift;
      if (byte < 128) return n;
    }
    return NaN;
  }
  const result = {};
  while (pos < bytes.length) {
    const tag = varint();
    if (!Number.isSafeInteger(tag) || tag < 8 || tag > 4294967295) return null;
    const field = tag >>> 3;
    const type = tag & 7;
    const keep = wanted.includes(field);
    if (type === 0) {
      const value = varint();
      if (!Number.isFinite(value) || keep && !Number.isSafeInteger(value)) return null;
      if (keep) result[field] = value;
    } else if (type === 2 || type === 1 || type === 5) {
      const length = type === 2 ? varint() : type === 1 ? 8 : 4;
      if (!Number.isSafeInteger(length) || length > bytes.length - pos) return null;
      if (keep && type === 2) result[field] = bytes.subarray(pos, pos + length);
      pos += length;
    } else {
      return null;
    }
  }
  return result;
}
async function readConversation(filePath) {
  const { DatabaseSync } = await import("node:sqlite");
  const db = new DatabaseSync(filePath, { readOnly: true });
  const models = /* @__PURE__ */ new Map();
  const calls = [];
  try {
    db.exec("BEGIN");
    for (const { data } of db.prepare("SELECT data FROM gen_metadata").iterate()) {
      const chat = fields(fields(data, [1])?.[1], [4, 19, 21]);
      const model = fields(chat?.[4], [1])?.[1];
      const name = chat?.[19] ?? chat?.[21];
      if (Number.isSafeInteger(model) && name instanceof Uint8Array && name.length <= 256) {
        models.set(model, Buffer.from(name).toString("utf8"));
      }
    }
    const steps = db.prepare("SELECT metadata FROM steps WHERE step_type IN (15, 23)");
    for (const { metadata } of steps.iterate()) {
      const step = fields(metadata, [1, 9]);
      const seconds = fields(step?.[1], [1])?.[1];
      const usage = fields(step?.[9], [1, 2, 3, 4, 5, 11]);
      const id = usage?.[11];
      if (!Number.isSafeInteger(seconds) || seconds <= 0 || seconds > 253402300799 || !(id instanceof Uint8Array) || !id.length || id.length > 256) continue;
      const { 1: model, 2: prompt = 0, 3: output = 0, 4: write = 0, 5: read = 0 } = usage;
      if (![prompt, output, write, read].every(Number.isSafeInteger)) continue;
      const input = prompt + write + read;
      if (!Number.isSafeInteger(input + output) || input + output === 0) continue;
      calls.push({
        id: Buffer.from(id).toString("hex"),
        model,
        timestampMs: seconds * 1e3,
        inputTokens: input,
        outputTokens: output,
        cachedTokens: read
      });
    }
  } finally {
    db.close();
  }
  return { models, calls };
}
async function readAntigravityCalls(files) {
  const active = new Set(files.map((file) => file.filePath));
  for (const key of conversations.keys()) {
    if (!active.has(key)) conversations.delete(key);
  }
  const unique = /* @__PURE__ */ new Map();
  const names = /* @__PURE__ */ new Map();
  let opened = 0;
  for (const { filePath, size, mtimeMs } of files) {
    let snapshot2 = conversations.get(filePath);
    try {
      const wal = statSync(filePath + "-wal", { throwIfNoEntry: false });
      const version = [size, mtimeMs, wal?.size, wal?.mtimeMs].join(":");
      if (snapshot2?.version !== version) {
        if (++opened % 12 === 0) await setImmediate();
        snapshot2 = { version, ...await readConversation(filePath) };
        conversations.set(filePath, snapshot2);
      }
    } catch {
      conversations.delete(filePath);
      continue;
    }
    for (const [model, name] of snapshot2.models) names.set(model, name);
    for (const call2 of snapshot2.calls) unique.set(call2.id, call2);
  }
  return Array.from(unique.values(), ({ timestampMs, model, inputTokens, outputTokens, cachedTokens }) => ({
    timestampMs,
    model: names.get(model),
    inputTokens,
    outputTokens,
    cachedTokens
  }));
}

// packages/bb-plugin-ai-spend/core/format.mjs
var SHORT_MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
function formatUsd(value) {
  const n = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (n === 0) return "$0";
  if (n >= 1e3) return `$${Math.round(n).toLocaleString("en-US")}`;
  if (n >= 20) return `$${Math.round(n)}`;
  return `$${n.toFixed(2)}`;
}
function formatTokens(count2) {
  const n = Number.isFinite(count2) ? Math.max(0, count2) : 0;
  if (n === 0) return "0";
  if (n >= 1e9) {
    const v = n / 1e9;
    return `${v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(1) : v.toFixed(2)}B`;
  }
  if (n >= 1e6) {
    const v = n / 1e6;
    return `${v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(1) : v.toFixed(2)}M`;
  }
  if (n >= 1e3) {
    const v = n / 1e3;
    return `${v >= 100 ? Math.round(v) : v >= 10 ? v.toFixed(1) : v.toFixed(2)}K`;
  }
  return String(Math.round(n));
}
function formatShortDateUtc(input) {
  const d = typeof input === "string" && /^\d{4}-\d{2}-\d{2}$/.test(input) ? /* @__PURE__ */ new Date(`${input}T00:00:00.000Z`) : new Date(input);
  if (Number.isNaN(d.getTime())) return "";
  return `${SHORT_MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}

// packages/bb-plugin-ai-spend/core/spend-engine.mjs
var execFileAsync = promisify(execFile);
var DEFAULT_BASE_URL = "https://api.fluence.cloud/v1";
var FLUENCE_SIGNUP_URL = "https://inference.fluence.cloud/r/6xvt5mm99b";
var FLUENCE_INIT_CMD = "npx fluence-ai init";
var FLUENCE_UNAVAILABLE = "fluence_unavailable";
var PERIOD_KEYS = (
  /** @type {const} */
  ["all", "30d", "7d", "today"]
);
var DAY_MS = 864e5;
var ACTIVITY_DAYS = 52 * 7;
var CATALOG_CACHE_TTL_MS = 6e4;
var EXCLUDED_EXTERNAL_PROVIDERS = /* @__PURE__ */ new Set([
  "fluence",
  "fluence-anthropic",
  "openai",
  "openai-oauth",
  "openai-codex",
  "github-copilot",
  "copilot",
  "google",
  "google-vertex-oauth",
  "claude-code",
  "codex",
  "chatgpt",
  "vscode-lm",
  "ollama",
  "lmstudio"
]);
var KNOWN_METERED_PROVIDERS = /* @__PURE__ */ new Set([
  "justprosh",
  "openrouter",
  "deepseek",
  "together",
  "togetherai",
  "fireworks",
  "fireworks-ai",
  "groq",
  "mistral",
  "xai",
  "perplexity",
  "cerebras",
  "sambanova",
  "deepinfra",
  "novita",
  "siliconflow",
  "nebius",
  "hyperbolic",
  "parasail",
  "baseten",
  "replicate",
  "moonshot",
  "moonshotai",
  "chutes",
  "featherless",
  "cohere",
  "bedrock",
  "vertex",
  "azure",
  "zhipu",
  "zai",
  "dashscope",
  "alibaba",
  "volcengine",
  "minimax",
  "openai-native",
  "anthropic-api"
]);
var PROVIDER_DISPLAY_NAMES = {
  other: "Other API",
  fluence: "Fluence",
  "fluence-anthropic": "Fluence",
  justprosh: "JustProsh",
  openrouter: "OpenRouter",
  deepseek: "DeepSeek API",
  anthropic: "Anthropic API",
  "anthropic-api": "Anthropic API",
  "openai-native": "OpenAI API",
  together: "Together",
  togetherai: "Together",
  fireworks: "Fireworks",
  "fireworks-ai": "Fireworks",
  groq: "Groq",
  mistral: "Mistral",
  xai: "xAI",
  perplexity: "Perplexity",
  cerebras: "Cerebras",
  sambanova: "SambaNova",
  deepinfra: "DeepInfra",
  novita: "Novita",
  siliconflow: "SiliconFlow",
  nebius: "Nebius",
  hyperbolic: "Hyperbolic",
  parasail: "Parasail",
  baseten: "Baseten",
  replicate: "Replicate",
  moonshot: "Moonshot",
  zhipu: "Zhipu",
  zai: "Z.ai",
  dashscope: "DashScope",
  alibaba: "Alibaba",
  volcengine: "Volcengine",
  minimax: "MiniMax",
  opencode: "OpenCode Zen",
  huggingface: "Hugging Face",
  "vercel-ai-gateway": "Vercel AI Gateway"
};
var KEYCHAIN_SERVICES = ["fluence-ai-api-key", "codex-fluence-api-key"];
var REASONING_SUFFIX_RE = /(?:-(?:xhigh|very-high|high|medium|med|low|minimal|thinking|reasoning)|:(?:thinking|reasoning|extended))$/i;
var catalogCache = /* @__PURE__ */ new Map();
var fileScanCache = /* @__PURE__ */ new Map();
var SCAN_INDEX = { version: 7, file: "scan-index-v7.json", saveEveryMs: 5 * 6e4 };
var diskIndexLoaded = false;
var diskIndexSavedAt = 0;
var scanTimeZone;
function clearFileScanCache() {
  fileScanCache.clear();
  clearAntigravityCache();
  diskIndexLoaded = false;
  diskIndexSavedAt = 0;
}
function ensureDiskScanIndexLoaded(homeDir) {
  if (diskIndexLoaded) return;
  diskIndexLoaded = true;
  try {
    const indexPath = path.join(homeDir, ".cache", "ai-spend", SCAN_INDEX.file);
    if (!existsSync(indexPath)) return;
    const raw = JSON.parse(readFileSync(indexPath, "utf8"));
    if (!raw || typeof raw !== "object" || raw.version !== SCAN_INDEX.version || raw.timeZone !== scanTimeZone || !raw.files || typeof raw.files !== "object") {
      return;
    }
    for (const [k, v] of Object.entries(raw.files)) {
      if (v && typeof v === "object" && typeof v.mtimeMs === "number" && typeof v.size === "number" && Array.isArray(v.days)) {
        fileScanCache.set(k, v);
      }
    }
  } catch {
  }
}
function saveDiskScanIndex(homeDir) {
  if (Date.now() - diskIndexSavedAt < SCAN_INDEX.saveEveryMs) return;
  try {
    const dir = path.join(homeDir, ".cache", "ai-spend");
    mkdirSync(dir, { recursive: true, mode: 448 });
    const indexPath = path.join(dir, SCAN_INDEX.file);
    const draft = `${indexPath}.${process.pid}`;
    writeFileSync(draft, JSON.stringify({
      version: SCAN_INDEX.version,
      timeZone: scanTimeZone,
      files: Object.fromEntries(fileScanCache)
    }), { mode: 384 });
    renameSync(draft, indexPath);
    diskIndexSavedAt = Date.now();
  } catch {
  }
}
function formatBalanceUsd(value) {
  const n = Number.isFinite(value) ? Math.max(0, value) : 0;
  if (n >= 1e3) return `$${n.toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
  return `$${n.toFixed(2)}`;
}
var RATE_USD_FORMAT = new Intl.NumberFormat("en-US", {
  style: "currency",
  currency: "USD",
  minimumFractionDigits: 2,
  maximumFractionDigits: 4
});
function formatTokensLabel(count2) {
  return `${formatTokens(count2)} tok`;
}
function localDayString(input) {
  const d = input instanceof Date ? input : new Date(input);
  const month = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${d.getFullYear()}-${month}-${day}`;
}
function shiftUtcDay(dayStr, deltaDays) {
  const ms = Date.parse(`${dayStr}T00:00:00.000Z`);
  return new Date(ms + deltaDays * DAY_MS).toISOString().slice(0, 10);
}
function computePeriodBounds(nowInput = /* @__PURE__ */ new Date()) {
  const today = localDayString(nowInput);
  const toMs = Date.parse(`${shiftUtcDay(today, 1)}T00:00:00`);
  const make = (offsetDays) => {
    const from = shiftUtcDay(today, -offsetDays);
    return {
      from,
      to: today,
      fromMs: Date.parse(`${from}T00:00:00`),
      toMs
    };
  };
  return {
    all: make(ACTIVITY_DAYS - 1),
    "30d": make(29),
    "7d": make(6),
    today: make(0)
  };
}
function displayProviderName(providerId) {
  const key = String(providerId || "").trim().toLowerCase();
  if (!key) return "External API";
  if (PROVIDER_DISPLAY_NAMES[key]) return PROVIDER_DISPLAY_NAMES[key];
  return key.split(/[-_\s]+/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
}
function hoverProviderName(providerId) {
  const full = displayProviderName(providerId);
  return full.replace(/\s+API$/i, "");
}
function formatDailyHover(day) {
  const hasUnifiedTokenFields = day.totalTokens !== void 0 || day.inputTokens !== void 0 || day.outputTokens !== void 0;
  if (hasUnifiedTokenFields) {
    const inputTokens = Math.max(0, Number(day.inputTokens || 0));
    const outputTokens = Math.max(0, Number(day.outputTokens || 0));
    const apiSpendUsd = Math.max(0, Number(day.apiSpendUsd ?? day.fluenceUsd ?? 0));
    const totalTokens = day.totalTokens ?? inputTokens + outputTokens;
    const parts2 = totalTokens > 0 ? [formatTokensLabel(totalTokens)] : [];
    if (inputTokens > 0 || outputTokens > 0) {
      parts2.push(`${formatTokens(inputTokens)} in`);
      parts2.push(`${formatTokens(outputTokens)} out`);
    }
    if (apiSpendUsd > 0) {
      parts2.push(`${formatUsd(apiSpendUsd)} API`);
    }
    if (parts2.length === 0) return `${day.label} · 0 tok`;
    return `${day.label} · ${parts2.join(" · ")}`;
  }
  const parts = [];
  if ((day.fluenceUsd ?? 0) > 0) {
    parts.push(`${formatUsd(day.fluenceUsd ?? 0)} Fluence`);
  }
  const externalEntries = Object.entries(day.externalByProvider ?? {}).filter(([, amount]) => Number.isFinite(amount) && amount > 0).sort((a, b) => b[1] - a[1]);
  for (const [providerId, amount] of externalEntries) {
    parts.push(`${formatUsd(amount)} ${hoverProviderName(providerId)}`);
  }
  if (parts.length === 0) return `${day.label} · $0`;
  return `${day.label} · ${parts.join(" + ")}`;
}
function parseRate(value, fallback = 0) {
  if (value === null || value === void 0 || value === "") return fallback;
  const n = Number(value);
  return Number.isFinite(n) && n >= 0 ? n : fallback;
}
function normalizeRates(rates) {
  if (!rates || typeof rates !== "object") return null;
  const input = parseRate(rates.input ?? rates.prompt, NaN);
  const output = parseRate(rates.output ?? rates.completion, NaN);
  if (!Number.isFinite(input) || !Number.isFinite(output)) return null;
  const cacheRead = parseRate(rates.cache_read ?? rates.cacheRead ?? rates.cached_input ?? rates.input_cache_read, input);
  const cacheWrite = parseRate(rates.cache_write ?? rates.cacheWrite ?? rates.input_cache_write, input);
  return { input, output, cacheRead, cacheWrite };
}
function stripModelReasoningSuffix(raw) {
  let slug = String(raw || "").trim().toLowerCase();
  while (REASONING_SUFFIX_RE.test(slug)) {
    slug = slug.replace(REASONING_SUFFIX_RE, "");
  }
  return slug;
}
function matchCatalogModel(modelSlug, catalog) {
  if (!modelSlug || !Array.isArray(catalog) || catalog.length === 0) return null;
  const rawLower = String(modelSlug).trim().toLowerCase();
  const bareRaw = rawLower.includes("/") ? rawLower.slice(rawLower.indexOf("/") + 1) : rawLower;
  const strippedFull = stripModelReasoningSuffix(rawLower);
  const strippedBare = stripModelReasoningSuffix(bareRaw);
  const indexed = [];
  for (const model of catalog) {
    if (!model || typeof model.id !== "string") continue;
    const id = model.id.toLowerCase();
    const bare = id.includes("/") ? id.slice(id.indexOf("/") + 1) : id;
    indexed.push({ model, id, bare });
  }
  for (const candidate of [rawLower, strippedFull]) {
    const exact = indexed.find((item) => item.id === candidate);
    if (exact) return exact.model;
  }
  for (const candidate of [bareRaw, strippedBare]) {
    const bareMatch = indexed.find((item) => item.bare === candidate);
    if (bareMatch) return bareMatch.model;
  }
  const normTarget = strippedBare.replace(/[._]/g, "-");
  const normalizedMatch = indexed.find((item) => item.bare.replace(/[._]/g, "-") === normTarget);
  if (normalizedMatch) return normalizedMatch.model;
  return null;
}
function priceTokensAgainstCatalog(tokens, catalogModel) {
  const uncachedInput = Math.max(0, Number(tokens.uncachedInput || 0));
  const cacheRead = Math.max(0, Number(tokens.cacheRead || 0));
  const cacheWrite = Math.max(0, Number(tokens.cacheWrite || 0));
  const output = Math.max(0, Number(tokens.output || 0)) + Math.max(0, Number(tokens.reasoning || 0));
  const fluenceRates = normalizeRates(catalogModel?.pricing);
  const discount = Number(catalogModel?.discount_percent) || 0;
  const listRates = normalizeRates(catalogModel?.list_pricing) ?? (fluenceRates && discount > 0 && discount < 99 ? Object.fromEntries(Object.entries(fluenceRates).map(([kind, rate]) => [kind, rate / (1 - discount / 100)])) : fluenceRates);
  if (!fluenceRates || !listRates) {
    return { externalCost: 0, fluenceCost: 0, wouldSave: 0, matched: false };
  }
  const calc = (r) => (uncachedInput * r.input + cacheRead * r.cacheRead + cacheWrite * r.cacheWrite + output * r.output) / 1e6;
  const externalCost = calc(listRates);
  const fluenceCost = calc(fluenceRates);
  const wouldSave = Math.max(0, externalCost - fluenceCost);
  return { externalCost, fluenceCost, wouldSave, matched: true };
}
function isFreeModel(providerId, modelId) {
  const slug = String(modelId || "").trim().toLowerCase();
  const prov = String(providerId || "").trim().toLowerCase();
  if (!slug) return false;
  if (slug.endsWith(":free") || slug.endsWith("-free") || slug === "free") return true;
  if (prov === "opencode" && (slug.includes("free") || slug.endsWith("-free"))) return true;
  return false;
}
function readJsonSafe(filePath) {
  try {
    if (!filePath || !existsSync(filePath)) return null;
    return JSON.parse(readFileSync(filePath, "utf8"));
  } catch {
    return null;
  }
}
function readSettings(filePath) {
  try {
    const outsideStrings = (text2, pattern) => text2.replace(pattern, (found) => found[0] === '"' ? found : "");
    const text = readFileSync(filePath, "utf8").replace(/^\uFEFF/, "");
    const bare = outsideStrings(text, /"(?:\\.|[^"\\])*"|\/\/[^\r\n]*|\/\*[\s\S]*?\*\//g);
    return JSON.parse(outsideStrings(bare, /"(?:\\.|[^"\\])*"|,(?=\s*[}\]])/g));
  } catch {
    return null;
  }
}
function readOpenCodeSettings(configPath) {
  const isRecord = (value) => Boolean(value) && typeof value === "object" && !Array.isArray(value);
  const merge = (under, over) => isRecord(under) && isRecord(over) ? Object.fromEntries([.../* @__PURE__ */ new Set([...Object.keys(under), ...Object.keys(over)])].map((key) => [key, key in over ? merge(under[key], over[key]) : under[key]])) : over;
  const files = [configPath, ...path.basename(configPath) === "opencode.json" ? [`${configPath}c`] : []].map(readSettings).filter(isRecord);
  return files.length > 0 ? files.reduce(merge) : null;
}
function normalizeLiteralKey(value) {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("{env:") || /^[$!]/.test(trimmed)) return null;
  return trimmed;
}
async function resolveFluenceApiKey(options = {}) {
  const fromSetting = normalizeLiteralKey(options.settingApiKey);
  if (fromSetting) return { apiKey: fromSetting, source: "setting" };
  const env = options.env ?? process.env;
  const fromEnv = normalizeLiteralKey(env?.FLUENCE_API_KEY);
  if (fromEnv) return { apiKey: fromEnv, source: "env" };
  const platform = options.platform ?? process.platform;
  const execImpl = options.execFileImpl ?? execFileAsync;
  if (platform === "darwin") {
    for (const service of KEYCHAIN_SERVICES) {
      try {
        const { stdout } = await execImpl(
          "/usr/bin/security",
          ["find-generic-password", "-s", service, "-w"],
          { encoding: "utf8", timeout: 2e3 }
        );
        const key = normalizeLiteralKey(stdout);
        if (key) return { apiKey: key, source: "keychain" };
      } catch {
      }
    }
  }
  const homeDir = options.homeDir ?? os.homedir();
  const configPath = options.opencodeConfigPath ?? xdgFile(options, "XDG_CONFIG_HOME", ".config", "opencode", "opencode.json");
  const config = readOpenCodeSettings(configPath);
  for (const entry of [config?.providers?.fluence, config?.provider?.fluence]) {
    const url = openCodeBaseUrl(entry);
    if (url && !isFluenceUrl(url, options.baseUrl)) continue;
    const key = [entry?.settings?.apiKey, entry?.options?.apiKey, entry?.apiKey].map(normalizeLiteralKey).find(Boolean);
    if (key) return { apiKey: key, source: "opencode" };
  }
  const { auth, providers } = readPiSetup(piAgentDir(homeDir, envOf(options)), options.baseUrl);
  if (piBaseUrls(providers.fluence).every((url) => isFluenceUrl(url, options.baseUrl))) {
    const key = normalizeLiteralKey(auth.fluence?.key) ?? normalizeLiteralKey(providers.fluence?.apiKey);
    if (key) return { apiKey: key, source: "pi" };
  }
  return { apiKey: null, source: null };
}
function isFluenceUrl(url, baseUrl) {
  const plain = (value) => String(value ?? "").trim().replace(/\/+$/, "").toLowerCase();
  return /^https:\/\/api\.fluence\.cloud(:443)?(\/|$)/.test(plain(url)) || Boolean(baseUrl && plain(url) === plain(baseUrl));
}
var isFluenceName = (providerId) => providerId === "fluence" || providerId === "fluence-anthropic";
var apiIdOf = (providerId) => isFluenceName(providerId) ? "other" : providerId;
var openCodeBaseUrl = (entry) => entry?.options?.baseURL ?? entry?.options?.baseUrl ?? entry?.settings?.baseURL ?? entry?.settings?.baseUrl ?? entry?.baseURL ?? entry?.baseUrl;
var piBaseUrls = (entry) => [entry?.baseUrl, ...Array.isArray(entry?.models) ? entry.models.map((model) => model?.baseUrl) : []].filter(Boolean);
var envOf = (options) => options.env ?? (options.homeDir === void 0 ? process.env : {});
function xdgFile(options, name, usual, ...file) {
  const own = envOf(options)[name];
  const moved = own && path.isAbsolute(own) ? path.join(own, ...file) : null;
  return moved && existsSync(moved) ? moved : path.join(options.homeDir ?? os.homedir(), usual, ...file);
}
function piAgentDir(homeDir, env) {
  return piPath(env.PI_CODING_AGENT_DIR, homeDir) ?? path.join(homeDir, ".pi", "agent");
}
function piPath(raw, homeDir) {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const full = raw.trim().replace(/^~(?=$|[\\/])/, () => homeDir);
  return path.isAbsolute(full) ? full : null;
}
function readPiSetup(agentDir, baseUrl) {
  const record = (value) => value && typeof value === "object" ? value : {};
  return {
    auth: record(readJsonSafe(path.join(agentDir, "auth.json"))),
    providers: record(readSettings(path.join(agentDir, "models.json"))?.providers),
    baseUrl
  };
}
var isLocalUrl = (url) => /^https?:\/\/(localhost|127\.0\.0\.1|\[::1\])(:|\/|$)/i.test(String(url ?? "").trim());
function inspectOpenCodeConfig(configPath, parsedConfig, ownBaseUrl) {
  const meteredProviders = /* @__PURE__ */ new Set();
  const fluenceProviders = /* @__PURE__ */ new Set(["fluence", "fluence-anthropic"]);
  let anthropicHasApiKey = false;
  const config = parsedConfig ?? readOpenCodeSettings(configPath);
  if (!config || typeof config !== "object") {
    return { meteredProviders, fluenceProviders, anthropicHasApiKey };
  }
  const tables = [config.providers, config.provider].filter((t) => t && typeof t === "object");
  for (const table of tables) {
    for (const [rawId, entry] of Object.entries(table)) {
      const id = String(rawId).trim().toLowerCase();
      if (!id || !entry || typeof entry !== "object") continue;
      const baseUrl = openCodeBaseUrl(entry);
      const apiKey = entry.options?.apiKey ?? entry.settings?.apiKey ?? entry.apiKey;
      if (isFluenceUrl(baseUrl, ownBaseUrl)) {
        fluenceProviders.add(id);
        continue;
      }
      const isNamesake = isFluenceName(id) && /^https?:/i.test(String(baseUrl ?? "").trim());
      if (isNamesake) fluenceProviders.delete(id);
      if (isLocalUrl(baseUrl)) continue;
      const hasCustomEndpoint = typeof baseUrl === "string" && baseUrl.trim().length > 0;
      const hasApiKey = typeof apiKey === "string" && apiKey.trim().length > 0;
      if (id === "anthropic" && hasApiKey) {
        anthropicHasApiKey = true;
      }
      if (EXCLUDED_EXTERNAL_PROVIDERS.has(id) && !isNamesake) continue;
      if (hasCustomEndpoint || hasApiKey) {
        meteredProviders.add(id);
      }
    }
  }
  return { meteredProviders, fluenceProviders, anthropicHasApiKey };
}
function isMeteredExternalProvider(providerId, modelId, configMeta) {
  const prov = String(providerId || "").trim().toLowerCase();
  if (!prov) return false;
  if (configMeta?.fluenceProviders?.has(prov)) return false;
  if (EXCLUDED_EXTERNAL_PROVIDERS.has(prov) && !(isFluenceName(prov) && configMeta?.meteredProviders?.has(prov))) return false;
  if (isFreeModel(prov, modelId)) return false;
  if (prov === "opencode") return false;
  if (prov === "anthropic") {
    return Boolean(configMeta?.anthropicHasApiKey);
  }
  if (KNOWN_METERED_PROVIDERS.has(prov)) return true;
  if (configMeta?.meteredProviders?.has(prov)) return true;
  return false;
}
function toEpochMs(raw) {
  if (typeof raw === "number" && Number.isFinite(raw)) {
    return raw > 1e11 ? raw : raw * 1e3;
  }
  if (typeof raw === "string") {
    const asNum = Number(raw);
    if (Number.isFinite(asNum) && asNum > 0) {
      return asNum > 1e11 ? asNum : asNum * 1e3;
    }
    const parsed = Date.parse(raw);
    if (Number.isFinite(parsed)) return parsed;
  }
  return 0;
}
async function fetchTwice(fetchImpl, url, init) {
  try {
    return await fetchImpl(url, init);
  } catch (error) {
    if (!(error instanceof TypeError) || init.signal?.aborted) throw error;
    await new Promise((resolve) => {
      setTimeout(resolve, 300);
    });
    return fetchImpl(url, init);
  }
}
async function fetchModelCatalog(options = {}) {
  const baseUrl = String(options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const nowMs = options.nowMs ?? Date.now();
  const cached = catalogCache.get(baseUrl);
  if (!options.bypassCache && cached && nowMs - cached.fetchedAt < CATALOG_CACHE_TTL_MS) {
    return cached.models;
  }
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  if (typeof fetchImpl !== "function") return cached?.models ?? [];
  try {
    const res = await fetchTwice(fetchImpl, `${baseUrl}/models?output_modalities=all`, {
      method: "GET",
      headers: { Accept: "application/json" }
    });
    if (!res.ok) return cached?.models ?? [];
    const body = await res.json();
    const models = Array.isArray(body?.data) ? body.data : Array.isArray(body) ? body : [];
    catalogCache.set(baseUrl, { fetchedAt: nowMs, models });
    return models;
  } catch {
    return cached?.models ?? [];
  }
}
async function querySqliteJson(dbPath, sql, execImpl) {
  if (!dbPath || !existsSync(dbPath)) return [];
  const withNode = async () => {
    const { DatabaseSync } = await import("node:sqlite");
    const db = new DatabaseSync(dbPath, { readOnly: true });
    try {
      return db.prepare(sql).all().map((row) => ({ ...row }));
    } finally {
      db.close();
    }
  };
  const withCommand = async () => {
    const { stdout } = await (execImpl ?? execFileAsync)(
      "sqlite3",
      ["-readonly", "-json", "-cmd", ".timeout 1500", dbPath, sql],
      { encoding: "utf8", timeout: 4e3, maxBuffer: 16 * 1024 * 1024 }
    );
    const rows = JSON.parse(String(stdout || "").trim() || "[]");
    return Array.isArray(rows) ? rows : [];
  };
  for (const read of execImpl ? [withCommand, withNode] : [withNode, withCommand]) {
    try {
      return await read();
    } catch {
    }
  }
  return [];
}
function defaultClineStorageDirs(homeDir, platform, env, editorDirs) {
  const folders = (name, usual) => [usual, ...env[name] && path.isAbsolute(env[name]) ? [env[name]] : []];
  const apps = platform === "darwin" ? [path.join(homeDir, "Library", "Application Support")] : platform === "win32" ? [env.APPDATA || path.join(homeDir, "AppData", "Roaming")] : folders("XDG_CONFIG_HOME", path.join(homeDir, ".config"));
  const roots = apps.flatMap(
    (dir) => ["Code", "Code - Insiders", "Cursor", "VSCodium"].map((app) => path.join(dir, app, "User", "globalStorage"))
  );
  if (platform !== "darwin" && platform !== "win32") {
    roots.push(
      ...[".vscode-server", ".vscode-server-insiders", ".cursor-server", ".openvscode-server"].map(
        (dir) => path.join(homeDir, dir, "data", "User", "globalStorage")
      ),
      ...folders("XDG_DATA_HOME", path.join(homeDir, ".local", "share")).map((dir) => path.join(dir, "code-server", "User", "globalStorage"))
    );
  }
  const once = new Map(
    [...roots, ...editorDirs].map((dir) => [platform === "win32" ? path.resolve(dir).toLowerCase() : path.resolve(dir), path.normalize(dir)])
  );
  const extensions = [
    { id: "saoudrizwan.claude-dev", tool: "Cline" },
    { id: "rooveterinaryinc.roo-cline", tool: "Roo Code" }
  ];
  const results = [];
  for (const root of once.values()) {
    for (const ext of extensions) {
      results.push({ dir: path.join(root, ext.id, "tasks"), tool: ext.tool });
    }
  }
  return results;
}
function scanClineRooUsage(options = {}, fluenceActivity = []) {
  const homeDir = options.homeDir ?? os.homedir();
  const platform = options.platform ?? process.platform;
  const sinceMs = Math.max(0, Math.floor(options.sinceMs ?? 0));
  const catalog = options.catalog ?? [];
  const targets = options.clineStorageDirs ? options.clineStorageDirs.map(
    (item) => typeof item === "string" ? { dir: item, tool: item.toLowerCase().includes("roo") ? "Roo Code" : "Cline" } : { dir: item.dir, tool: item.tool || "Cline" }
  ) : defaultClineStorageDirs(homeDir, platform, envOf(options), options.editorStorageDirs ?? []);
  const entries = [];
  for (const { dir, tool } of targets) {
    if (!dir || !existsSync(dir)) continue;
    let taskEntries;
    try {
      taskEntries = readdirSync(dir, { withFileTypes: true });
    } catch {
      continue;
    }
    for (const dirent of taskEntries) {
      if (!dirent.isDirectory()) continue;
      const taskDir = path.join(dir, dirent.name);
      const uiMessages = readJsonSafe(path.join(taskDir, "ui_messages.json"));
      if (!Array.isArray(uiMessages)) continue;
      for (const msg of uiMessages) {
        if (!msg || msg.say !== "api_req_started" || typeof msg.text !== "string") continue;
        let info;
        try {
          info = JSON.parse(msg.text);
        } catch {
          continue;
        }
        if (!info || typeof info !== "object") continue;
        const uncachedInput = Math.max(0, Number(info.tokensIn || 0));
        const output = Math.max(0, Number(info.tokensOut || 0));
        const cacheRead = Math.max(0, Number(info.cacheReads || 0));
        const cacheWrite = Math.max(0, Number(info.cacheWrites || 0));
        const totalTokens = uncachedInput + output + cacheRead + cacheWrite;
        const recordedCost = Math.max(0, Number(info.cost || 0));
        if (totalTokens <= 0 && recordedCost <= 0) continue;
        const providerRaw = String(info.apiProvider || info.provider || info.apiProtocol || "").trim().toLowerCase();
        const providerId = providerRaw === "openai" ? "openai-native" : providerRaw || (recordedCost > 0 ? "openrouter" : "");
        if (!providerId) continue;
        const modelId = String(info.model || info.modelId || info.apiModelId || "").trim();
        const timestampMs = toEpochMs(msg.ts ?? info.ts);
        if (timestampMs <= 0 || sinceMs > 0 && timestampMs < sinceMs) continue;
        const toolId = tool === "Roo Code" ? "roo-code" : "cline";
        const day = localDayString(timestampMs);
        const family = classifyModelFamily(modelId);
        if (providerId === "fluence" || providerId === "fluence-anthropic") {
          fluenceActivity.push({ day, family, toolId, totalTokens });
          continue;
        }
        if (EXCLUDED_EXTERNAL_PROVIDERS.has(providerId) || isFreeModel(providerId, modelId)) continue;
        const matchedModel = matchCatalogModel(modelId, catalog);
        const priced = priceTokensAgainstCatalog({ uncachedInput, cacheRead, cacheWrite, output }, matchedModel);
        const externalCost = recordedCost > 0 ? recordedCost : priced.externalCost;
        const fluenceCost = priced.matched ? priced.fluenceCost : externalCost;
        const wouldSave = Math.max(0, externalCost - fluenceCost);
        entries.push({
          source: tool,
          toolId,
          family,
          providerId,
          modelId: modelId || providerId,
          timestampMs,
          day,
          totalTokens,
          uncachedInput,
          cacheRead,
          cacheWrite,
          output,
          externalCost,
          fluenceCost,
          wouldSave
        });
      }
    }
  }
  return entries;
}
async function fetchFluenceData(options) {
  const baseUrl = String(options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const fetchImpl = options.fetchImpl ?? globalThis.fetch;
  const headers = {
    Authorization: `Bearer ${options.apiKey}`,
    Accept: "application/json"
  };
  const getJson = async (urlPath) => {
    try {
      const res = await fetchTwice(fetchImpl, `${baseUrl}${urlPath}`, { method: "GET", headers });
      if (!res.ok) return { ok: false, status: res.status, data: null };
      const data = await res.json();
      return { ok: true, status: res.status, data };
    } catch {
      return { ok: false, status: 0, data: null };
    }
  };
  const summary = (key) => {
    const { fromMs, toMs } = options.bounds[key];
    const query2 = new URLSearchParams({
      from: new Date(fromMs).toISOString(),
      to: new Date(toMs).toISOString()
    });
    if (key === "all") query2.set("timezone", options.timeZone);
    return getJson(`/usage/summary?${query2}`);
  };
  const [allRes, d30Res, keyRes, accountRes] = await Promise.all([
    summary("all"),
    summary("30d"),
    getJson("/key"),
    getJson("/account")
  ]);
  const [d7Res, todayRes] = await Promise.all([summary("7d"), summary("today")]);
  const unwrapStats = (res) => {
    if (!res.ok || !res.data || typeof res.data !== "object") return null;
    return res.data.stats && typeof res.data.stats === "object" ? res.data.stats : res.data;
  };
  const summaries = {
    all: unwrapStats(allRes),
    "30d": unwrapStats(d30Res),
    "7d": unwrapStats(d7Res),
    today: unwrapStats(todayRes)
  };
  const unavailable = [allRes, d30Res, d7Res, todayRes].every((res) => res.status === 401 || res.status === 403);
  if (!unavailable && Object.values(summaries).some((stats) => !stats)) {
    throw Object.assign(new Error("Incomplete Fluence usage report"), { code: FLUENCE_UNAVAILABLE });
  }
  const keyPlan = keyRes.ok ? keyRes.data?.data?.plan ?? keyRes.data?.plan ?? null : null;
  const accountData = accountRes.ok ? accountRes.data?.account ?? accountRes.data ?? null : null;
  const accountPlan = accountData?.plan ?? null;
  const rawPlan = keyPlan || accountPlan || null;
  let balanceUsd = null;
  if (accountData && accountData.balance_nano !== void 0 && accountData.balance_nano !== null) {
    const parsed = Number(accountData.balance_nano) / 1e9;
    if (Number.isFinite(parsed)) balanceUsd = Math.max(0, parsed);
  }
  return {
    summaries,
    // 403 is a working key that may not read usage.
    keyRefused: unavailable && allRes.status === 401,
    keyReport: keyRes.ok ? keyRes.data : null,
    plan: formatPlanSummary(rawPlan),
    balanceUsd,
    balanceLabel: balanceUsd !== null ? formatBalanceUsd(balanceUsd) : null
  };
}
function formatPlanSummary(rawPlan) {
  if (!rawPlan || typeof rawPlan !== "object") return null;
  const id = String(rawPlan.id || rawPlan.plan || "").trim();
  if (!id) return null;
  const name = id.split(/[-_\s]+/).filter(Boolean).map((part) => part[0].toUpperCase() + part.slice(1)).join(" ");
  const usedPctRaw = rawPlan.used_percent;
  const usedPercent = typeof usedPctRaw === "number" && Number.isFinite(usedPctRaw) ? Math.max(0, Math.min(100, Math.round(usedPctRaw))) : null;
  const grantedNano = Number(rawPlan.granted_nano ?? rawPlan.included_nano ?? 0);
  const leftNano = Number(rawPlan.left_nano ?? -1);
  const isUsedUp = usedPercent !== null && usedPercent >= 100 || grantedNano > 0 && leftNano === 0;
  let statusLabel = "Active";
  let tone = "muted";
  if (isUsedUp) {
    statusLabel = "Used up";
    tone = "warn";
  } else if (usedPercent !== null) {
    const leftPct = Math.max(0, 100 - usedPercent);
    statusLabel = `${leftPct}% left`;
    tone = usedPercent >= 95 ? "warn" : "ok";
  } else if (rawPlan.status === "past_due") {
    statusLabel = "Past due";
    tone = "warn";
  } else if (rawPlan.status === "ending") {
    statusLabel = "Ending";
    tone = "muted";
  }
  const resetsDate = rawPlan.resets_at ? formatShortDateUtc(rawPlan.resets_at) : "";
  const resetsLabel = resetsDate ? `Resets ${resetsDate}` : null;
  return {
    id,
    name,
    statusLabel,
    tone,
    usedPercent,
    resetsLabel
  };
}
function displayFluenceModelName(modelId, catalog) {
  const matched = matchCatalogModel(modelId, catalog);
  if (matched && typeof matched.name === "string" && matched.name.trim()) {
    return matched.name.trim();
  }
  const bare = String(modelId || "").includes("/") ? String(modelId).split("/").slice(1).join("/") : String(modelId || "unknown");
  return bare;
}
function buildFluenceModelRows(stats, catalog) {
  const rawModels = Array.isArray(stats?.models) ? stats.models : [];
  if (rawModels.length === 0) return [];
  const totalSavedUsd = Math.max(0, Number(stats?.saved_nano || 0) / 1e9);
  const totalPaidUsd = Math.max(0, Number(stats?.charged_nano || 0) / 1e9);
  const parsed = rawModels.map((m) => {
    const paidUsd = Math.max(0, Number(m.charged_nano || 0) / 1e9);
    const explicitSaved = m.saved_nano !== void 0 && m.saved_nano !== null ? Math.max(0, Number(m.saved_nano) / 1e9) : null;
    const input = Math.max(0, Number(m.input_tokens || 0));
    const cached = Math.max(0, Number(m.cached_tokens || 0));
    const output = Math.max(0, Number(m.output_tokens || 0));
    const uncached = Math.max(0, input - cached);
    const matched = matchCatalogModel(m.model_id, catalog);
    const priced = priceTokensAgainstCatalog({ uncachedInput: uncached, cacheRead: cached, output }, matched);
    const estimatedSaved = priced.matched ? Math.max(0, priced.externalCost - paidUsd) : null;
    return {
      id: String(m.model_id || "unknown"),
      name: displayFluenceModelName(m.model_id, catalog),
      paidUsd,
      explicitSaved,
      estimatedSaved
    };
  }).filter((m) => m.paidUsd > 0 || (m.explicitSaved ?? 0) > 0).sort((a, b) => b.paidUsd - a.paidUsd);
  if (parsed.length === 0) return [];
  const hasAllExplicit = parsed.every((m) => m.explicitSaved !== null);
  let rows;
  if (hasAllExplicit) {
    rows = parsed.map((m) => ({
      id: m.id,
      name: m.name,
      paidUsd: m.paidUsd,
      savedUsd: m.explicitSaved ?? 0
    }));
  } else {
    const estSum = parsed.reduce((sum, m) => sum + (m.estimatedSaved ?? 0), 0);
    rows = parsed.map((m) => {
      let savedUsd = 0;
      if (m.explicitSaved !== null) {
        savedUsd = m.explicitSaved;
      } else if (estSum > 0 && totalSavedUsd > 0) {
        savedUsd = (m.estimatedSaved ?? 0) / estSum * totalSavedUsd;
      } else if (totalPaidUsd > 0 && totalSavedUsd > 0) {
        savedUsd = m.paidUsd / totalPaidUsd * totalSavedUsd;
      } else {
        savedUsd = m.estimatedSaved ?? 0;
      }
      return { id: m.id, name: m.name, paidUsd: m.paidUsd, savedUsd };
    });
  }
  if (rows.length > 5) {
    const head = rows.slice(0, 4);
    const tail = rows.slice(4);
    const tailPaid = tail.reduce((s, r) => s + r.paidUsd, 0);
    const tailSaved = tail.reduce((s, r) => s + r.savedUsd, 0);
    head.push({
      id: `${tail[0].id}+other`,
      name: `${tail[0].name} + other`,
      paidUsd: tailPaid,
      savedUsd: tailSaved
    });
    rows = head;
  }
  return rows.map((r) => ({
    id: r.id,
    name: r.name,
    paidUsd: r.paidUsd,
    paidLabel: formatUsd(r.paidUsd),
    savedUsd: r.savedUsd,
    savedLabel: formatUsd(r.savedUsd)
  }));
}
function buildExternalPeriodSlice(entries, bound, mode, singleExternalProviderId) {
  const inPeriod = entries.filter((e) => e.timestampMs >= bound.fromMs && e.timestampMs < bound.toMs);
  const totalTokens = inPeriod.reduce((s, e) => s + e.totalTokens, 0);
  const externalPaidUsd = inPeriod.reduce((s, e) => s + e.externalCost, 0);
  const projectedFluenceUsd = inPeriod.reduce((s, e) => s + e.fluenceCost, 0);
  const wouldSaveUsd = inPeriod.reduce((s, e) => s + Math.max(0, Number(e.wouldSave || 0)), 0);
  const projectedDiscountPct = externalPaidUsd > 0 ? Math.round(wouldSaveUsd / externalPaidUsd * 100) : 0;
  let externalRows = [];
  if (mode === "zero-key" || !singleExternalProviderId) {
    const byProvider = /* @__PURE__ */ new Map();
    for (const e of inPeriod) {
      const existing = byProvider.get(e.providerId) ?? {
        id: e.providerId,
        name: displayProviderName(e.providerId),
        tools: /* @__PURE__ */ new Set(),
        paidUsd: 0,
        wouldSaveUsd: 0
      };
      if (e.source) existing.tools.add(e.source);
      existing.paidUsd += e.externalCost;
      existing.wouldSaveUsd += e.wouldSave;
      byProvider.set(e.providerId, existing);
    }
    externalRows = Array.from(byProvider.values()).sort((a, b) => b.paidUsd - a.paidUsd).slice(0, 6).map((item) => ({
      id: item.id,
      name: item.name,
      via: Array.from(item.tools).sort().join(", "),
      paidUsd: item.paidUsd,
      paidLabel: formatUsd(item.paidUsd),
      wouldSaveUsd: item.wouldSaveUsd,
      wouldSaveLabel: formatUsd(item.wouldSaveUsd)
    }));
  } else {
    const byModel = /* @__PURE__ */ new Map();
    for (const e of inPeriod) {
      const key = e.modelId;
      const existing = byModel.get(key) ?? {
        id: key,
        name: key,
        paidUsd: 0,
        wouldSaveUsd: 0
      };
      existing.paidUsd += e.externalCost;
      existing.wouldSaveUsd += e.wouldSave;
      byModel.set(key, existing);
    }
    externalRows = Array.from(byModel.values()).sort((a, b) => b.paidUsd - a.paidUsd).slice(0, 6).map((item) => ({
      id: item.id,
      name: item.name,
      via: "",
      paidUsd: item.paidUsd,
      paidLabel: formatUsd(item.paidUsd),
      wouldSaveUsd: item.wouldSaveUsd,
      wouldSaveLabel: formatUsd(item.wouldSaveUsd)
    }));
  }
  return {
    externalTokens: totalTokens,
    externalTokensLabel: formatTokensLabel(totalTokens),
    externalPaidUsd,
    externalPaidLabel: formatUsd(externalPaidUsd),
    projectedFluenceUsd,
    projectedFluenceLabel: formatUsd(projectedFluenceUsd),
    wouldSaveUsd,
    wouldSaveLabel: formatUsd(wouldSaveUsd),
    projectedDiscountPct,
    projectedPctLabel: `-${projectedDiscountPct}%`,
    externalRows
  };
}
function normalizePlanTier(raw, fallback = "Plan") {
  const s = String(raw || "").trim().toLowerCase();
  if (!s) return fallback;
  if (s.includes("ultra")) return "Ultra";
  if (s.includes("max")) return "Max";
  if (s.includes("enterprise")) return "Enterprise";
  if (s.includes("team")) return "Team";
  if (s.includes("pro")) return "Pro";
  if (s.includes("plus")) return "Plus";
  if (s.includes("free")) return "Free";
  return fallback;
}
function walkMatchingFiles(rootDir, maxDepth, matchName, sinceMs) {
  if (!rootDir || !existsSync(rootDir)) return [];
  const out = [];
  const visit = (dir, depth) => {
    let entries;
    try {
      entries = readdirSync(dir, { withFileTypes: true });
    } catch {
      return;
    }
    for (const entry of entries) {
      const fullPath = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (depth < maxDepth) visit(fullPath, depth + 1);
      } else if (entry.isFile() && matchName(entry.name)) {
        try {
          const st = statSync2(fullPath);
          if (sinceMs > 0 && st.mtimeMs < sinceMs - DAY_MS) continue;
          out.push({ filePath: fullPath, mtimeMs: st.mtimeMs, size: st.size });
        } catch {
        }
      }
    }
  };
  visit(rootDir, 0);
  return out;
}
function addDailyUsage(totals, [day, input, output, cached, model, unsplit, via, utcDay]) {
  const key = [day, model, via, utcDay].join("|");
  const row = totals.get(key) ?? [day, 0, 0, 0, model, 0, via, utcDay];
  row[1] += input;
  row[2] += output;
  row[3] += cached;
  row[5] += unsplit;
  totals.set(key, row);
}
function claudeRoute(model, record) {
  const asked = String(record.requestedModel || "").trim().toLowerCase();
  if (asked.startsWith("fluence/") || model.startsWith("fluence/")) return "fluence";
  return model.includes("/") || !String(record.requestId || "").startsWith("req_") ? "gateway" : "";
}
var answerKey = (id) => createHash("sha1").update(id).digest("base64url").slice(0, 10);
async function parseClaudeJsonlStream(filePath, counted) {
  const byMessageId = /* @__PURE__ */ new Map();
  let fallbackCounter = 0;
  const stream = createReadStream(filePath, { encoding: "utf8", highWaterMark: 256 * 1024 });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const line of rl) {
      if (!line || !line.includes('"usage"') || !line.includes('"assistant"')) continue;
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      if (!obj || obj.type !== "assistant" || !obj.message || typeof obj.message !== "object") {
        continue;
      }
      const model = String(obj.message.model || "").trim().toLowerCase();
      if (model === "<synthetic>") continue;
      const usage = obj.message.usage;
      if (!usage || typeof usage !== "object") continue;
      const uncachedIn = Math.max(0, Number(usage.input_tokens || 0));
      const cacheRead = Math.max(0, Number(usage.cache_read_input_tokens || 0));
      const cacheWrite = Math.max(0, Number(usage.cache_creation_input_tokens || 0));
      const output = Math.max(0, Number(usage.output_tokens || 0));
      const input = uncachedIn + cacheRead + cacheWrite;
      const total = input + output;
      if (total <= 0) continue;
      const timestampMs = toEpochMs(obj.timestamp);
      if (timestampMs <= 0) continue;
      const msgId = typeof obj.message.id === "string" && obj.message.id.trim() ? obj.message.id.trim() : `anon:${fallbackCounter++}`;
      const prev = byMessageId.get(msgId);
      if (!prev || total >= prev.total) {
        const via = claudeRoute(model, obj);
        byMessageId.set(msgId, {
          day: localDayString(timestampMs),
          utcDay: via === "gateway" ? new Date(timestampMs).toISOString().slice(0, 10) : "",
          model,
          via,
          input,
          output,
          cached: cacheRead,
          total
        });
      }
    }
  } finally {
    rl.close();
    stream.destroy();
  }
  const totals = /* @__PURE__ */ new Map();
  const answers = [];
  let hasCopies = false;
  for (const [id, { day, utcDay, model, via, input, output, cached }] of byMessageId) {
    if (!id.startsWith("anon:")) {
      const key = answerKey(id);
      if (counted.has(key)) {
        hasCopies = true;
        continue;
      }
      answers.push(key);
    }
    addDailyUsage(totals, [day, input, output, cached, model, 0, via, utcDay]);
  }
  return { days: Array.from(totals.values()), answers, hasCopies };
}
async function indexSessionLogs(tool, files, parse) {
  const keyOf = (file) => `${tool}:${file.filePath}`;
  const present = new Set(files.map(keyOf));
  const gone = [...fileScanCache.keys()].filter((key) => key.startsWith(`${tool}:`) && !present.has(key) && !existsSync(key.slice(tool.length + 1)));
  const lostAnswers = gone.some((key) => fileScanCache.get(key).answers);
  for (const key of gone) fileScanCache.delete(key);
  const isFresh = (file) => {
    const scan = fileScanCache.get(keyOf(file));
    return scan?.mtimeMs === file.mtimeMs && scan.size === file.size && !(lostAnswers && scan.hasCopies !== false);
  };
  const changed = files.filter((file) => !isFresh(file));
  if (changed.length === 0) return gone.length > 0;
  const counted = /* @__PURE__ */ new Set();
  for (const file of files) {
    if (!isFresh(file)) continue;
    const { answers } = fileScanCache.get(keyOf(file));
    if (answers) for (const key of answers.split(" ")) counted.add(key);
  }
  for (const file of changed) {
    const { mtimeMs, size } = file;
    try {
      const { days, answers, hasCopies } = await parse(file.filePath, counted);
      for (const key of answers) counted.add(key);
      fileScanCache.set(keyOf(file), { mtimeMs, size, days, answers: answers.join(" "), hasCopies });
    } catch {
      fileScanCache.delete(keyOf(file));
    }
  }
  return true;
}
async function scanClaudeCodeUsage(options = {}) {
  const homeDir = options.homeDir ?? os.homedir();
  const rootDir = options.claudeProjectsDir ?? path.join(homeDir, ".claude", "projects");
  const sinceMs = Math.max(0, Math.floor(options.sinceMs ?? 0));
  const files = walkMatchingFiles(rootDir, 5, (name) => name.endsWith(".jsonl"), sinceMs);
  const entries = [];
  const fluenceActivity = [];
  const dirty = await indexSessionLogs("claude", files, parseClaudeJsonlStream);
  for (const file of files) {
    const { days = [] } = fileScanCache.get(`claude:${file.filePath}`) ?? {};
    for (const [day, inputTokens, outputTokens, cachedTokens, model, , via, utcDay] of days) {
      const timestampMs = Date.parse(`${day}T12:00:00`);
      if (sinceMs > 0 && timestampMs < sinceMs) continue;
      const family = classifyModelFamily(model);
      const totalTokens = inputTokens + outputTokens;
      if (via === "fluence") {
        fluenceActivity.push({ day, family, toolId: "claude", totalTokens });
        continue;
      }
      entries.push({
        toolId: "claude",
        toolName: "Claude Code",
        family,
        model,
        timestampMs,
        day,
        inputTokens,
        outputTokens,
        cachedTokens,
        totalTokens,
        ...via ? { via, utcDay } : {}
      });
    }
  }
  return { entries, fluenceActivity, dirty };
}
function splitGatewayUsage(gatewayEntries, fluenceDays) {
  const left = /* @__PURE__ */ new Map();
  for (const day of fluenceDays) {
    for (const model of day?.models ?? []) {
      left.set(`${day.day}|${String(model?.model_id).toLowerCase()}`, Number(model?.tokens) || 0);
    }
  }
  const externalEntries = [];
  const fluenceActivity = [];
  for (const entry of gatewayEntries) {
    const { day, family, toolId, toolName, model, timestampMs, totalTokens } = entry;
    const key = `${day}|${model}`;
    const own = Math.min(totalTokens, left.get(key) ?? 0);
    if (own > 0) {
      left.set(key, left.get(key) - own);
      fluenceActivity.push({ day, family, toolId, totalTokens: own });
    }
    if (own === totalTokens) continue;
    const share = 1 - own / totalTokens;
    const cacheRead = Math.round(entry.cachedTokens * share);
    const output = Math.round(entry.outputTokens * share);
    externalEntries.push({
      source: toolName,
      toolId,
      family,
      providerId: "other",
      gateway: true,
      modelId: model,
      timestampMs,
      day,
      totalTokens: totalTokens - own,
      uncachedInput: totalTokens - own - output - cacheRead,
      cacheRead,
      cacheWrite: 0,
      output,
      externalCost: 0,
      fluenceCost: 0,
      wouldSave: 0
    });
  }
  return { externalEntries, fluenceActivity };
}
async function* codexChunks({ filePath, size }) {
  const blockSize = 256 * 1024;
  if (!filePath.endsWith(".zst")) {
    yield* createReadStream(filePath, { highWaterMark: blockSize });
    return;
  }
  let offset = 0;
  while (offset < size) {
    const source = createReadStream(filePath, { start: offset, highWaterMark: blockSize });
    const decoder = zlib.createZstdDecompress({ chunkSize: blockSize });
    source.on("error", (error) => decoder.destroy(error));
    try {
      yield* source.pipe(decoder);
      if (!decoder.bytesWritten) throw new Error("Empty Codex archive frame");
      offset += decoder.bytesWritten;
    } finally {
      source.destroy();
      decoder.destroy();
    }
  }
}
function codexCounts(usage) {
  const input = Math.max(0, Number(usage.input_tokens || 0));
  const output = Math.max(0, Number(usage.output_tokens || 0));
  const cached = Math.max(0, Number(usage.cached_input_tokens || 0));
  const unsplit = input + output === 0 ? Math.max(0, Number(usage.total_tokens || 0)) : 0;
  return { input, output, cached, unsplit };
}
async function parseCodexJsonlStream(file) {
  const totals = /* @__PURE__ */ new Map();
  let model = "";
  let provider = "";
  let ordinal = -1;
  let ownedFrom = 0;
  let isFork = false;
  let previous = null;
  const stream = Readable.from(codexChunks(file), { objectMode: false });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const line of rl) {
      ordinal++;
      const inherited = ordinal < ownedFrom;
      const header = line.slice(0, 256);
      if (ordinal && !header.includes("token_count") && !header.includes("turn_context")) continue;
      let obj;
      try {
        obj = JSON.parse(line);
      } catch {
        continue;
      }
      const payload = obj?.payload;
      if (ordinal === 0 && obj?.type === "session_meta") {
        provider = payload?.model_provider;
        if (provider && provider !== "openai" && provider !== "fluence") return { days: [] };
        isFork = Boolean(payload?.forked_from_id);
        if (isFork) ownedFrom = payload.subagent_history_start_ordinal ?? 0;
        continue;
      }
      if (obj?.type === "turn_context") {
        model = payload?.model;
        continue;
      }
      if (!payload || payload.type !== "token_count" || !payload.info) continue;
      const timestampMs = toEpochMs(obj.timestamp);
      if (timestampMs <= 0) continue;
      const total = payload.info.total_token_usage;
      const last = payload.info.last_token_usage;
      if (!total && !last) continue;
      const current = codexCounts(total ?? last);
      let delta = current;
      if (total) {
        if (previous && current.input >= previous.input && current.output >= previous.output && current.unsplit >= previous.unsplit) {
          delta = {
            input: current.input - previous.input,
            output: current.output - previous.output,
            cached: Math.max(0, current.cached - previous.cached),
            unsplit: current.unsplit - previous.unsplit
          };
        } else if (last && (previous || isFork && !inherited)) {
          delta = codexCounts(last);
        }
        previous = current;
      }
      const { input, output, cached, unsplit } = delta;
      if (inherited || input + output + unsplit <= 0) continue;
      const day = localDayString(timestampMs);
      const slug = String(payload.info.model || model || (provider === "openai" ? "gpt" : "")).toLowerCase();
      addDailyUsage(totals, [day, input, output, Math.min(input, cached), slug, unsplit, provider === "fluence" ? "fluence" : "", ""]);
    }
  } finally {
    rl.close();
    stream.destroy();
  }
  return { days: Array.from(totals.values()) };
}
async function scanCodexUsage(options = {}) {
  const homeDir = options.homeDir ?? os.homedir();
  const rootDir = options.codexSessionsDir ?? path.join(homeDir, ".codex", "sessions");
  const archiveDir = path.join(path.dirname(rootDir), "archived_sessions");
  const sinceMs = Math.max(0, Math.floor(options.sinceMs ?? 0));
  const files = /* @__PURE__ */ new Map();
  for (const dir of [rootDir, archiveDir]) {
    const logs = walkMatchingFiles(dir, 4, (name) => /\.jsonl(?:\.zst)?$/.test(name), sinceMs);
    for (const file of logs) {
      const rollout = path.basename(file.filePath, ".zst");
      const previous = files.get(rollout);
      if (!previous || file.mtimeMs > previous.mtimeMs) files.set(rollout, file);
    }
  }
  const entries = [];
  const fluenceActivity = [];
  let dirty = false;
  const pending = files.values();
  const canReadArchives = typeof zlib.createZstdDecompress === "function";
  let unreadLogs = 0;
  async function indexRollouts() {
    for (const file of pending) {
      const cacheKey = `codex:${file.filePath}`;
      const cached = fileScanCache.get(cacheKey);
      if (cached && cached.mtimeMs === file.mtimeMs && cached.size === file.size) continue;
      if (!canReadArchives && file.filePath.endsWith(".zst")) {
        fileScanCache.delete(cacheKey);
        unreadLogs++;
        continue;
      }
      try {
        const { days } = await parseCodexJsonlStream(file);
        fileScanCache.set(cacheKey, { mtimeMs: file.mtimeMs, size: file.size, days });
        dirty = true;
      } catch {
        fileScanCache.delete(cacheKey);
      }
    }
  }
  await Promise.all(Array.from({ length: 4 }, indexRollouts));
  for (const file of files.values()) {
    const cached = fileScanCache.get(`codex:${file.filePath}`);
    for (const [day, inputTokens, outputTokens, cachedTokens, model, unsplit, via] of cached?.days ?? []) {
      const timestampMs = Date.parse(`${day}T12:00:00`);
      if (sinceMs > 0 && timestampMs < sinceMs) continue;
      const family = classifyModelFamily(model);
      const totalTokens = inputTokens + outputTokens + unsplit;
      if (via === "fluence") {
        fluenceActivity.push({ day, family, toolId: "codex", totalTokens });
        continue;
      }
      entries.push({
        toolId: "codex",
        toolName: "Codex",
        family,
        model,
        timestampMs,
        day,
        inputTokens,
        outputTokens,
        cachedTokens,
        totalTokens
      });
    }
  }
  return { entries, fluenceActivity, dirty, unreadLogs };
}
function localUsage(toolId, toolName, modelName, timestampMs, inputTokens, outputTokens, cachedTokens) {
  const model = String(modelName ?? "").trim().toLowerCase();
  return {
    toolId,
    toolName,
    family: classifyModelFamily(model),
    model,
    timestampMs,
    day: localDayString(timestampMs),
    inputTokens,
    outputTokens,
    cachedTokens,
    totalTokens: inputTokens + outputTokens
  };
}
async function scanAntigravityUsage(homeDir, sinceMs) {
  const files = ["antigravity-cli", "antigravity", "antigravity-ide"].flatMap(
    (app) => walkMatchingFiles(path.join(homeDir, ".gemini", app, "conversations"), 0, (name) => name.endsWith(".db"), 0)
  );
  const calls = await readAntigravityCalls(files);
  return calls.filter((call2) => call2.timestampMs >= sinceMs).map((call2) => localUsage(
    "antigravity",
    "Antigravity",
    call2.model,
    call2.timestampMs,
    call2.inputTokens,
    call2.outputTokens,
    call2.cachedTokens
  ));
}
function scanGrokUsage(homeDir, sinceMs) {
  const root = path.join(homeDir, ".grok", "sessions");
  const turns = /* @__PURE__ */ new Map();
  for (const { filePath } of walkMatchingFiles(root, 4, (name) => name === "usage.json", sinceMs)) {
    const data = readJsonSafe(filePath);
    if (!data?.sessionId || !Array.isArray(data.turns)) continue;
    for (const turn of data.turns) {
      if (!Number.isSafeInteger(turn?.turnNumber)) continue;
      const timestampMs = toEpochMs(turn.endedAt);
      const { inputTokens, outputTokens, cachedReadTokens = 0 } = turn;
      if (timestampMs < sinceMs || ![inputTokens, outputTokens, cachedReadTokens].every(
        (value) => Number.isSafeInteger(value) && value >= 0
      ) || cachedReadTokens > inputTokens || inputTokens + outputTokens <= 0) continue;
      turns.set(`${data.sessionId}:${turn.turnNumber}`, localUsage(
        "grok",
        "Grok",
        turn.primaryModelId,
        timestampMs,
        inputTokens,
        outputTokens,
        cachedReadTokens
      ));
    }
  }
  return Array.from(turns.values());
}
async function scanGeminiCliUsage(homeDir, sinceMs) {
  const root = path.join(homeDir, ".gemini", "tmp");
  const messages = /* @__PURE__ */ new Map();
  function record(message) {
    if (message?.type !== "gemini" || !message.id || !message.tokens) return;
    const timestampMs = toEpochMs(message.timestamp);
    if (timestampMs < sinceMs) return;
    const { input = 0, output = 0, cached = 0, tool = 0, thoughts = 0 } = message.tokens;
    if (![input, output, cached, tool, thoughts].every((v) => Number.isSafeInteger(v) && v >= 0) || cached > input || input + output + tool + thoughts <= 0) return;
    messages.set(message.id, localUsage(
      "gemini",
      "Gemini CLI",
      message.model,
      timestampMs,
      input + tool,
      output + thoughts,
      cached
    ));
  }
  const logs = walkMatchingFiles(root, 4, (name) => /\.jsonl?$/.test(name), sinceMs);
  for (const { filePath } of logs) {
    if (!path.relative(root, filePath).split(path.sep).includes("chats")) continue;
    if (filePath.endsWith(".json")) {
      const session = readJsonSafe(filePath);
      if (Array.isArray(session?.messages)) session.messages.forEach(record);
      continue;
    }
    const stream = createReadStream(filePath, { encoding: "utf8" });
    try {
      for await (const line of createInterface({ input: stream, crlfDelay: Infinity })) {
        if (!line.includes('"tokens"')) continue;
        try {
          record(JSON.parse(line));
        } catch {
        }
      }
    } catch {
    } finally {
      stream.destroy();
    }
  }
  return Array.from(messages.values());
}
async function scanOpenCodeCombinedUsage(options = {}) {
  const dbPath = options.dbPath ?? xdgFile(options, "XDG_DATA_HOME", path.join(".local", "share"), "opencode", "opencode.db");
  if (!dbPath || !existsSync(dbPath)) {
    return { externalEntries: [], subscriptionEntries: [], fluenceActivity: [] };
  }
  const configPath = options.opencodeConfigPath ?? xdgFile(options, "XDG_CONFIG_HOME", ".config", "opencode", "opencode.json");
  const configMeta = inspectOpenCodeConfig(configPath, options.opencodeConfig, options.baseUrl);
  const sinceMs = Math.max(0, Math.floor(options.sinceMs ?? 0));
  const catalog = options.catalog ?? [];
  const sql = [
    // A forked session copies its answers: DISTINCT reads each once.
    "SELECT DISTINCT",
    "  time_created,",
    "  json_extract(data, '$.time.completed') AS completed,",
    "  json_extract(data, '$.model.providerID') AS provider_id,",
    "  json_extract(data, '$.model.id') AS model_id,",
    "  COALESCE(json_extract(data, '$.cost'), 0) AS cost,",
    "  COALESCE(json_extract(data, '$.tokens.input'), 0) AS input_tokens,",
    "  COALESCE(json_extract(data, '$.tokens.output'), 0) AS output_tokens,",
    "  COALESCE(json_extract(data, '$.tokens.reasoning'), 0) AS reasoning_tokens,",
    "  COALESCE(json_extract(data, '$.tokens.cache.read'), 0) AS cache_read_tokens,",
    "  COALESCE(json_extract(data, '$.tokens.cache.write'), 0) AS cache_write_tokens",
    "FROM session_message",
    "WHERE type IN ('assistant', 'compaction')",
    "  AND json_extract(data, '$.model.providerID') IS NOT NULL",
    sinceMs > 0 ? `  AND time_created >= ${sinceMs}` : "",
    ";"
  ].filter(Boolean).join("\n");
  const rows = await querySqliteJson(dbPath, sql, options.execFileImpl);
  const externalEntries = [];
  const subscriptionEntries = [];
  const fluenceActivity = [];
  for (const row of rows) {
    const providerId = String(row.provider_id || "").trim().toLowerCase();
    const modelId = String(row.model_id || "").trim();
    if (!providerId) continue;
    const uncachedInput = Math.max(0, Number(row.input_tokens || 0));
    const output = Math.max(0, Number(row.output_tokens || 0));
    const reasoning = Math.max(0, Number(row.reasoning_tokens || 0));
    const cacheRead = Math.max(0, Number(row.cache_read_tokens || 0));
    const cacheWrite = Math.max(0, Number(row.cache_write_tokens || 0));
    const inputTokens = uncachedInput + cacheRead + cacheWrite;
    const outputTokens = output + reasoning;
    const totalTokens = inputTokens + outputTokens;
    if (totalTokens <= 0) continue;
    const timestampMs = toEpochMs(row.time_created);
    if (timestampMs <= 0) continue;
    const day = localDayString(timestampMs);
    const family = classifyModelFamily(modelId);
    if (configMeta.fluenceProviders.has(providerId)) {
      fluenceActivity.push({ day, family, toolId: "opencode", totalTokens });
      continue;
    }
    if (isMeteredExternalProvider(providerId, modelId, configMeta)) {
      const matchedModel = matchCatalogModel(modelId, catalog);
      const priced = priceTokensAgainstCatalog(
        { uncachedInput, cacheRead, cacheWrite, output, reasoning },
        matchedModel
      );
      const recordedCost = Math.max(0, Number(row.cost || 0));
      const externalCost = recordedCost > 0 ? recordedCost : priced.externalCost;
      const fluenceCost = priced.matched ? priced.fluenceCost : externalCost;
      const wouldSave = Math.max(0, externalCost - fluenceCost);
      externalEntries.push({
        source: "OpenCode",
        toolId: "opencode",
        family,
        providerId: apiIdOf(providerId),
        modelId: modelId || "unknown",
        timestampMs,
        day,
        totalTokens,
        uncachedInput,
        cacheRead,
        cacheWrite,
        output: outputTokens,
        externalCost,
        fluenceCost,
        wouldSave
      });
      continue;
    }
    if (providerId === "claude-code" || providerId === "codex" || providerId === "openai-codex") {
      continue;
    }
    const isCopilot = providerId === "github-copilot" || providerId === "copilot";
    subscriptionEntries.push({
      toolId: isCopilot ? "copilot" : "opencode",
      harnessId: "opencode",
      toolName: isCopilot ? "Copilot" : "OpenCode",
      family,
      model: modelId.toLowerCase(),
      timestampMs,
      day,
      inputTokens,
      outputTokens,
      cachedTokens: cacheRead,
      totalTokens
    });
  }
  return { externalEntries, subscriptionEntries, fluenceActivity };
}
var PI_PLAN_PROVIDERS = /^(?:openai-codex|github-copilot|google-ai-ultra|kimi-coding|opencode-go|zai|zai-coding-cn|(?:qwen|xiaomi)-token-plan.*)$/;
var PI_ACCOUNT_PROVIDERS = /* @__PURE__ */ new Set(["anthropic", "openai", "xai", "meta"]);
var LOCAL_PROVIDERS = /* @__PURE__ */ new Set(["ollama", "lmstudio", "llama.cpp", "llama-cpp"]);
var PI_API_IDS = {
  openai: "openai-native",
  "amazon-bedrock": "bedrock",
  "google-vertex": "vertex",
  "azure-openai-responses": "azure",
  moonshotai: "moonshot",
  "moonshotai-cn": "moonshot",
  "minimax-cn": "minimax"
};
async function parsePiSession(filePath, counted) {
  const totals = /* @__PURE__ */ new Map();
  const answers = /* @__PURE__ */ new Set();
  let hasCopies = false;
  let current = null;
  const stream = createReadStream(filePath, { encoding: "utf8", highWaterMark: 256 * 1024 });
  const rl = createInterface({ input: stream, crlfDelay: Infinity });
  try {
    for await (const line of rl) {
      if (!line.includes('"usage"')) continue;
      let entry;
      try {
        entry = JSON.parse(line);
      } catch {
        continue;
      }
      const source = entry?.type === "message" ? entry.message : entry;
      if (source?.provider && source.model) {
        current = { provider: String(source.provider).trim().toLowerCase(), model: String(source.model).trim().toLowerCase() };
      }
      const usage = source?.usage;
      if (!usage || typeof usage !== "object" || !current) continue;
      const count2 = (value) => Math.max(0, Number(value) || 0);
      const [input, cacheRead, cacheWrite, output] = [usage.input, usage.cacheRead, usage.cacheWrite, usage.output].map(count2);
      const total = input + cacheRead + cacheWrite + output;
      const timestampMs = toEpochMs(source.timestamp) || toEpochMs(entry.timestamp);
      if (total <= 0 || timestampMs <= 0) continue;
      const key = answerKey([timestampMs, source.responseId ?? entry.id ?? "", total].join("|"));
      if (answers.has(key)) continue;
      if (counted.has(key)) {
        hasCopies = true;
        continue;
      }
      answers.add(key);
      const { provider, model } = current;
      const day = localDayString(timestampMs);
      const row = totals.get([day, model, provider].join("|")) ?? [day, 0, 0, 0, 0, model, provider, 0];
      row[1] += input;
      row[2] += cacheRead;
      row[3] += cacheWrite;
      row[4] += output;
      row[7] += count2(usage.cost?.total);
      totals.set([day, model, provider].join("|"), row);
    }
  } finally {
    rl.close();
    stream.destroy();
  }
  return { days: Array.from(totals.values()), answers: [...answers], hasCopies };
}
function piPayer(provider, model, cost, { auth, providers, baseUrl }) {
  const added = providers[provider];
  const urls = piBaseUrls(added);
  if ((urls.length > 0 || isFluenceName(provider)) && urls.every((url) => isFluenceUrl(url, baseUrl))) return "fluence";
  if (PI_PLAN_PROVIDERS.test(provider)) return "plan";
  if (PI_ACCOUNT_PROVIDERS.has(provider) && auth[provider]?.type === "oauth") return "plan";
  if (LOCAL_PROVIDERS.has(provider) || isLocalUrl(added?.baseUrl) || isFreeModel(provider, model)) return "free";
  return added || cost > 0 || KNOWN_METERED_PROVIDERS.has(provider) || PI_ACCOUNT_PROVIDERS.has(provider) || PI_API_IDS[provider] ? "api" : "free";
}
async function scanPiUsage({ homeDir, env, catalog, sinceMs, baseUrl }) {
  const agentDir = piAgentDir(homeDir, env);
  const setup = readPiSetup(agentDir, baseUrl);
  const files = /* @__PURE__ */ new Map();
  for (const dir of [
    path.join(agentDir, "sessions"),
    piPath(readJsonSafe(path.join(agentDir, "settings.json"))?.sessionDir, homeDir),
    piPath(env.PI_CODING_AGENT_SESSION_DIR, homeDir)
  ]) {
    for (const file of walkMatchingFiles(dir, 4, (name) => name.endsWith(".jsonl"), sinceMs)) files.set(file.filePath, file);
  }
  const dirty = await indexSessionLogs("pi", [...files.values()], parsePiSession);
  const externalEntries = [];
  const subscriptionEntries = [];
  const fluenceActivity = [];
  const plans = /* @__PURE__ */ new Map();
  for (const filePath of files.keys()) {
    for (const [day, uncachedInput, cacheRead, cacheWrite, output, model, provider, cost] of fileScanCache.get(`pi:${filePath}`)?.days ?? []) {
      const timestampMs = Date.parse(`${day}T12:00:00`);
      if (timestampMs < sinceMs) continue;
      const family = classifyModelFamily(model);
      const inputTokens = uncachedInput + cacheRead + cacheWrite;
      const totalTokens = inputTokens + output;
      const payer = piPayer(provider, model, cost, setup);
      if (payer === "fluence") {
        fluenceActivity.push({ day, family, toolId: "pi", totalTokens });
        continue;
      }
      if (payer === "api") {
        const priced = priceTokensAgainstCatalog({ uncachedInput, cacheRead, cacheWrite, output }, matchCatalogModel(model, catalog));
        const externalCost = cost > 0 ? cost : priced.externalCost;
        const fluenceCost = priced.matched ? priced.fluenceCost : externalCost;
        externalEntries.push({
          source: "Pi",
          toolId: "pi",
          family,
          providerId: PI_API_IDS[provider] ?? apiIdOf(provider),
          modelId: model,
          timestampMs,
          day,
          totalTokens,
          uncachedInput,
          cacheRead,
          cacheWrite,
          output,
          externalCost,
          fluenceCost,
          wouldSave: Math.max(0, externalCost - fluenceCost)
        });
        continue;
      }
      const isCopilot = provider === "github-copilot";
      if (payer === "plan" && !isCopilot) plans.set(provider, (plans.get(provider) ?? 0) + totalTokens);
      subscriptionEntries.push({
        toolId: isCopilot ? "copilot" : "pi",
        harnessId: "pi",
        toolName: isCopilot ? "Copilot" : "Pi",
        family,
        model,
        timestampMs,
        day,
        inputTokens,
        outputTokens: output,
        cachedTokens: cacheRead,
        totalTokens
      });
    }
  }
  const [leading] = [...plans].sort((a, b) => b[1] - a[1])[0] ?? [];
  const plan = !leading ? "Free" : leading === "google-ai-ultra" ? "Ultra" : chatgptPlan(setup.auth[leading]?.access) ?? "Plan";
  return { externalEntries, subscriptionEntries, fluenceActivity, plan, dirty };
}
async function detectClaudePlan(options = {}) {
  const homeDir = options.homeDir ?? os.homedir();
  const credPath = options.claudeCredentialsPath ?? path.join(homeDir, ".claude", ".credentials.json");
  const credJson = readJsonSafe(credPath);
  const fromFile = credJson?.claudeAiOauth?.subscriptionType ?? credJson?.claudeAiOauth?.rateLimitTier ?? credJson?.subscriptionType;
  if (fromFile) return normalizePlanTier(fromFile, "Plan");
  const platform = options.platform ?? process.platform;
  const allowKeychain = platform === "darwin" && !options.claudeCredentialsPath && (options.execFileImpl !== void 0 || options.homeDir === void 0);
  if (allowKeychain) {
    const execImpl = options.execFileImpl ?? execFileAsync;
    try {
      const { stdout } = await execImpl(
        "/usr/bin/security",
        ["find-generic-password", "-s", "Claude Code-credentials", "-w"],
        { encoding: "utf8", timeout: 2e3 }
      );
      const parsed = JSON.parse(String(stdout || "{}"));
      const tier = parsed?.claudeAiOauth?.subscriptionType ?? parsed?.claudeAiOauth?.rateLimitTier;
      if (tier) return normalizePlanTier(tier, "Plan");
    } catch {
    }
  }
  const claudeJson = readJsonSafe(path.join(homeDir, ".claude.json"));
  const fallbackTier = claudeJson?.oauthAccount?.subscriptionType;
  if (fallbackTier) return normalizePlanTier(fallbackTier, "Plan");
  return "Plan";
}
function detectCodexPlan(options = {}) {
  const homeDir = options.homeDir ?? os.homedir();
  const authPath = options.codexAuthPath ?? path.join(homeDir, ".codex", "auth.json");
  const authJson = readJsonSafe(authPath);
  return chatgptPlan(authJson?.tokens?.id_token ?? authJson?.tokens?.access_token) ?? "Plan";
}
function chatgptPlan(token) {
  if (typeof token !== "string" || !token.includes(".")) return null;
  try {
    const payload = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString("utf8"));
    const planType = payload?.["https://api.openai.com/auth"]?.chatgpt_plan_type;
    return planType ? normalizePlanTier(planType, "Plan") : null;
  } catch {
    return null;
  }
}
function detectAntigravityPlan(options = {}) {
  const homeDir = options.homeDir ?? os.homedir();
  const candidates = [
    path.join(homeDir, ".gemini", "antigravity-cli", "account.json"),
    path.join(homeDir, ".gemini", "antigravity-cli", "settings.json")
  ];
  for (const p of candidates) {
    const data = readJsonSafe(p);
    const tier = data?.plan ?? data?.tier ?? data?.subscriptionTier ?? data?.subscription_tier;
    if (tier) return normalizePlanTier(tier, "Plan");
  }
  return "Plan";
}
function rankedHarnesses(entries, leader = null) {
  const totals = /* @__PURE__ */ new Map();
  for (const { toolId, harnessId = toolId, family, totalTokens } of entries) {
    if (!harnessId || !(totalTokens > 0)) continue;
    const counts = totals.get(harnessId) ?? { all: 0, leading: 0 };
    counts.all += totalTokens;
    if (leader && family === leader) counts.leading += totalTokens;
    totals.set(harnessId, counts);
  }
  return [...totals].sort(
    ([a, x], [b, y]) => y.leading - x.leading || y.all - x.all || a.localeCompare(b)
  ).map(([id]) => id);
}
function buildActivityGrid({ today, fluenceDays, externalEntries, subscriptionEntries, apiActivity }) {
  const startDay = shiftUtcDay(today, 1 - ACTIVITY_DAYS);
  const familiesByDay = /* @__PURE__ */ new Map();
  const addFamilyTokens = (day, family, tokens) => {
    if (!Number.isFinite(tokens) || tokens <= 0) return;
    const families = familiesByDay.get(day) ?? /* @__PURE__ */ new Map();
    families.set(family, (families.get(family) ?? 0) + tokens);
    familiesByDay.set(day, families);
  };
  const harnessesByDay = /* @__PURE__ */ new Map();
  for (const entry of [...subscriptionEntries, ...apiActivity]) {
    const sameDay = harnessesByDay.get(entry.day);
    if (sameDay) sameDay.push(entry);
    else harnessesByDay.set(entry.day, [entry]);
  }
  const fluenceByDay = /* @__PURE__ */ new Map();
  for (const d of fluenceDays || []) {
    if (!d || typeof d.day !== "string") continue;
    const usd = Math.max(0, Number(d.charged_nano || 0) / 1e9);
    const input = Math.max(0, Number(d.input_tokens || 0));
    const output = Math.max(0, Number(d.output_tokens || 0));
    if (usd > 0 || input > 0 || output > 0) {
      const prev = fluenceByDay.get(d.day) ?? { usd: 0, input: 0, output: 0 };
      prev.usd += usd;
      prev.input += input;
      prev.output += output;
      fluenceByDay.set(d.day, prev);
      if (Array.isArray(d.models)) {
        for (const model of d.models) {
          addFamilyTokens(d.day, classifyModelFamily(model?.model_id), Number(model?.tokens));
        }
      }
    }
  }
  const externalByDay = /* @__PURE__ */ new Map();
  for (const e of externalEntries || []) {
    if (!e || !e.day) continue;
    const entryIn = Math.max(0, Number(e.uncachedInput || 0) + Number(e.cacheRead || 0) + Number(e.cacheWrite || 0));
    const entryOut = Math.max(0, Number(e.output || 0));
    if (!(e.externalCost > 0) && entryIn + entryOut <= 0) continue;
    const prev = externalByDay.get(e.day) ?? { usd: 0, input: 0, output: 0 };
    if (e.externalCost > 0) prev.usd += e.externalCost;
    prev.input += entryIn;
    prev.output += entryOut;
    externalByDay.set(e.day, prev);
    addFamilyTokens(e.day, e.family, entryIn + entryOut);
  }
  const subsByDay = /* @__PURE__ */ new Map();
  for (const s of subscriptionEntries || []) {
    if (!s || !s.day || !(s.totalTokens > 0)) continue;
    const prev = subsByDay.get(s.day) ?? { input: 0, output: 0, unsplit: 0 };
    prev.input += Math.max(0, Number(s.inputTokens || 0));
    prev.output += Math.max(0, Number(s.outputTokens || 0));
    prev.unsplit += s.totalTokens - s.inputTokens - s.outputTokens;
    subsByDay.set(s.day, prev);
    addFamilyTokens(s.day, s.family, s.totalTokens);
  }
  const grid = [];
  for (let i = 0; i < ACTIVITY_DAYS; i++) {
    const date = shiftUtcDay(startDay, i);
    const label = formatShortDateUtc(date);
    const fl = fluenceByDay.get(date);
    const ext = externalByDay.get(date);
    const sub = subsByDay.get(date);
    const fluenceUsd = fl?.usd ?? 0;
    const externalUsd = ext?.usd ?? 0;
    const totalUsd = fluenceUsd + externalUsd;
    const inputTokens = (fl?.input ?? 0) + (ext?.input ?? 0) + (sub?.input ?? 0);
    const outputTokens = (fl?.output ?? 0) + (ext?.output ?? 0) + (sub?.output ?? 0);
    const totalTokens = inputTokens + outputTokens + (sub?.unsplit ?? 0);
    const level = computeTokenHeatLevel(totalTokens);
    const families = familiesByDay.get(date);
    const dominantFamily = level === 0 ? null : [...families ?? []].sort(([a, x], [b, y]) => y - x || a.localeCompare(b))[0]?.[0] ?? "Other";
    const activeTools = rankedHarnesses(harnessesByDay.get(date) ?? [], dominantFamily);
    const hoverText = formatDailyHover({
      label,
      inputTokens,
      outputTokens,
      totalTokens,
      apiSpendUsd: totalUsd
    });
    grid.push({
      index: i,
      date,
      label,
      fluenceUsd,
      externalUsd,
      totalUsd,
      totalTokens,
      inputTokens,
      outputTokens,
      activeTools: activeTools.slice(0, 6),
      dominantFamily,
      level,
      hoverText
    });
  }
  return grid;
}
function pickDefaultDayIndex(activityGrid, bound, periodKey) {
  if (periodKey === "today") return activityGrid.length - 1;
  let bestIdx = -1;
  let bestScore = 0;
  for (const cell of activityGrid) {
    if (cell.date < bound.from || cell.date > bound.to) continue;
    const tokens = Math.max(0, Number(cell.totalTokens || 0));
    const score = cell.totalUsd > 0 ? cell.totalUsd * 1e9 + tokens : tokens;
    if (score > bestScore) {
      bestScore = score;
      bestIdx = cell.index;
    }
  }
  return bestIdx >= 0 ? bestIdx : activityGrid.length - 1;
}
async function collectUsage(options = {}) {
  const now = options.now instanceof Date ? options.now : new Date(options.now ?? Date.now());
  const timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  const bounds = computePeriodBounds(now);
  const baseUrl = String(options.baseUrl || DEFAULT_BASE_URL).replace(/\/+$/, "");
  const sinceMs = bounds.all.fromMs;
  const [{ apiKey }, catalog] = await Promise.all([
    options.apiKey !== void 0 ? { apiKey: options.apiKey } : resolveFluenceApiKey({
      settingApiKey: options.settingApiKey,
      baseUrl,
      env: options.env,
      platform: options.platform,
      homeDir: options.homeDir,
      opencodeConfigPath: options.opencodeConfigPath,
      execFileImpl: options.execFileImpl
    }),
    fetchModelCatalog({
      baseUrl,
      fetchImpl: options.fetchImpl,
      nowMs: now.getTime(),
      bypassCache: options.bypassCatalogCache
    })
  ]);
  if (scanTimeZone !== timeZone) {
    clearFileScanCache();
    scanTimeZone = timeZone;
  }
  const useDiskCache = (options.homeDir === void 0 || options.homeDir === os.homedir()) && options.claudeProjectsDir === void 0 && options.codexSessionsDir === void 0;
  const resolvedHomeDir = options.homeDir ?? os.homedir();
  if (useDiskCache) {
    ensureDiskScanIndexLoaded(resolvedHomeDir);
  }
  let accountUnavailable = false;
  const [fluenceData, openCodeCombined, antigravityEntries, geminiEntries, claudePlan, claudeScan, codexScan, piScan] = await Promise.all([
    apiKey ? fetchFluenceData({ apiKey, baseUrl, bounds, timeZone, fetchImpl: options.fetchImpl }).catch((error) => {
      if (!options.acceptMissingAccount || error?.code !== FLUENCE_UNAVAILABLE) throw error;
      accountUnavailable = true;
      return null;
    }) : Promise.resolve(null),
    scanOpenCodeCombinedUsage({
      dbPath: options.opencodeDbPath,
      opencodeConfigPath: options.opencodeConfigPath,
      opencodeConfig: options.opencodeConfig,
      baseUrl,
      env: envOf(options),
      homeDir: options.homeDir,
      catalog,
      sinceMs,
      execFileImpl: options.execFileImpl
    }),
    scanAntigravityUsage(resolvedHomeDir, sinceMs),
    scanGeminiCliUsage(resolvedHomeDir, sinceMs),
    detectClaudePlan({
      claudeCredentialsPath: options.claudeCredentialsPath,
      homeDir: options.homeDir,
      platform: options.platform,
      execFileImpl: options.execFileImpl
    }),
    scanClaudeCodeUsage({
      claudeProjectsDir: options.claudeProjectsDir,
      homeDir: options.homeDir,
      sinceMs
    }),
    scanCodexUsage({
      codexSessionsDir: options.codexSessionsDir,
      homeDir: options.homeDir,
      sinceMs
    }),
    scanPiUsage({ homeDir: resolvedHomeDir, env: envOf(options), catalog, sinceMs, baseUrl })
  ]);
  if (useDiskCache && (claudeScan.dirty || codexScan.dirty || piScan.dirty)) {
    saveDiskScanIndex(resolvedHomeDir);
  }
  const openCodeEntries = openCodeCombined.externalEntries;
  const openCodeSubEntries = openCodeCombined.subscriptionEntries;
  const codexEntries = codexScan.entries;
  const claudeEntries = claudeScan.entries.filter((e) => !e.via);
  const gatewayEntries = claudeScan.entries.filter((e) => e.via);
  const gateway = splitGatewayUsage(accountUnavailable ? [] : gatewayEntries, fluenceData?.summaries.all?.days ?? []);
  const fluenceActivity = [
    ...openCodeCombined.fluenceActivity,
    ...codexScan.fluenceActivity,
    ...claudeScan.fluenceActivity,
    ...gateway.fluenceActivity,
    ...piScan.fluenceActivity
  ];
  const clineEntries = scanClineRooUsage({
    env: envOf(options),
    homeDir: options.homeDir,
    platform: options.platform,
    clineStorageDirs: options.clineStorageDirs,
    editorStorageDirs: options.editorStorageDirs,
    catalog,
    sinceMs
  }, fluenceActivity);
  const planByTool = {
    claude: claudePlan,
    codex: detectCodexPlan({ codexAuthPath: options.codexAuthPath, homeDir: options.homeDir }),
    antigravity: detectAntigravityPlan({ homeDir: options.homeDir }),
    gemini: "—",
    grok: "—",
    opencode: "Free",
    copilot: "Pro",
    pi: piScan.plan
  };
  const externalEntries = [...openCodeEntries, ...clineEntries, ...piScan.externalEntries, ...gateway.externalEntries];
  const subscriptionEntries = [
    ...claudeEntries,
    ...codexEntries,
    ...antigravityEntries,
    ...geminiEntries,
    ...scanGrokUsage(resolvedHomeDir, sinceMs),
    ...openCodeSubEntries,
    ...piScan.subscriptionEntries
  ];
  return {
    now,
    timeZone,
    bounds,
    baseUrl,
    apiKey,
    catalog,
    fluenceData,
    planByTool,
    externalEntries,
    subscriptionEntries,
    gatewayEntries,
    fluenceActivity,
    accountUnavailable,
    keyRefused: fluenceData?.keyRefused === true,
    ...codexScan.unreadLogs > 0 ? { unreadLogs: codexScan.unreadLogs } : {}
  };
}
function spendReport(usage) {
  const {
    now,
    timeZone,
    bounds,
    apiKey,
    catalog,
    fluenceData,
    planByTool,
    externalEntries,
    subscriptionEntries,
    fluenceActivity
  } = usage;
  const today = bounds.today.from;
  const hasFluenceUsage = Boolean(
    fluenceData && Object.values(fluenceData.summaries).some(
      (s) => s && (Number(s.charged_nano || 0) > 0 || Number(s.requests || 0) > 0)
    )
  );
  const mode = apiKey || hasFluenceUsage ? "connected" : "zero-key";
  const distinctExternalProviders = Array.from(new Set(externalEntries.map((e) => e.providerId)));
  const singleExternalProviderId = distinctExternalProviders.length === 1 ? distinctExternalProviders[0] : null;
  const externalSectionTitle = singleExternalProviderId ? `${hoverProviderName(singleExternalProviderId)} API` : "External APIs";
  const fluenceDays = fluenceData?.summaries.all?.days ?? [];
  const fluenceDates = new Set(fluenceDays.map((d) => d?.day));
  const apiActivity = [...externalEntries, ...fluenceActivity.filter((e) => fluenceDates.has(e.day))];
  const activityGrid = buildActivityGrid({ today, fluenceDays, externalEntries, subscriptionEntries, apiActivity });
  const periods = {};
  for (const key of PERIOD_KEYS) {
    const bound = bounds[key];
    const stats = fluenceData?.summaries?.[key] ?? null;
    const paidUsd = Math.max(0, Number(stats?.charged_nano || 0) / 1e9);
    const savedUsd = Math.max(0, Number(stats?.saved_nano || 0) / 1e9);
    const retailUsd = paidUsd + savedUsd;
    const discountPct = retailUsd > 0 ? Math.round(savedUsd / retailUsd * 100) : 0;
    const fluenceInput = Math.max(0, Number(stats?.input_tokens || 0));
    const fluenceOutput = Math.max(0, Number(stats?.output_tokens || 0));
    const fluenceCached = Math.max(0, Number(stats?.cached_tokens || 0));
    const fluenceTokens = fluenceInput + fluenceOutput;
    const fluenceModels = buildFluenceModelRows(stats, catalog);
    const extSlice = buildExternalPeriodSlice(
      externalEntries,
      bound,
      mode,
      singleExternalProviderId
    );
    const extInPeriod = externalEntries.filter(
      (e) => e.timestampMs >= bound.fromMs && e.timestampMs < bound.toMs
    );
    let extInput = 0;
    let extOutput = 0;
    let extCached = 0;
    const extByProv = /* @__PURE__ */ new Map();
    for (const e of extInPeriod) {
      const eIn = Math.max(
        0,
        Number(e.uncachedInput || 0) + Number(e.cacheRead || 0) + Number(e.cacheWrite || 0)
      );
      const eOut = Math.max(0, Number(e.output || 0));
      const eCached = Math.max(0, Number(e.cacheRead || 0));
      extInput += eIn;
      extOutput += eOut;
      extCached += eCached;
      const cur = extByProv.get(e.providerId) ?? {
        id: e.providerId,
        name: displayProviderName(e.providerId),
        tokens: 0,
        inputTokens: 0,
        outputTokens: 0,
        cachedTokens: 0,
        paidUsd: 0,
        deltaUsd: 0
      };
      cur.tokens += eIn + eOut;
      cur.inputTokens += eIn;
      cur.outputTokens += eOut;
      cur.cachedTokens += eCached;
      cur.paidUsd += Math.max(0, Number(e.externalCost || 0));
      cur.deltaUsd += Math.max(0, Number(e.wouldSave || 0));
      extByProv.set(e.providerId, cur);
    }
    const meteredApiRows = [];
    if (paidUsd > 0 || fluenceTokens > 0) {
      meteredApiRows.push({
        id: "fluence",
        name: "Fluence",
        tokens: fluenceTokens,
        tokensLabel: formatTokens(fluenceTokens),
        inputTokens: fluenceInput,
        outputTokens: fluenceOutput,
        cachedTokens: fluenceCached,
        inOutLabel: `${formatTokens(fluenceInput)} in · ${formatTokens(fluenceOutput)} out`,
        paidUsd,
        paidLabel: formatUsd(paidUsd),
        deltaUsd: savedUsd,
        deltaLabel: savedUsd > 0 ? `-${formatUsd(savedUsd)}` : "",
        isSaved: true
      });
    } else if (usage.accountUnavailable || usage.keyRefused) {
      meteredApiRows.push({
        id: "fluence",
        name: "Fluence",
        tokens: 0,
        tokensLabel: "–",
        inputTokens: 0,
        outputTokens: 0,
        cachedTokens: 0,
        inOutLabel: "",
        paidUsd: 0,
        paidLabel: usage.keyRefused ? "Key refused" : "Unavailable",
        deltaUsd: 0,
        deltaLabel: "",
        isSaved: true
      });
    }
    for (const prov of extByProv.values()) {
      meteredApiRows.push({
        id: prov.id,
        name: prov.name,
        tokens: prov.tokens,
        tokensLabel: formatTokens(prov.tokens),
        inputTokens: prov.inputTokens,
        outputTokens: prov.outputTokens,
        cachedTokens: prov.cachedTokens,
        inOutLabel: `${formatTokens(prov.inputTokens)} in · ${formatTokens(prov.outputTokens)} out`,
        paidUsd: prov.paidUsd,
        paidLabel: prov.paidUsd > 0 ? formatUsd(prov.paidUsd) : "–",
        deltaUsd: prov.deltaUsd,
        deltaLabel: prov.deltaUsd > 0 ? formatUsd(prov.deltaUsd) : "",
        isSaved: false
      });
    }
    meteredApiRows.sort((a, b) => {
      if (b.paidUsd !== a.paidUsd) return b.paidUsd - a.paidUsd;
      if (a.id === "fluence") return -1;
      if (b.id === "fluence") return 1;
      return b.tokens - a.tokens;
    });
    const subsInPeriod = subscriptionEntries.filter(
      (s) => s.timestampMs >= bound.fromMs && s.timestampMs < bound.toMs
    );
    let subInput = 0;
    let subOutput = 0;
    let subCached = 0;
    const subsByTool = /* @__PURE__ */ new Map();
    for (const s of subsInPeriod) {
      subInput += s.inputTokens;
      subOutput += s.outputTokens;
      subCached += s.cachedTokens;
      const cur = subsByTool.get(s.toolId) ?? {
        id: s.toolId,
        name: s.toolName,
        tokens: 0,
        inputTokens: 0,
        outputTokens: 0,
        cachedTokens: 0
      };
      cur.tokens += s.totalTokens;
      cur.inputTokens += s.inputTokens;
      cur.outputTokens += s.outputTokens;
      cur.cachedTokens += s.cachedTokens;
      subsByTool.set(s.toolId, cur);
    }
    const subscriptionRows = Array.from(subsByTool.values()).sort((a, b) => b.tokens - a.tokens).map((item) => ({
      id: item.id,
      name: item.name,
      tokens: item.tokens,
      tokensLabel: formatTokens(item.tokens),
      inputTokens: item.inputTokens,
      outputTokens: item.outputTokens,
      cachedTokens: item.cachedTokens,
      inOutLabel: `${formatTokens(item.inputTokens)} in · ${formatTokens(item.outputTokens)} out`,
      planLabel: planByTool[
        /** @type {keyof typeof planByTool} */
        item.id
      ] ?? "Plan"
    }));
    const apiSpendUsd = paidUsd + extSlice.externalPaidUsd;
    const apiTokens = fluenceTokens + extSlice.externalTokens;
    const subscriptionTokens = subscriptionRows.reduce((sum, row) => sum + row.tokens, 0);
    const totalInputTokens = fluenceInput + extInput + subInput;
    const totalOutputTokens = fluenceOutput + extOutput + subOutput;
    const totalCachedTokens = fluenceCached + extCached + subCached;
    const totalTokens = fluenceTokens + extInput + extOutput + subscriptionTokens;
    const cachePct = totalInputTokens > 0 ? Math.min(100, Math.round(totalCachedTokens / totalInputTokens * 100)) : 0;
    const canSaveUsd = Array.from(extByProv.values()).reduce((s, p) => s + p.deltaUsd, 0);
    const canSavePct = canSaveUsd > 0 && extSlice.externalPaidUsd > 0 ? Math.round(canSaveUsd / extSlice.externalPaidUsd * 100) : 0;
    periods[key] = {
      key,
      // Neutral unified summary fields
      totalTokens,
      totalTokensLabel: formatTokens(totalTokens),
      inputTokens: totalInputTokens,
      inputTokensLabel: formatTokens(totalInputTokens),
      outputTokens: totalOutputTokens,
      outputTokensLabel: formatTokens(totalOutputTokens),
      cachePct,
      cachePctLabel: `${cachePct}% cached`,
      apiSpendUsd,
      apiSpendLabel: formatUsd(apiSpendUsd),
      apiTokens,
      apiTokensLabel: formatTokens(apiTokens),
      apiIcons: rankedHarnesses(apiActivity.filter((e) => e.day >= bound.from && e.day <= bound.to)),
      subscriptionTokens,
      subscriptionTokensLabel: formatTokens(subscriptionTokens),
      subscriptionCount: subscriptionRows.length,
      subscriptionCountLabel: subscriptionRows.length === 0 ? "None" : `${subscriptionRows.length} active`,
      subscriptionIcons: rankedHarnesses(subsInPeriod),
      canSaveUsd,
      canSaveLabel: formatUsd(canSaveUsd),
      canSavePctLabel: canSavePct > 0 ? `-${canSavePct}%` : "",
      savedOnFluenceUsd: savedUsd,
      savedOnFluenceLabel: savedUsd > 0 ? `-${formatUsd(savedUsd)}` : "",
      meteredApiRows,
      subscriptionRows,
      // Existing Fluence + external detail fields
      paidUsd,
      paidLabel: formatUsd(paidUsd),
      retailUsd,
      retailLabel: formatUsd(retailUsd),
      savedUsd,
      savedLabel: formatUsd(savedUsd),
      discountPct,
      pctLabel: `-${discountPct}%`,
      fluenceTokens,
      fluenceTokensLabel: formatTokensLabel(fluenceTokens),
      cachedTokens: fluenceCached,
      fluenceModels,
      hasExternalAnyPeriod: externalEntries.length > 0,
      externalSectionTitle,
      externalEmptyMessage: key === "today" ? "No external API calls today" : "No external API calls in this period",
      ...extSlice,
      defaultDayIdx: pickDefaultDayIndex(activityGrid, bound, key)
    };
  }
  return {
    mode,
    generatedAt: now.toISOString(),
    timeZone,
    signupUrl: FLUENCE_SIGNUP_URL,
    initCommand: FLUENCE_INIT_CMD,
    periods,
    activityGrid,
    plan: fluenceData?.plan ?? null,
    balanceUsd: fluenceData?.balanceUsd ?? null,
    balanceLabel: fluenceData?.balanceLabel ?? null,
    ...usage.accountUnavailable ? { accountUnavailable: true } : {},
    ...usage.keyRefused ? { keyRefused: true } : {},
    ...usage.unreadLogs ? { unreadLogs: usage.unreadLogs } : {}
  };
}

// packages/bb-plugin-ai-spend/core/ranking.mjs
var RANKING_URL = "https://inference.fluence.cloud";
var ENGINE = "2";
var YEAR = 363;
var MAX_ROWS = 6e3;
var SQUARES = 24;
function rankingRows(usage, since) {
  const local = localDayString(usage.now);
  const utc = usage.now.toISOString().slice(0, 10);
  const to = local > utc ? local : utc;
  const oldest = shiftUtcDay(local < utc ? local : utc, -YEAR);
  const from = since && since > oldest ? since : oldest;
  const models = /* @__PURE__ */ new Map();
  const modelOf = (name, family) => {
    const raw = String(name || "").trim().toLowerCase();
    let model = models.get(raw);
    if (model === void 0) {
      const match = matchCatalogModel(raw, usage.catalog);
      model = match ? String(match.id).toLowerCase() : "";
      models.set(raw, model);
    }
    return model || `~${family}`;
  };
  const rows = /* @__PURE__ */ new Map();
  const add = (day, tool, via, model, counts) => {
    if (day < from || day > to) return;
    const key = `${day}|${tool}|${via}|${model}`;
    const row = rows.get(key) ?? { day, tool, via, model, input: 0, output: 0, cached: 0, paid: 0, save: 0 };
    row.input += counts.input;
    row.output += counts.output;
    row.cached += counts.cached;
    row.paid += counts.paid ?? 0;
    row.save += counts.save ?? 0;
    rows.set(key, row);
  };
  for (
    const entry of
    /** @type {any[]} */
    usage.subscriptionEntries
  ) {
    add(entry.day, toolCode(entry.toolId), "sub", modelOf(entry.model, entry.family), {
      // A log without a split has the total alone; it counts as input.
      input: entry.totalTokens - entry.outputTokens,
      output: entry.outputTokens,
      cached: entry.cachedTokens
    });
  }
  for (
    const entry of
    /** @type {any[]} */
    usage.gatewayEntries
  ) {
    add(entry.utcDay, toolCode(entry.toolId), "gw", modelOf(entry.model, entry.family), {
      input: entry.inputTokens,
      output: entry.outputTokens,
      cached: entry.cachedTokens
    });
  }
  for (
    const entry of
    /** @type {any[]} */
    usage.externalEntries
  ) {
    if (entry.gateway) continue;
    add(entry.day, toolCode(entry.toolId), apiCode(entry.providerId), modelOf(entry.modelId, entry.family), {
      input: entry.totalTokens - entry.output,
      output: entry.output,
      cached: entry.cacheRead,
      paid: entry.externalCost * 1e6,
      save: entry.wouldSave * 1e6
    });
  }
  const whole = (value) => Math.max(0, Math.round(value));
  const sent = [...rows.values()].map((row) => {
    const input = whole(row.input);
    return { ...row, input, output: whole(row.output), cached: Math.min(input, whole(row.cached)), paid: whole(row.paid), save: whole(row.save) };
  }).filter((row) => row.input + row.output > 0).sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.input - a.input);
  if (sent.length > MAX_ROWS) throw new Error(`Too many usage rows to send (${sent.length})`);
  const plans = {};
  for (const [tool, plan] of Object.entries(usage.planByTool)) {
    if (plan && plan !== "—" && sent.some((row) => row.via === "sub" && row.tool === toolCode(tool))) plans[toolCode(tool)] = plan;
  }
  return { from, to, rows: sent, plans };
}
function preview(report) {
  const squares = report.activityGrid.slice(-SQUARES).map((day) => day.level > 0 ? `${familyCode(day.dominantFamily)}${day.level}` : "a0").join("");
  return { tokens: Math.round(report.periods["30d"].totalTokens), squares };
}
var UNLINKED = { token: null, through: null, at: 0, place: null };
var sourceFile = (homeDir) => path2.join(homeDir, ".fluence", "usage-source.json");
function readSource(homeDir = os2.homedir()) {
  try {
    const saved = JSON.parse(readFileSync2(sourceFile(homeDir), "utf8"));
    if (typeof saved.machine === "string" && /^[A-Za-z0-9_-]{32,64}$/.test(saved.machine)) {
      return {
        machine: saved.machine,
        token: typeof saved.token === "string" && saved.token.startsWith("flr_") ? saved.token : null,
        through: typeof saved.through === "string" ? saved.through : null,
        at: Number(saved.at) || 0,
        place: saved.place && typeof saved.place === "object" ? saved.place : null
      };
    }
  } catch {
  }
  return { machine: randomBytes(24).toString("base64url"), ...UNLINKED };
}
function writeSource(source, homeDir = os2.homedir()) {
  writePrivate(sourceFile(homeDir), source);
}
var JOIN_EXPIRES_MS = 15 * 6e4;
var joinFile = (homeDir) => path2.join(homeDir, ".fluence", "usage-join.json");
function writePrivate(file, value) {
  mkdirSync2(path2.dirname(file), { recursive: true, mode: 448 });
  const draft = `${file}.${process.pid}.tmp`;
  writeFileSync2(draft, JSON.stringify(value), { mode: 384 });
  chmodSync(draft, 384);
  renameSync2(draft, file);
}
function pendingJoin(homeDir = os2.homedir()) {
  try {
    const { url, code, secret, until } = JSON.parse(readFileSync2(joinFile(homeDir), "utf8"));
    const isOpen = [url, code, secret].every((part) => typeof part === "string" && part) && until > Date.now();
    return isOpen && !readSource(homeDir).token ? { url, code, secret, until } : null;
  } catch {
    return null;
  }
}
var HOSTS = { bb: "BB", cli: "Terminal", vscode: "VS Code", orca: "Orca", claude: "Claude Code", pi: "Pi", cmux: "cmux", opencode: "OpenCode" };
var machineLabel = (client, platform = process.platform) => `${platform === "darwin" ? "Mac" : platform === "win32" ? "Windows" : "Linux"} · ${/** @type {Record<string, string>} */
HOSTS[client] ?? client}`;
var RankingError = class extends Error {
  /** @param {number} status @param {string} message */
  constructor(status, message) {
    super(message);
    this.status = status;
  }
};
async function call(route, { origin = RANKING_URL, fetchImpl = fetch, timeoutMs = 2e4, ...init }) {
  const response = await fetchTwice(fetchImpl, new URL(route, origin), {
    ...init,
    headers: { "content-type": "application/json", ...init.headers },
    signal: AbortSignal.timeout(timeoutMs)
  });
  const body = await response.json().catch(() => null);
  if (!response.ok) throw new RankingError(response.status, body?.error?.message ?? `Fluence answered HTTP ${response.status}`);
  return { status: response.status, body };
}
async function startJoin({ client, report, homeDir = os2.homedir(), origin, fetchImpl }) {
  const source = readSource(homeDir);
  writeSource(source, homeDir);
  const { body } = await call("/api/top/link", {
    method: "POST",
    origin,
    fetchImpl,
    body: JSON.stringify({
      machine: source.machine,
      client: client === "bb" || client === "vscode" ? client : "cli",
      label: machineLabel(client),
      ...preview(report)
    })
  });
  const { url, code, secret } = (
    /** @type {{ url: string, code: string, secret: string }} */
    body
  );
  writePrivate(joinFile(homeDir), { url, code, secret, until: Date.now() + JOIN_EXPIRES_MS });
  return { url, code, secret };
}
async function claimJoin({ code, secret, homeDir = os2.homedir(), origin, fetchImpl }) {
  const { status, body } = await call("/api/top/link/claim", { method: "POST", origin, fetchImpl, body: JSON.stringify({ code, secret }) }).catch((error) => {
    if (error.status === 410 && pendingJoin(homeDir)?.code === code) rmSync(joinFile(homeDir), { force: true });
    throw error;
  });
  if (status === 202) return false;
  const source = readSource(homeDir);
  if (source.token !== body.token) writeSource({ ...source, ...UNLINKED, token: body.token }, homeDir);
  rmSync(joinFile(homeDir), { force: true });
  return true;
}
async function syncRanking({ usage, homeDir = os2.homedir(), origin, fetchImpl }) {
  const source = readSource(homeDir);
  if (!source.token || usage.catalog.length === 0) return null;
  if (usage.unreadLogs) return source.place;
  const week = shiftUtcDay(usage.now.toISOString().slice(0, 10), -7);
  const since = source.through ? shiftUtcDay(source.through, -3) : void 0;
  const { from, to, rows, plans } = rankingRows(usage, since && since < week ? since : since && week);
  try {
    const { body } = await call("/api/top/usage", {
      method: "POST",
      origin,
      fetchImpl,
      headers: { authorization: `Bearer ${source.token}` },
      body: JSON.stringify({ engine: ENGINE, from, to, plans, rows })
    });
    const place2 = (
      /** @type {import("./ranking.mjs").Place} */
      body
    );
    if (readSource(homeDir).token !== source.token) return null;
    writeSource({ ...source, through: usage.now.toISOString().slice(0, 10), at: usage.now.getTime(), place: place2 }, homeDir);
    return place2;
  } catch (error) {
    if (!(error instanceof RankingError) || error.status !== 401) throw error;
    if (readSource(homeDir).token === source.token) writeSource({ machine: source.machine, ...UNLINKED }, homeDir);
    return null;
  }
}
async function leaveRanking({ homeDir = os2.homedir(), origin, fetchImpl } = {}) {
  rmSync(joinFile(homeDir), { force: true });
  const source = readSource(homeDir);
  if (!source.token) return false;
  try {
    await call("/api/top/usage", { method: "DELETE", origin, fetchImpl, headers: { authorization: `Bearer ${source.token}` } });
  } catch (error) {
    if (!(error instanceof RankingError) || error.status !== 401) throw error;
  }
  rmSync(sourceFile(homeDir), { force: true });
  return true;
}
async function wouldBe(tokens, { origin, fetchImpl } = {}) {
  const { body } = await call("/api/top/thresholds", { origin, fetchImpl, timeoutMs: 5e3 });
  if (!body?.open || !(tokens > 0)) return null;
  const month = body["30d"] ?? { people: 0, tokens: [] };
  const above = month.tokens.filter((value) => value >= tokens).length;
  if (above === month.tokens.length && month.people > above) return null;
  return { rank: above + 1, people: (
    /** @type {number} */
    month.people
  ) };
}
var SYNC_EVERY = 5 * 6e4;
async function rankingState({ usage, report, force = false, homeDir = os2.homedir(), origin, fetchImpl }) {
  const pending = pendingJoin(homeDir);
  if (pending) await claimJoin({ ...pending, homeDir, origin, fetchImpl }).catch(() => {
  });
  const { token, at, place: last } = readSource(homeDir);
  if (token) {
    const fresh = !force && last && usage.now.getTime() - at < SYNC_EVERY;
    const place2 = fresh ? last : await syncRanking({ usage, homeDir, origin, fetchImpl });
    if (place2) return { state: "joined", ...place2 };
    if (readSource(homeDir).token) return last ? { state: "joined", ...last } : { state: "closed" };
  }
  const offer = await wouldBe(report.periods["30d"].totalTokens, { origin, fetchImpl });
  return offer ? { state: "offer", ...offer } : { state: "closed" };
}

// packages/bb-plugin-ai-spend/core/share-code.mjs
var GRID_CELLS = 364;
var LEVELS = 5;
var DAY_MS2 = 864e5;
var MAX_TOKENS = 999999999999999;
var MAX_CENTS = 99999999999;
var THEME_COLORS = (
  /** @type {const} */
  ["surface", "text", "muted", "subtle", "border", "recessed", "positive", "warning"]
);
var DEFAULT_THEME = Object.freeze({
  dark: false,
  surface: "#ffffff",
  text: "#333333",
  muted: "#525252",
  subtle: "#636363",
  border: "#dfdfdf",
  recessed: "#f3f3f3",
  positive: "#417353",
  warning: "#82543b"
});
function count(value, max) {
  return Number.isFinite(value) && value > 0 ? Math.min(max, Math.round(value)) : 0;
}
var b36 = (value, max = MAX_TOKENS) => count(value, max).toString(36);
var cents = (usd) => b36(usd * 100, MAX_CENTS);
var codes = (ids) => [...new Set(ids.map(toolCode))].join("") || "0";
function mergeRows(rows, code, add) {
  const merged = /* @__PURE__ */ new Map();
  for (const row of rows) {
    const key = code(row.id);
    const prev = merged.get(key);
    merged.set(key, prev ? add(prev, row) : row);
  }
  return [...merged];
}
function encodeGrid(grid) {
  if (grid.length !== GRID_CELLS || !grid.some((day) => day.level > 0)) return "0";
  const used = [...new Set(grid.filter((day) => day.level > 0).map((day) => familyCode(day.dominantFamily)))].sort();
  const radix = BigInt(1 + used.length * LEVELS);
  let packed = BigInt(0);
  for (const day of grid) {
    const level = Math.max(0, Math.min(LEVELS, Math.round(day.level)));
    const digit = level === 0 ? 0 : 1 + used.indexOf(familyCode(day.dominantFamily)) * LEVELS + (level - 1);
    packed = packed * radix + BigInt(digit);
  }
  const lastDay = Math.round(Date.parse(`${grid[GRID_CELLS - 1].date}T00:00:00.000Z`) / DAY_MS2);
  return `${b36(lastDay)}-${used.join("")}-${packed.toString(36)}`;
}
function encodeTheme(theme) {
  return `${theme.dark ? "d" : "l"}${THEME_COLORS.map((name) => theme[name].slice(1).toLowerCase()).join("")}`;
}
function encodeShare(report, key, theme = DEFAULT_THEME, dayIdx = report.periods[key].defaultDayIdx) {
  const period2 = report.periods[key];
  const subscriptions = mergeRows(period2.subscriptionRows, toolCode, (a, b) => ({ ...a, tokens: a.tokens + b.tokens })).map(([code, row]) => `${code}-${b36(row.tokens)}-${Math.max(0, PLANS.indexOf(row.planLabel))}`);
  const apis = mergeRows(period2.meteredApiRows.filter((row) => row.tokens > 0 || row.paidUsd > 0), apiCode, (a, b) => ({
    ...a,
    tokens: a.tokens + b.tokens,
    paidUsd: a.paidUsd + b.paidUsd,
    deltaUsd: a.deltaUsd + b.deltaUsd
  })).map(([code, row]) => `${code}-${b36(row.tokens)}-${cents(row.paidUsd)}-${cents(row.deltaUsd)}`);
  const grid = encodeGrid(report.activityGrid);
  const day = report.activityGrid[dayIdx];
  return [
    `v2_${key}`,
    [b36(period2.totalTokens), b36(period2.inputTokens), b36(period2.outputTokens), b36(period2.cachePct, 100)].join("-"),
    subscriptions.join("_") || "0",
    apis.join("_") || "0",
    `${codes(period2.subscriptionIcons)}-${codes(period2.apiIcons)}`,
    grid === "0" || !day ? "0" : [b36(dayIdx), b36(day.totalTokens), b36(day.inputTokens), b36(day.outputTokens), cents(day.totalUsd), codes(day.activeTools)].join("-"),
    grid,
    encodeTheme(theme)
  ].join(".");
}

// packages/bb-plugin-ai-spend/post-links.ts
var SHARE_TARGETS = ["x", "facebook", "threads"];
var query = (params) => new URLSearchParams(params).toString().replaceAll("+", "%20");
function postHref(target, link, text) {
  if (target === "x") return `https://x.com/intent/post?${query({ text, url: link })}`;
  if (target === "facebook") return `https://www.facebook.com/sharer/sharer.php?${query({ u: link })}`;
  return `https://www.threads.com/intent/post?${query({ text, url: link })}`;
}

// packages/claude-ai-spend/src/helper.ts
var RETRY_MS = [400, 1200];
var FETCH_TIMEOUT_MS = 2e4;
var BROWSER_MS = 1500;
var NO_CONNECTION = 2;
var isOffline = false;
var steadyFetch = async (url, init) => {
  for (let tries = 0; ; tries++) {
    try {
      const response = await fetch(url, { ...init, signal: init?.signal ?? AbortSignal.timeout(FETCH_TIMEOUT_MS) });
      const body = await response.arrayBuffer();
      isOffline = false;
      return new Response(response.status === 204 ? null : body, { status: response.status, headers: response.headers });
    } catch (error) {
      if (isOffline || tries === RETRY_MS.length || init?.signal?.aborted) {
        isOffline = true;
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, RETRY_MS[tries]));
    }
  }
};
var JOIN_POLL_MS = 3e3;
var DARK_THEME = {
  dark: true,
  surface: "#1f1e1d",
  text: "#f0eee6",
  muted: "#b5b3aa",
  subtle: "#98968e",
  border: "#3d3c39",
  recessed: "#2b2a28",
  positive: "#8ee38a",
  warning: "#ffd18a"
};
var byPeriod = (read) => Object.fromEntries(PERIOD_KEYS.map((key) => [key, read(key)]));
function period(report, key) {
  const from = report.periods[key];
  return {
    totalTokensLabel: from.totalTokensLabel,
    inputTokensLabel: from.inputTokensLabel,
    outputTokensLabel: from.outputTokensLabel,
    cachePctLabel: from.cachePctLabel,
    subscriptionCount: from.subscriptionCount,
    subscriptionTokensLabel: from.subscriptionTokensLabel,
    subscriptions: from.subscriptionRows.map(({ id, name, tokensLabel, planLabel }) => ({ id, name, tokensLabel, value: planLabel })),
    apiSpendLabel: from.apiSpendLabel,
    apiTokensLabel: from.apiTokensLabel,
    apis: from.meteredApiRows.map(({ id, name, tokensLabel, paidLabel, deltaLabel, isSaved }) => ({
      id,
      name,
      tokensLabel,
      value: paidLabel,
      ...deltaLabel ? { delta: deltaLabel, isSaved } : {}
    })),
    canSaveUsd: from.canSaveUsd,
    canSaveLabel: from.canSaveLabel,
    canSavePctLabel: from.canSavePctLabel,
    savedOnFluenceLabel: from.savedOnFluenceLabel,
    savedLabel: from.savedLabel,
    defaultDayIdx: from.defaultDayIdx
  };
}
function place(ranking) {
  if (ranking.state !== "joined") return ranking;
  return { state: "joined", review: ranking.review, rank: ranking.rank, url: ranking.url };
}
function snapshot(report, ranking, now, isWithoutPrices = false) {
  return {
    day: localDayString(now),
    at: now.getTime(),
    signupUrl: report.signupUrl,
    periods: byPeriod((key) => period(report, key)),
    days: report.activityGrid.map((day) => ({ text: day.hoverText, family: day.dominantFamily, level: day.level })),
    tokens30d: report.periods["30d"].totalTokens,
    isLocalOnly: report.accountUnavailable === true || isWithoutPrices,
    isOffline: isWithoutPrices,
    ranking,
    cards: {
      light: byPeriod((key) => encodeShare(report, key, DEFAULT_THEME)),
      dark: byPeriod((key) => encodeShare(report, key, DARK_THEME))
    }
  };
}
async function openBrowser(url) {
  if (!url.startsWith("https://") || process.env.SSH_CONNECTION) return false;
  const [command, ...args] = process.platform === "darwin" ? ["open", url] : process.platform === "win32" ? ["rundll32", "url.dll,FileProtocolHandler", url] : ["xdg-open", url];
  return new Promise((resolve) => {
    const child = spawn(command, args, { detached: true, stdio: "ignore" });
    const timer = setTimeout(() => resolve(true), BROWSER_MS);
    const settle = (opened) => {
      clearTimeout(timer);
      resolve(opened);
    };
    child.on("error", () => settle(false));
    child.on("exit", (code) => settle(code === 0));
    child.unref();
  });
}
function held(ranking) {
  if (readSource().token !== null) return ranking?.state === "joined" ? ranking : { state: "unavailable" };
  return ranking?.state === "offer" ? ranking : { state: "closed" };
}
async function awaitJoin(pending, line) {
  while (pending && Date.now() < pending.until) {
    const answer = await claimJoin(pending).catch((error) => error.status === 410 ? null : false);
    if (answer !== false) break;
    await new Promise((resolve) => setTimeout(resolve, JOIN_POLL_MS));
  }
  line({ linked: readSource().token !== null });
}
var COMMANDS = {
  async report({ force, acceptMissingAccount, ranking }, line) {
    const now = /* @__PURE__ */ new Date();
    const usage = await collectUsage({ now, acceptMissingAccount, fetchImpl: steadyFetch });
    const isWithoutPrices = usage.catalog.length === 0;
    if (isWithoutPrices && !acceptMissingAccount) throw new Error("No prices");
    const report = spendReport(usage);
    const next = await rankingState({ usage, report, force, fetchImpl: steadyFetch }).then((state) => state.state === "closed" ? held() : place(state), () => held(ranking));
    line(snapshot(report, next, now, isWithoutPrices));
  },
  async join({ tokens30d = 0, days = [], open }, line) {
    const report = {
      periods: { "30d": { totalTokens: tokens30d } },
      activityGrid: days.map(({ family, level }) => ({ dominantFamily: family, level }))
    };
    const { url } = await startJoin({ client: "claude", report, fetchImpl: steadyFetch });
    const pending = pendingJoin();
    line({ url, opened: open ? await openBrowser(url) : false });
    await awaitJoin(pending, line);
  },
  /** Goes on with a join that Claude Code was closed on. */
  async resume(_input, line) {
    const pending = pendingJoin();
    if (pending) line({ url: pending.url });
    await awaitJoin(pending, line);
  },
  async open({ url = "" }, line) {
    line({ url, opened: await openBrowser(url) });
  },
  async leave(_input, line) {
    line({ left: await leaveRanking({ fetchImpl: steadyFetch }) });
  },
  async share({ card, target, open }, line) {
    const { token } = readSource();
    const response = await steadyFetch(new URL("/s/new", RANKING_URL), {
      method: "POST",
      // From a linked machine the card shows its owner's name and place.
      headers: { "content-type": "application/json", ...token ? { authorization: `Bearer ${token}` } : {} },
      body: JSON.stringify({ card }),
      signal: AbortSignal.timeout(15e3)
    });
    if (!response.ok) throw new Error(`Fluence answered HTTP ${response.status}`);
    const { url, text } = await response.json();
    const href = SHARE_TARGETS.includes(target) ? postHref(target, url, text) : url;
    line({ url: href, opened: open && target !== "copy" ? await openBrowser(href) : false });
  }
};
async function run(command, input, line) {
  if (!Object.hasOwn(COMMANDS, command)) throw new Error("Unknown command");
  await COMMANDS[command](input, line);
}
if (true) {
  const input = (await readAll(process.stdin)).trim();
  const line = (value) => void process.stdout.write(`${JSON.stringify(value)}
`);
  await run(process.argv[2] ?? "", input ? JSON.parse(input) : {}, line).then(
    () => process.stdout.write("", () => process.exit(0)),
    (error) => process.stderr.write(`${error.name}: ${error.message}
`, () => process.exit(isOffline ? NO_CONNECTION : 1))
  );
}
export {
  run,
  snapshot
};
