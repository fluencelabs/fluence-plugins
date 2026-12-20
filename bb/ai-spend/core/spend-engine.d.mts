export const DEFAULT_BASE_URL: string;
export const FLUENCE_SIGNUP_URL: string;
export const FLUENCE_INIT_CMD: string;
export const PERIOD_KEYS: readonly ["all", "30d", "7d", "today"];
export type PeriodKey = (typeof PERIOD_KEYS)[number];

export const EXCLUDED_EXTERNAL_PROVIDERS: Set<string>;
export const OAUTH_THREAD_PROVIDERS: Set<string>;
export const KNOWN_METERED_PROVIDERS: Set<string>;

export type FetchLikeResponse = {
  ok: boolean;
  status?: number;
  json: () => Promise<unknown>;
  text?: () => Promise<string>;
};

export type FetchLike = (
  input: string | URL | Request,
  init?: RequestInit,
) => Promise<FetchLikeResponse>;

export type ExecFileLike = (
  file: string,
  args: string[],
  opts?: Record<string, unknown>,
) => Promise<{ stdout: string; stderr: string }>;

export interface FluenceModelRow {
  id: string;
  name: string;
  paidUsd: number;
  paidLabel: string;
  savedUsd: number;
  savedLabel: string;
}

export interface ExternalUsageRow {
  id: string;
  name: string;
  via: string;
  paidUsd: number;
  paidLabel: string;
  wouldSaveUsd: number;
  wouldSaveLabel: string;
}

export interface MeteredApiRow {
  id: string;
  name: string;
  tokens: number;
  tokensLabel: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  inOutLabel: string;
  paidUsd: number;
  paidLabel: string;
  deltaUsd: number;
  deltaLabel: string;
  isSaved: boolean;
}

export interface SubscriptionRow {
  id: string;
  name: string;
  tokens: number;
  tokensLabel: string;
  inputTokens: number;
  outputTokens: number;
  cachedTokens: number;
  inOutLabel: string;
  planLabel: string;
}

export interface PeriodReport {
  key: PeriodKey;
  totalTokens: number;
  totalTokensLabel: string;
  inputTokens: number;
  inputTokensLabel: string;
  outputTokens: number;
  outputTokensLabel: string;
  cachePct: number;
  cachePctLabel: string;
  apiSpendUsd: number;
  apiSpendLabel: string;
  apiTokens: number;
  apiTokensLabel: string;
  apiIcons: string[];
  subscriptionTokens: number;
  subscriptionTokensLabel: string;
  subscriptionCount: number;
  subscriptionCountLabel: string;
  subscriptionIcons: string[];
  canSaveUsd: number;
  canSaveLabel: string;
  canSavePctLabel: string;
  savedOnFluenceUsd: number;
  savedOnFluenceLabel: string;
  meteredApiRows: MeteredApiRow[];
  subscriptionRows: SubscriptionRow[];
  paidUsd: number;
  paidLabel: string;
  retailUsd: number;
  retailLabel: string;
  savedUsd: number;
  savedLabel: string;
  discountPct: number;
  pctLabel: string;
  fluenceTokens: number;
  fluenceTokensLabel: string;
  cachedTokens: number;
  fluenceModels: FluenceModelRow[];
  hasExternalAnyPeriod: boolean;
  externalSectionTitle: string;
  externalEmptyMessage: string;
  externalTokens: number;
  externalTokensLabel: string;
  externalPaidUsd: number;
  externalPaidLabel: string;
  projectedFluenceUsd: number;
  projectedFluenceLabel: string;
  wouldSaveUsd: number;
  wouldSaveLabel: string;
  projectedDiscountPct: number;
  projectedPctLabel: string;
  externalRows: ExternalUsageRow[];
  defaultDayIdx: number;
}

export interface ActivityGridDay {
  index: number;
  date: string;
  label: string;
  fluenceUsd: number;
  externalUsd: number;
  totalUsd: number;
  totalTokens: number;
  inputTokens: number;
  outputTokens: number;
  activeTools: string[];
  dominantFamily: string | null;
  level: 0 | 1 | 2 | 3 | 4 | 5;
  hoverText: string;
}

export interface PlanSummary {
  id: string;
  name: string;
  statusLabel: string;
  tone: "warn" | "ok" | "muted";
  usedPercent: number | null;
  resetsLabel: string | null;
}

export interface SpendReport {
  mode: "connected" | "zero-key";
  generatedAt: string;
  timeZone: string;
  signupUrl: string;
  initCommand: string;
  periods: Record<PeriodKey, PeriodReport>;
  activityGrid: ActivityGridDay[];
  plan: PlanSummary | null;
  balanceUsd: number | null;
  balanceLabel: string | null;
  /** The figures lack the Fluence account: a host may renew them with others that lack it too. */
  accountUnavailable?: boolean;
  /** Fluence does not accept the key: mistyped, deleted or expired. Fluence's row says so. */
  keyRefused?: boolean;
  /** Compressed Codex logs this Node cannot read; absent when there are none. */
  unreadLogs?: number;
}

export interface ThreadReceiptRates {
  inputUsdPerM: number;
  outputUsdPerM: number;
  cacheReadUsdPerM: number;
  inputLabel: string;
  outputLabel: string;
  cacheReadLabel: string;
}

export interface ThreadReceipt {
  hasData: boolean;
  threadId: string;
  isFluence: boolean;
  providerId: string;
  providerLabel: string;
  paidUsd: number;
  retailUsd: number;
  savedUsd: number;
  canSaveUsd: number;
  discountPct: number;
  canSavePct: number;
  paidLabel: string;
  retailLabel: string;
  savedLabel: string;
  savedDeltaLabel: string;
  canSaveLabel: string;
  pctLabel: string;
  canSavePctLabel: string;
  model: string;
  modelVendor: string;
  tokens: number;
  tokensLabel: string;
  inputTokens: number;
  inputTokensLabel: string;
  uncachedInputTokens: number;
  uncachedInputTokensLabel: string;
  outputTokens: number;
  outputTokensLabel: string;
  cachedTokens: number;
  cachedTokensLabel: string;
  cachedPct: number;
  cachedLabel: string;
  rates: ThreadReceiptRates | null;
}

export interface PeriodBound {
  from: string;
  to: string;
  fromMs: number;
  toMs: number;
}

export function classifyModelFamily(modelSlug?: string | null): string;
export function clearCatalogCache(): void;
export function clearFileScanCache(): void;
export function formatUsd(value: number): string;
export function formatBalanceUsd(value: number): string;
export function formatRatePerM(value: number): string;
export function formatReceiptUsd(value: number): string;
export function resolveModelVendor(
  modelSlug?: string | null,
  catalogModel?: Record<string, unknown> | null,
): string;
export function formatTokens(count: number): string;
export function formatTokensLabel(count: number): string;
export function localDayString(input: Date | number | string): string;
export function shiftUtcDay(dayStr: string, deltaDays: number): string;
export function formatShortDateUtc(input: Date | number | string): string;
export function computePeriodBounds(nowInput?: Date | number): Record<PeriodKey, PeriodBound>;
export function displayProviderName(providerId: string): string;
export function hoverProviderName(providerId: string): string;
export function formatDailyHover(day: {
  label: string;
  fluenceUsd?: number;
  externalByProvider?: Record<string, number>;
  inputTokens?: number;
  outputTokens?: number;
  totalTokens?: number;
  apiSpendUsd?: number;
}): string;
export function stripModelReasoningSuffix(raw: string): string;
export function matchCatalogModel<T extends Record<string, unknown> = Record<string, unknown>>(
  modelSlug: string,
  catalog: T[],
): T | null;
export function priceTokensAgainstCatalog(
  tokens: {
    uncachedInput?: number;
    cacheRead?: number;
    cacheWrite?: number;
    output?: number;
    reasoning?: number;
  },
  catalogModel: Record<string, unknown> | null,
): {
  externalCost: number;
  fluenceCost: number;
  wouldSave: number;
  matched: boolean;
};
export function isFreeModel(providerId: string, modelId: string): boolean;
export function resolveFluenceApiKey(options?: {
  settingApiKey?: string | null;
  baseUrl?: string;
  env?: Record<string, string | undefined>;
  platform?: string;
  homeDir?: string;
  opencodeConfigPath?: string;
  execFileImpl?: ExecFileLike;
}): Promise<{
  apiKey: string | null;
  source: "setting" | "env" | "keychain" | "opencode" | "pi" | null;
}>;
export function isMeteredExternalProvider(
  providerId: string,
  modelId: string,
  configMeta?: {
    meteredProviders?: Set<string>;
    fluenceProviders?: Set<string>;
    anthropicHasApiKey?: boolean;
  },
): boolean;
export function fetchModelCatalog(options?: {
  baseUrl?: string;
  fetchImpl?: FetchLike;
  nowMs?: number;
  bypassCache?: boolean;
}): Promise<Array<Record<string, unknown>>>;
export function scanOpenCodeExternalUsage(options?: {
  dbPath?: string;
  opencodeConfigPath?: string;
  opencodeConfig?: Record<string, unknown> | null;
  homeDir?: string;
  catalog?: Array<Record<string, unknown>>;
  sinceMs?: number;
  execFileImpl?: ExecFileLike;
}): Promise<Array<Record<string, unknown>>>;
export function scanClineRooUsage(options?: {
  homeDir?: string;
  platform?: string;
  env?: Record<string, string | undefined>;
  clineStorageDirs?: Array<string | { dir: string; tool?: string }>;
  editorStorageDirs?: string[];
  catalog?: Array<Record<string, unknown>>;
  sinceMs?: number;
}): Array<Record<string, unknown>>;
export interface UsageOptions {
  /** The key to use, or null for none. Left out, the engine looks for one itself. */
  apiKey?: string | null;
  settingApiKey?: string | null;
  baseUrl?: string;
  now?: Date | number;
  env?: Record<string, string | undefined>;
  platform?: string;
  homeDir?: string;
  opencodeDbPath?: string;
  opencodeConfigPath?: string;
  opencodeConfig?: Record<string, unknown> | null;
  clineStorageDirs?: Array<string | { dir: string; tool?: string }>;
  editorStorageDirs?: string[];
  claudeProjectsDir?: string;
  claudeCredentialsPath?: string;
  codexSessionsDir?: string;
  codexAuthPath?: string;
  fetchImpl?: FetchLike;
  execFileImpl?: ExecFileLike;
  bypassCatalogCache?: boolean;
  /** Take the local figures alone when the account cannot be read, instead of failing. For a host that holds no figures for today. */
  acceptMissingAccount?: boolean;
}
export interface Usage {
  now: Date;
  timeZone: string;
  bounds: Record<PeriodKey, PeriodBound>;
  baseUrl: string;
  apiKey: string | null;
  catalog: Array<Record<string, unknown>>;
  fluenceData: {
    summaries: Record<PeriodKey, Record<string, unknown> | null>;
    keyRefused: boolean;
    keyReport: Record<string, unknown> | null;
    balanceUsd: number | null;
  } | null;
  planByTool: Record<string, string>;
  externalEntries: Array<Record<string, unknown>>;
  subscriptionEntries: Array<Record<string, unknown>>;
  /** Every answer served through a gateway, before the account's own share is taken out. */
  gatewayEntries: Array<Record<string, unknown>>;
  fluenceActivity: Array<Record<string, unknown>>;
  /** A key is set and the account could not be read: the report says so in Fluence's row. */
  accountUnavailable?: boolean;
  /** Fluence does not accept the key. */
  keyRefused?: boolean;
  /** Compressed Codex logs this Node cannot read; absent when there are none. */
  unreadLogs?: number;
}
export const FLUENCE_UNAVAILABLE: "fluence_unavailable";
export function collectUsage(options?: UsageOptions): Promise<Usage>;
export function spendReport(usage: Usage): SpendReport;
export function buildSpendReport(options?: UsageOptions): Promise<SpendReport>;
export function buildThreadReceipt(options: {
  threadId: string;
  threadInfo?: {
    providerId?: string | null;
    model?: string | null;
    providerThreadId?: string | null;
  } | null;
  threadEvents?: Array<Record<string, unknown>>;
  opencodeDbPath?: string;
  opencodeConfigPath?: string;
  homeDir?: string;
  baseUrl?: string;
  catalog?: Array<Record<string, unknown>>;
  fetchImpl?: FetchLike;
  execFileImpl?: ExecFileLike;
}): Promise<ThreadReceipt>;
export function fetchTwice(fetchImpl: typeof fetch, url: string | URL, init: RequestInit): Promise<Response>;
