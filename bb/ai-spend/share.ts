import { formatShortDateUtc, formatTokens, formatUsd } from "./core/format.mjs";

/*
  A shared card is one line of text: v2_<period>.<totals>.<subscriptions>.<apis>.<icons>.<day>.<grid>.<theme>.
  Only numbers, colours and codes from the tables below go in, so a private gateway, a path or a repository name
  never reaches a public link. The site keeps the line under a short id and decodes it for the page and its image.
*/

export const SHARE_PERIODS = ["all", "30d", "7d", "today"] as const;
export type SharePeriod = (typeof SHARE_PERIODS)[number];

export const PERIOD_LABELS: Record<SharePeriod, string> = {
  all: "All time",
  "30d": "30d",
  "7d": "7d",
  today: "Today",
};

type Entry = readonly [id: string, name: string];

/** Coding tools by code. `xx` stands for any tool outside the table. */
const TOOLS: Record<string, Entry> = {
  cx: ["codex", "Codex"],
  cl: ["claude", "Claude Code"],
  ag: ["antigravity", "Antigravity"],
  gm: ["gemini", "Gemini CLI"],
  gk: ["grok", "Grok"],
  oc: ["opencode", "OpenCode"],
  cp: ["copilot", "Copilot"],
  cn: ["cline", "Cline"],
  rc: ["roo-code", "Roo Code"],
  xx: ["other", "Other"],
};

/** Metered APIs by code. `xx` stands for any API outside the table. */
const APIS: Record<string, Entry> = {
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
  xx: ["other", "Other API"],
};

const API_ALIASES: Record<string, string> = {
  "fluence-anthropic": "fluence",
  anthropic: "anthropic-api",
  togetherai: "together",
  "fireworks-ai": "fireworks",
};

const PLANS = ["Plan", "Free", "Plus", "Pro", "Max", "Team", "Enterprise", "Ultra", "—"] as const;

const FAMILIES: Record<string, string> = {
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
  n: "Qwen",
};

export const GRID_CELLS = 364;
const LEVELS = 5;
const DAY_MS = 86_400_000;
const MAX_TOKENS = 999_999_999_999_999;
const MAX_CENTS = 99_999_999_999;
const PAYLOAD_RE = /^v2_[a-z0-9._-]{10,1700}$/;

export interface ShareReport {
  periods: Record<SharePeriod, {
    totalTokens: number;
    inputTokens: number;
    outputTokens: number;
    cachePct: number;
    subscriptionIcons: string[];
    apiIcons: string[];
    subscriptionRows: { id: string; tokens: number; planLabel: string }[];
    meteredApiRows: { id: string; tokens: number; paidUsd: number; deltaUsd: number }[];
    defaultDayIdx: number;
  }>;
  activityGrid: {
    date: string;
    totalTokens: number;
    inputTokens: number;
    outputTokens: number;
    totalUsd: number;
    activeTools: string[];
    dominantFamily: string | null;
    level: number;
  }[];
}

/** What the card draws: the fields of the widget's own report that its body reads. */
export interface CardPeriod {
  totalTokensLabel: string;
  /** Absent in a link that carries no input and output split. */
  inputTokensLabel?: string;
  outputTokensLabel?: string;
  cachePctLabel?: string;
  subscriptionCount: number;
  subscriptionIcons: string[];
  subscriptionTokensLabel: string;
  /** Null in a link that covers metered APIs only. */
  subscriptionRows: {
    id: string;
    name: string;
    tokensLabel: string;
    inOutLabel?: string;
    planLabel: string;
  }[] | null;
  apiSpendLabel: string;
  apiIcons: string[];
  apiTokensLabel: string;
  meteredApiRows: {
    id: string;
    name: string;
    tokensLabel: string;
    inOutLabel?: string;
    paidLabel: string;
    deltaLabel: string;
    isSaved: boolean;
  }[];
  canSaveUsd: number;
  canSaveLabel: string;
  canSavePctLabel: string;
  savedOnFluenceLabel: string;
  savedLabel: string;
}

export interface CardDay {
  index: number;
  hoverText: string;
  activeTools: string[];
  dominantFamily: string | null;
  level: number;
}

/** The colours the card has in its owner's BB, whatever theme that is. */
export interface CardTheme {
  dark: boolean;
  surface: string;
  text: string;
  muted: string;
  subtle: string;
  border: string;
  recessed: string;
  positive: string;
  warning: string;
}

export const THEME_COLORS = ["surface", "text", "muted", "subtle", "border", "recessed", "positive", "warning"] as const;

/** BB's default light theme, for a link that names no theme. */
export const DEFAULT_THEME: CardTheme = {
  dark: false,
  surface: "#ffffff",
  text: "#333333",
  muted: "#525252",
  subtle: "#636363",
  border: "#dfdfdf",
  recessed: "#f3f3f3",
  positive: "#417353",
  warning: "#82543b",
};

export interface SharedCard {
  period: SharePeriod;
  theme: CardTheme;
  card: CardPeriod;
  /** Null when the link has no day with activity. */
  activity: { grid: CardDay[]; selectedIdx: number } | null;
  /** Metered APIs other than Fluence, for the price comparison after sign-in. */
  external: { id: string; tokens: number; paidUsd: number; savedUsd: number }[];
  tools: string[];
}

function codeOf(table: Record<string, Entry>, id: string): string {
  return Object.keys(table).find((code) => table[code][0] === id) ?? "xx";
}

const toolCode = (id: string) => codeOf(TOOLS, id);
const apiCode = (id: string) => codeOf(APIS, API_ALIASES[id] ?? id);

function count(value: number, max: number): number {
  return Number.isFinite(value) && value > 0 ? Math.min(max, Math.round(value)) : 0;
}

const b36 = (value: number, max = MAX_TOKENS) => count(value, max).toString(36);
const cents = (usd: number) => b36(usd * 100, MAX_CENTS);
const codes = (ids: string[]) => [...new Set(ids.map(toolCode))].join("") || "0";

/** Rows with the same code become one row, in the order of the first. */
function mergeRows<T extends { id: string }>(rows: T[], code: (id: string) => string, add: (into: T, row: T) => T): [string, T][] {
  const merged = new Map<string, T>();
  for (const row of rows) {
    const key = code(row.id);
    const prev = merged.get(key);
    merged.set(key, prev ? add(prev, row) : row);
  }
  return [...merged];
}

/** Days as digits of one number, newest last, so the empty days at the start cost nothing. */
function encodeGrid(grid: ShareReport["activityGrid"]): string {
  if (grid.length !== GRID_CELLS || !grid.some((day) => day.level > 0)) return "0";
  const letterOf = (family: string | null) =>
    Object.keys(FAMILIES).find((letter) => FAMILIES[letter] === family) ?? "m";
  const used = [...new Set(grid.filter((day) => day.level > 0).map((day) => letterOf(day.dominantFamily)))].sort();
  const radix = BigInt(1 + used.length * LEVELS);
  let packed = BigInt(0);
  for (const day of grid) {
    const level = Math.max(0, Math.min(LEVELS, Math.round(day.level)));
    const digit = level === 0 ? 0 : 1 + used.indexOf(letterOf(day.dominantFamily)) * LEVELS + (level - 1);
    packed = packed * radix + BigInt(digit);
  }
  const lastDay = Math.round(Date.parse(`${grid[GRID_CELLS - 1].date}T00:00:00.000Z`) / DAY_MS);
  return `${b36(lastDay)}-${used.join("")}-${packed.toString(36)}`;
}

function encodeTheme(theme: CardTheme): string {
  return `${theme.dark ? "d" : "l"}${THEME_COLORS.map((name) => theme[name].slice(1).toLowerCase()).join("")}`;
}

function decodeTheme(raw: string | undefined): CardTheme {
  if (raw === undefined) return DEFAULT_THEME;
  if (!/^[dl][0-9a-f]{48}$/.test(raw)) throw new Malformed();
  const colors = Object.fromEntries(THEME_COLORS.map((name, i) => [name, `#${raw.slice(1 + i * 6, 7 + i * 6)}`]));
  return { dark: raw[0] === "d", ...(colors as Omit<CardTheme, "dark">) };
}

export function encodeShare(report: ShareReport, key: SharePeriod, theme: CardTheme = DEFAULT_THEME): string {
  const period = report.periods[key];
  const subscriptions = mergeRows(period.subscriptionRows, toolCode, (a, b) => ({ ...a, tokens: a.tokens + b.tokens }))
    .map(([code, row]) => `${code}-${b36(row.tokens)}-${Math.max(0, (PLANS as readonly string[]).indexOf(row.planLabel))}`);
  const apis = mergeRows(period.meteredApiRows, apiCode, (a, b) => ({
    ...a,
    tokens: a.tokens + b.tokens,
    paidUsd: a.paidUsd + b.paidUsd,
    deltaUsd: a.deltaUsd + b.deltaUsd,
  })).map(([code, row]) => `${code}-${b36(row.tokens)}-${cents(row.paidUsd)}-${cents(row.deltaUsd)}`);
  const grid = encodeGrid(report.activityGrid);
  const day = report.activityGrid[period.defaultDayIdx];
  return [
    `v2_${key}`,
    [b36(period.totalTokens), b36(period.inputTokens), b36(period.outputTokens), b36(period.cachePct, 100)].join("-"),
    subscriptions.join("_") || "0",
    apis.join("_") || "0",
    `${codes(period.subscriptionIcons)}-${codes(period.apiIcons)}`,
    grid === "0" || !day
      ? "0"
      : [b36(period.defaultDayIdx), b36(day.totalTokens), b36(day.inputTokens), b36(day.outputTokens), cents(day.totalUsd), codes(day.activeTools)].join("-"),
    grid,
    encodeTheme(theme),
  ].join(".");
}

class Malformed extends Error {}

function num(raw: string | undefined, max = MAX_TOKENS): number {
  if (!raw || !/^[0-9a-z]{1,11}$/.test(raw)) throw new Malformed();
  const value = Number.parseInt(raw, 36);
  // One spelling per number, so one card has one link.
  if (value > max || value.toString(36) !== raw) throw new Malformed();
  return value;
}

function fields(raw: string, length: number): string[] {
  const parts = raw.split("-");
  if (parts.length !== length) throw new Malformed();
  return parts;
}

function rows<T>(raw: string, table: Record<string, Entry>, length: number, read: (entry: Entry, parts: string[]) => T): T[] {
  if (raw === "0") return [];
  const seen = new Set<string>();
  return raw.split("_").map((item) => {
    const [code, ...parts] = fields(item, length);
    if (!Object.hasOwn(table, code) || seen.has(code)) throw new Malformed();
    seen.add(code);
    return read(table[code], parts);
  });
}

function tools(raw: string): string[] {
  if (raw === "0") return [];
  const found = raw.match(/../g) ?? [];
  if (found.join("") !== raw || new Set(found).size !== found.length || found.some((code) => !Object.hasOwn(TOOLS, code))) {
    throw new Malformed();
  }
  return found.map((code) => TOOLS[code][0]);
}

function bigFromBase36(raw: string): bigint {
  if (!/^[1-9a-z][0-9a-z]*$/.test(raw)) throw new Malformed();
  let value = BigInt(0);
  for (const digit of raw) value = value * BigInt(36) + BigInt(Number.parseInt(digit, 36));
  return value;
}

function decodeGrid(raw: string, dayRaw: string): SharedCard["activity"] {
  if (raw === "0") {
    if (dayRaw !== "0") throw new Malformed();
    return null;
  }
  const [lastRaw, used, packedRaw] = fields(raw, 3);
  const lastDay = num(lastRaw, 100_000);
  if (!used || [...used].some((letter, i) => !Object.hasOwn(FAMILIES, letter) || (i > 0 && letter <= used[i - 1]))) throw new Malformed();
  const radix = BigInt(1 + used.length * LEVELS);
  let packed = bigFromBase36(packedRaw);
  const [indexRaw, tokensRaw, inputRaw, outputRaw, centsRaw, toolsRaw] = fields(dayRaw, 6);
  const selectedIdx = num(indexRaw, GRID_CELLS - 1);
  const total = num(tokensRaw);
  const input = num(inputRaw);
  const output = num(outputRaw);
  const spent = num(centsRaw, MAX_CENTS) / 100;
  if (input + output > total) throw new Malformed();

  const grid = new Array<CardDay>(GRID_CELLS);
  for (let index = GRID_CELLS - 1; index >= 0; index--) {
    const digit = Number(packed % radix);
    packed /= radix;
    const label = formatShortDateUtc((lastDay - (GRID_CELLS - 1 - index)) * DAY_MS);
    grid[index] = {
      index,
      hoverText: label,
      activeTools: [],
      dominantFamily: digit === 0 ? null : FAMILIES[used[Math.floor((digit - 1) / LEVELS)]],
      level: digit === 0 ? 0 : ((digit - 1) % LEVELS) + 1,
    };
  }
  if (packed !== BigInt(0)) throw new Malformed();

  const selected = grid[selectedIdx];
  selected.activeTools = tools(toolsRaw);
  selected.hoverText = [
    selected.hoverText,
    `${formatTokens(total)} tok`,
    ...(input > 0 || output > 0 ? [`${formatTokens(input)} in`, `${formatTokens(output)} out`] : []),
    ...(spent > 0 ? [`${formatUsd(spent)} API`] : []),
  ].join(" · ");
  return { grid, selectedIdx };
}

/** Reads a v2 link, or null when any part of it is not one `encodeShare` writes. */
export function decodeShare(payload: string): SharedCard | null {
  if (!PAYLOAD_RE.test(payload)) return null;
  try {
    const parts = payload.split(".");
    // Links from plugin 0.1.1 end at the grid.
    if (parts.length !== 7 && parts.length !== 8) return null;
    const [head, totals, subsRaw, apisRaw, iconsRaw, dayRaw, gridRaw, themeRaw] = parts;
    const period = head.slice(3) as SharePeriod;
    if (!SHARE_PERIODS.includes(period)) return null;

    const [totalRaw, inputRaw, outputRaw, cacheRaw] = fields(totals, 4);
    const total = num(totalRaw);
    const input = num(inputRaw);
    const output = num(outputRaw);
    const cachePct = num(cacheRaw, 100);
    if (input + output > total) return null;

    const subscriptions = rows(subsRaw, TOOLS, 3, ([id, name], [tokens, plan]) => ({
      id,
      name,
      tokens: num(tokens),
      planLabel: PLANS[num(plan, PLANS.length - 1)],
    }));
    const apis = rows(apisRaw, APIS, 4, ([id, name], [tokens, paid, delta]) => ({
      id,
      name,
      tokens: num(tokens),
      paidCents: num(paid, MAX_CENTS),
      deltaCents: num(delta, MAX_CENTS),
    }));
    const fluence = apis.find((row) => row.id === "fluence");
    const external = apis.filter((row) => row !== fluence);
    if (external.some((row) => row.deltaCents > row.paidCents)) return null;
    const [subIcons, apiIcons] = fields(iconsRaw, 2).map(tools);

    const sum = (values: number[]) => values.reduce((a, b) => a + b, 0);
    const subscriptionTokens = sum(subscriptions.map((row) => row.tokens));
    const externalCents = sum(external.map((row) => row.paidCents));
    const canSaveCents = sum(external.map((row) => row.deltaCents));
    const canSavePct = externalCents > 0 ? Math.round((canSaveCents / externalCents) * 100) : 0;
    const savedUsd = (fluence?.deltaCents ?? 0) / 100;

    return {
      period,
      theme: decodeTheme(themeRaw),
      card: {
        totalTokensLabel: formatTokens(total),
        inputTokensLabel: formatTokens(input),
        outputTokensLabel: formatTokens(output),
        cachePctLabel: `${cachePct}% cached`,
        subscriptionCount: subscriptions.length,
        subscriptionIcons: subIcons,
        subscriptionTokensLabel: formatTokens(subscriptionTokens),
        subscriptionRows: subscriptions.map((row) => ({
          id: row.id,
          name: row.name,
          tokensLabel: formatTokens(row.tokens),
          planLabel: row.planLabel,
        })),
        apiSpendLabel: formatUsd(sum(apis.map((row) => row.paidCents)) / 100),
        apiIcons,
        apiTokensLabel: formatTokens(sum(apis.map((row) => row.tokens))),
        meteredApiRows: apis.map((row) => ({
          id: row.id,
          name: row.name,
          tokensLabel: formatTokens(row.tokens),
          paidLabel: row === fluence || row.paidCents > 0 ? formatUsd(row.paidCents / 100) : "–",
          deltaLabel: row.deltaCents > 0 ? `${row === fluence ? "-" : ""}${formatUsd(row.deltaCents / 100)}` : "",
          isSaved: row === fluence,
        })),
        canSaveUsd: canSaveCents / 100,
        canSaveLabel: formatUsd(canSaveCents / 100),
        canSavePctLabel: canSavePct > 0 ? `-${canSavePct}%` : "",
        savedOnFluenceLabel: savedUsd > 0 ? `-${formatUsd(savedUsd)}` : "",
        savedLabel: formatUsd(savedUsd),
      },
      activity: decodeGrid(gridRaw, dayRaw),
      external: external.map((row) => ({
        id: row.id,
        tokens: row.tokens,
        paidUsd: row.paidCents / 100,
        savedUsd: row.deltaCents / 100,
      })),
      tools: [...new Set([...subIcons, ...apiIcons])],
    };
  } catch (error) {
    if (error instanceof Malformed) return null;
    throw error;
  }
}

/** One plain line about the card, for posts and link previews. */
export function shareSummary(period: SharePeriod, card: Pick<CardPeriod, "totalTokensLabel" | "apiSpendLabel">): string {
  return `AI Spend, ${PERIOD_LABELS[period].toLowerCase()}: ${card.totalTokensLabel} tokens, ${card.apiSpendLabel} API spend`;
}

export const SHARE_TARGETS = ["x", "facebook", "threads"] as const;
export type ShareTarget = (typeof SHARE_TARGETS)[number];

/** Post windows read "+" literally in places, so a space is %20. */
const query = (params: Record<string, string>) => new URLSearchParams(params).toString().replaceAll("+", "%20");

/** The page that saves a card and goes on to a network's post window with the short link. */
export function shareHref(origin: string, payload: string, target: ShareTarget): string {
  return `${origin}/s/new?${query({ to: target, card: payload })}`;
}

/** A network's post window. */
export function postHref(target: ShareTarget, link: string, text: string): string {
  if (target === "x") return `https://x.com/intent/post?${query({ text, url: link })}`;
  if (target === "facebook") return `https://www.facebook.com/sharer/sharer.php?${query({ u: link })}`;
  return `https://www.threads.com/intent/post?${query({ text, url: link })}`;
}
