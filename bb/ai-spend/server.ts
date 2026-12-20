import {
  cliCommand,
  defineCli,
  PluginCliError,
  type BbPluginApi,
} from "@get-bb/plugin-sdk";
import { z } from "zod";
import { isCurrentCalendar } from "./calendar.js";
import {
  DEFAULT_WIDGET_PLACEMENTS,
  rankingSchema,
  rpcContract,
  spendReportSchema,
  widgetPlacementsSchema,
  type PeriodKeyDto,
  type RankingDto,
  type SpendReportDto,
  type ThreadReceiptDto,
  type WidgetPlacementsDto,
} from "./contract.js";
import { claimJoin, leaveRanking, pendingJoin, rankingState, RANKING_URL, readSource, startJoin } from "./core/ranking.mjs";
import {
  buildThreadReceipt,
  clearCatalogCache,
  clearFileScanCache,
  collectUsage,
  DEFAULT_BASE_URL,
  spendReport,
  type Usage,
} from "./core/spend-engine.mjs";

export { rpcContract };

const REPORT_CACHE_TTL_MS = 45_000;
const RECEIPT_CACHE_TTL_MS = 10_000;
const KV_REPORT_KEY = "last-spend-report:v7";
const KV_WIDGET_PLACEMENTS_KEY = "widget-placements:v1";
const SPEND_UPDATED_CHANNEL = "spend-updated";
const THREAD_SPEND_UPDATED_CHANNEL = "thread-spend-updated";
const RANKING_UPDATED_CHANNEL = "ranking-updated";
const WIDGETS_UPDATED_CHANNEL = "widgets-updated";
/** A linked machine sends its totals at least this often, even with no thread running. */
const RANKING_EVERY_MS = 60 * 60_000;
const JOIN_POLL_MS = 3_000;
const JOIN_EXPIRES_MS = 15 * 60_000;

function formatSummaryText(report: SpendReportDto, periodKey: PeriodKeyDto): string {
  const period = report.periods[periodKey];
  const lines: string[] = [];
  const labelMap: Record<PeriodKeyDto, string> = {
    all: "All time",
    "30d": "30d",
    "7d": "7d",
    today: "Today",
  };
  lines.push(`AI Spend (${labelMap[periodKey]})`);
  lines.push(
    `Total: ${period.totalTokensLabel} tok (${period.inputTokensLabel} in · ${period.outputTokensLabel} out · ${period.cachePctLabel})`,
  );

  const apiLineSuffix =
    period.canSaveUsd > 0
      ? ` · Can save ${period.canSaveLabel} via Fluence (${period.canSavePctLabel})`
      : period.savedOnFluenceLabel
        ? ` (${period.savedOnFluenceLabel} saved on Fluence)`
        : "";
  lines.push(`API spend: ${period.apiSpendLabel}${apiLineSuffix}`);

  lines.push(`Subscriptions · ${period.subscriptionTokensLabel}`);
  if (period.subscriptionRows.length === 0) {
    lines.push("  None detected");
  } else {
    for (const row of period.subscriptionRows) {
      lines.push(`  ${row.name}  ${row.tokensLabel}  ${row.planLabel}`);
    }
  }

  lines.push(`Metered APIs · ${period.apiTokensLabel}`);
  if (period.meteredApiRows.length === 0) {
    lines.push("  No metered API usage");
  } else {
    for (const row of period.meteredApiRows) {
      const delta = row.deltaLabel ? ` (${row.deltaLabel})` : "";
      lines.push(`  ${row.name}  ${row.tokensLabel}  ${row.paidLabel}${delta}`);
    }
  }

  if (period.canSaveUsd > 0 && report.mode === "zero-key") {
    lines.push(`Save with Fluence: ${report.signupUrl} (${report.initCommand})`);
  }

  return lines.join("\n");
}

function rankingText(ranking: RankingDto): string {
  if (ranking.state === "closed") return "The ranking is not open yet.";
  if (ranking.state === "offer") return `You'd be #${ranking.rank} of ${ranking.people + 1}. Join with: bb ai-spend ranking --join`;
  if (ranking.review) return "Your totals are in review.";
  return ranking.rank === null ? "No usage in 30 days yet." : `#${ranking.rank} of ${ranking.people}${ranking.url ? `: ${ranking.url}` : ""}`;
}

function formatThreadReceiptText(receipt: ThreadReceiptDto): string {
  if (!receipt.hasData) {
    return `No paid API spend recorded for thread ${receipt.threadId}.`;
  }
  const providerName = receipt.providerLabel || (receipt.isFluence ? "Fluence" : "External API");
  const rates = receipt.rates;
  const lines = [
    `Thread usage (${receipt.threadId}): ${receipt.paidLabel} · ${receipt.tokensLabel} tok`,
    `Provider: ${providerName}`,
    `Model:    ${receipt.model}`,
    `Input:    ${receipt.uncachedInputTokensLabel}${rates ? ` (${rates.inputLabel}/1M)` : ""}`,
    `Output:   ${receipt.outputTokensLabel}${rates ? ` (${rates.outputLabel}/1M)` : ""}`,
    `Cached:   ${receipt.cachedTokensLabel} · ${receipt.cachedLabel}${rates ? ` (${rates.cacheReadLabel}/1M)` : ""}`,
  ];
  if (!receipt.isFluence && receipt.canSaveUsd > 0) {
    lines.push(`Can save: ${receipt.canSaveLabel}${receipt.canSavePctLabel ? ` (${receipt.canSavePctLabel})` : ""} via Fluence`);
  }
  return lines.join("\n");
}

export default async function plugin(bb: BbPluginApi) {
  const settings = bb.settings.define({
    apiKey: {
      type: "string",
      label: "Fluence API key",
      secret: true,
    },
    baseUrl: {
      type: "string",
      label: "Fluence API base URL",
      default: DEFAULT_BASE_URL,
      experimental_schema: z
        .string()
        .trim()
        .url("Base URL must be a valid http(s) URL")
        .refine(
          (value) => value.startsWith("https://") || value.startsWith("http://"),
          "Base URL must start with https:// or http://",
        ),
    },
  });

  let cachedReport: { at: number; report: SpendReportDto } | null = null;
  let widgetPlacements: WidgetPlacementsDto = { ...DEFAULT_WIDGET_PLACEMENTS };
  let reportDirty = false;
  let refreshInFlight: Promise<SpendReportDto> | null = null;
  const receiptCache = new Map<string, { at: number; receipt: ThreadReceiptDto }>();
  let disposed = false;

  async function persistReportSnapshot(report: SpendReportDto): Promise<void> {
    if (disposed || !bb.storage?.kv) return;
    try {
      await bb.storage.kv.set(KV_REPORT_KEY, report);
    } catch {
      // Non-fatal: in-memory cache still serves immediate reads.
    }
  }

  async function persistWidgetPlacements(next: WidgetPlacementsDto): Promise<void> {
    if (disposed || !bb.storage?.kv) return;
    try {
      await bb.storage.kv.set(KV_WIDGET_PLACEMENTS_KEY, next);
    } catch {
      // Non-fatal: in-memory placement state remains active.
    }
  }

  async function hydrateFromKv(): Promise<void> {
    if (disposed || !bb.storage?.kv) return;
    try {
      const [stored, storedWidgets] = await Promise.all([
        bb.storage.kv.get<unknown>(KV_REPORT_KEY).catch(() => null),
        bb.storage.kv.get<unknown>(KV_WIDGET_PLACEMENTS_KEY).catch(() => null),
      ]);
      if (storedWidgets) {
        const parsedWidgets = widgetPlacementsSchema.safeParse(storedWidgets);
        if (parsedWidgets.success && !disposed) {
          widgetPlacements = parsedWidgets.data;
        }
      }
      if (!stored) return;
      const parsed = spendReportSchema.safeParse(stored);
      if (parsed.success && !disposed && !cachedReport) {
        // Hydrate as immediately servable but stale so background refresh runs cleanly.
        cachedReport = { at: 0, report: parsed.data };
      }
    } catch {
      // Ignore corrupt or missing KV entry.
    }
  }

  function refreshSpendReportInBackground(reason: string): Promise<SpendReportDto> {
    if (refreshInFlight) return refreshInFlight;
    const promise = (async () => {
      const nowMs = Date.now();
      const { apiKey, baseUrl } = await settings.get();
      const usage = await collectUsage({
        settingApiKey: apiKey ?? null,
        baseUrl: baseUrl || DEFAULT_BASE_URL,
        now: new Date(nowMs),
        // Today's complete figures beat fresh ones without the account; figures that lack it anyway may be renewed.
        acceptMissingAccount: !(cachedReport && isCurrentCalendar(cachedReport.report) && !cachedReport.report.accountUnavailable),
      });
      const report = spendReport(usage) as SpendReportDto;
      if (!disposed) {
        cachedReport = { at: nowMs, report };
        reportDirty = false;
        void persistReportSnapshot(report);
        bb.rpc.experimental_invalidate(["spend-report"]);
        bb.realtime.publish(SPEND_UPDATED_CHANNEL, { reason });
        // One at a time: totals sent later must not be replaced by a slower request with earlier ones.
        rankingUpdate = rankingUpdate.then(() => updateRanking(usage, report, reason === "joined"));
      }
      return report;
    })();
    refreshInFlight = promise;
    const clearRefresh = () => {
      if (refreshInFlight === promise) refreshInFlight = null;
    };
    void promise.then(clearRefresh, clearRefresh);
    return promise;
  }

  // The ranking of AI builders. Nothing about this machine leaves it before its owner joins: until then the widget reads
  // public numbers only.
  let ranking: RankingDto = { state: "closed" };
  /** Whether Fluence answered the latest refresh's question about the ranking. */
  let rankingUpdate: Promise<boolean> = Promise.resolve(true);
  let joinTimer: ReturnType<typeof setTimeout> | null = null;

  async function updateRanking(usage: Usage, report: SpendReportDto, force: boolean): Promise<boolean> {
    try {
      const next = rankingSchema.parse(await rankingState({ usage, report, force }));
      if (disposed) return true;
      const changed = JSON.stringify(next) !== JSON.stringify(ranking);
      ranking = next;
      if (!changed) return true;
      bb.rpc.experimental_invalidate(["ranking"]);
      bb.realtime.publish(RANKING_UPDATED_CHANNEL, {});
      return true;
    } catch {
      // Fluence is unreachable: the last place stays and the next refresh asks again.
      return false;
    }
  }

  /** Waits for the browser to finish joining, then sends this machine's totals at once. */
  function awaitJoin(link: { code: string; secret: string }, until: number): void {
    if (joinTimer) clearTimeout(joinTimer);
    joinTimer = setTimeout(async () => {
      if (disposed || Date.now() > until) return;
      const linked = await claimJoin(link).catch((error: { status?: number }) => {
        // The link is over, or was replaced by a newer one.
        if (error.status === 410) until = 0;
        return false;
      });
      if (linked) void (refreshInFlight ?? Promise.resolve()).then(() => refreshSpendReportInBackground("joined")).catch(() => {});
      else awaitJoin(link, until);
    }, JOIN_POLL_MS);
  }

  async function joinRanking(): Promise<{ url: string }> {
    const { url, code, secret } = await startJoin({ client: "bb", report: await loadSpendReport() });
    awaitJoin({ code, secret }, Date.now() + JOIN_EXPIRES_MS);
    return { url };
  }

  // BB may have been closed while the person was in the browser.
  const pending = pendingJoin();
  if (pending) awaitJoin(pending, pending.until);

  const rankingTimer = setInterval(() => {
    void refreshSpendReportInBackground("hourly").catch(() => {
      // Retry at the next hour or thread.
    });
  }, RANKING_EVERY_MS);
  rankingTimer.unref?.();

  async function loadSpendReport(force = false): Promise<SpendReportDto> {
    if (force) {
      return refreshSpendReportInBackground("force");
    }
    const nowMs = Date.now();
    if (cachedReport && isCurrentCalendar(cachedReport.report)) {
      const isStale = reportDirty || nowMs - cachedReport.at >= REPORT_CACHE_TTL_MS;
      if (isStale && !refreshInFlight) {
        void refreshSpendReportInBackground("stale-revalidate").catch(() => {
          // Keep serving last cached snapshot on transient refresh failure.
        });
      }
      return cachedReport.report;
    }
    return refreshSpendReportInBackground("cold-load");
  }

  async function loadThreadReceipt(threadId: string, force = false): Promise<ThreadReceiptDto> {
    const nowMs = Date.now();
    const cached = receiptCache.get(threadId);
    if (!force && cached && nowMs - cached.at < RECEIPT_CACHE_TTL_MS) {
      return cached.receipt;
    }

    const { baseUrl } = await settings.get();
    let providerId: string | null = null;
    let model: string | null = null;
    let threadEvents: Array<Record<string, unknown>> = [];

    try {
      const [thread, execOptions, events] = await Promise.all([
        bb.sdk.threads.get({ threadId }).catch(() => null),
        bb.sdk.threads.defaultExecutionOptions({ threadId }).catch(() => null),
        bb.sdk.threads.events
          .list({
            threadId,
            order: "desc",
            limit: "50",
            types: [
              "thread/identity",
              "thread/tokenUsage/updated",
              "thread/contextWindowUsage/updated",
            ],
          })
          .catch(() => []),
      ]);
      if (thread && typeof thread.providerId === "string") {
        providerId = thread.providerId;
      }
      if (execOptions && typeof execOptions.model === "string") {
        model = execOptions.model;
      }
      if (Array.isArray(events)) {
        threadEvents = events as unknown as Array<Record<string, unknown>>;
      }
    } catch {
      // SDK unavailable or thread inaccessible; fall through to local OpenCode lookup if any.
    }

    const receipt = await buildThreadReceipt({
      threadId,
      threadInfo: { providerId, model },
      threadEvents,
      baseUrl: baseUrl || DEFAULT_BASE_URL,
    });

    if (!disposed) {
      if (receiptCache.size > 128) receiptCache.clear();
      receiptCache.set(threadId, { at: nowMs, receipt });
    }
    return receipt;
  }

  settings.onChange(() => {
    reportDirty = true;
    receiptCache.clear();
    clearCatalogCache();
    void refreshSpendReportInBackground("settings").catch(() => {
      // Retry on next RPC call.
    });
  });

  bb.events.on("thread.idle", ({ thread }) => {
    // Keep cachedReport intact for instant stale-while-revalidate reads; mark dirty and refresh lazily.
    reportDirty = true;
    receiptCache.delete(thread.id);
    bb.rpc.experimental_invalidate([`thread-receipt:${thread.id}`]);
    bb.realtime.publish(THREAD_SPEND_UPDATED_CHANNEL, { threadId: thread.id });
    void refreshSpendReportInBackground("thread.idle").catch(() => {
      // Retry lazily on next demand.
    });
  });

  bb.rpc.register(rpcContract, {
    getSpendReport: async () => loadSpendReport(false),
    getThreadReceipt: async ({ threadId }) => loadThreadReceipt(threadId, false),
    getWidgetPlacements: async () => widgetPlacements,
    setWidgetPlacements: async (patch) => {
      const next: WidgetPlacementsDto = {
        threadHeader: patch.threadHeader ?? widgetPlacements.threadHeader,
        threadInfo: patch.threadInfo ?? widgetPlacements.threadInfo,
        homepage: patch.homepage ?? widgetPlacements.homepage,
      };
      widgetPlacements = next;
      await persistWidgetPlacements(next);
      bb.rpc.experimental_invalidate(["widget-placements"]);
      bb.realtime.publish(WIDGETS_UPDATED_CHANNEL, next);
      return next;
    },
    getRanking: async () => ranking,
    joinRanking,
    createShareLink: async ({ payload }) => {
      const { token } = readSource();
      const response = await fetch(new URL("/s/new", RANKING_URL), {
        method: "POST",
        // From a linked machine the card shows its owner's name and place.
        headers: { "content-type": "application/json", ...(token ? { authorization: `Bearer ${token}` } : {}) },
        body: JSON.stringify({ card: payload }),
        signal: AbortSignal.timeout(15_000),
      });
      if (!response.ok) throw new Error(`Fluence could not save the card (HTTP ${response.status})`);
      return rpcContract.createShareLink.output.parse(await response.json());
    },
  });

  bb.cli.register(
    defineCli({
      name: "ai-spend",
      summary: "Inspect coding-agent usage, metered API spend, Fluence savings, and per-thread receipts",
      commands: {
        summary: cliCommand({
          summary: "Show AI Spend summary for a period",
          options: {
            period: {
              type: "enum",
              values: ["all", "30d", "7d", "today"],
              default: "30d",
              description: "Time window: all, 30d, 7d, or today (default: 30d)",
            },
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run(input) {
            const report = await loadSpendReport(true);
            const periodKey = input.options.period as PeriodKeyDto;
            if (input.options.json) {
              return {
                exitCode: 0,
                stdout: JSON.stringify(
                  {
                    mode: report.mode,
                    timeZone: report.timeZone,
                    period: report.periods[periodKey],
                    plan: report.plan,
                    balanceUsd: report.balanceUsd,
                    balanceLabel: report.balanceLabel,
                  },
                  null,
                  2,
                ),
              };
            }
            return {
              exitCode: 0,
              stdout: formatSummaryText(report, periodKey),
            };
          },
        }),
        ranking: cliCommand({
          summary: "Show your place among the AI builders, join, or take this machine out",
          options: {
            join: { type: "boolean", description: "Join from this machine; prints the page to finish on" },
            leave: { type: "boolean", description: "Remove this machine and everything it sent" },
          },
          async run(input) {
            if (input.options.leave) {
              const left = await leaveRanking();
              // Gone at once, whether or not the next answer about the ranking arrives.
              if (left) {
                ranking = { state: "closed" };
                bb.rpc.experimental_invalidate(["ranking"]);
                bb.realtime.publish(RANKING_UPDATED_CHANNEL, {});
              }
              await loadSpendReport(true);
              return { exitCode: 0, stdout: left ? "This machine left the ranking and its totals are deleted." : "This machine is not in the ranking." };
            }
            if (input.options.join) return { exitCode: 0, stdout: `Finish joining: ${(await joinRanking()).url}` };
            await loadSpendReport(true);
            if (!(await rankingUpdate) && ranking.state === "closed") {
              throw new PluginCliError("Fluence did not answer.", { code: "ranking_unavailable", hint: "Run the command again in a minute." });
            }
            return { exitCode: 0, stdout: rankingText(ranking) };
          },
        }),
        thread: cliCommand({
          summary: "Show thread-only API spend and prompt-cache receipt",
          positionals: [
            {
              name: "threadId",
              description: "BB thread ID",
              required: false,
            },
          ],
          options: {
            json: {
              type: "boolean",
              description: "Emit machine-readable JSON",
            },
          },
          async run(input, ctx) {
            const threadId = input.positionals.threadId ?? ctx.threadId ?? "";
            if (!threadId) {
              throw new PluginCliError("Missing threadId.", {
                code: "missing_thread_id",
                hint: "Run `bb ai-spend thread <threadId>`.",
              });
            }
            const receipt = await loadThreadReceipt(threadId, true);
            if (input.options.json) {
              return {
                exitCode: 0,
                stdout: JSON.stringify(receipt, null, 2),
              };
            }
            return {
              exitCode: 0,
              stdout: formatThreadReceiptText(receipt),
            };
          },
        }),
      },
    }),
  );

  // Hydrate persisted snapshot immediately so the very first UI mount renders with 0ms delay.
  await hydrateFromKv();
  if (!disposed) {
    void refreshSpendReportInBackground("startup").catch(() => {
      // Non-fatal: will refresh on next RPC call.
    });
  }

  bb.onDispose(() => {
    disposed = true;
    clearInterval(rankingTimer);
    if (joinTimer) clearTimeout(joinTimer);
    cachedReport = null;
    refreshInFlight = null;
    receiptCache.clear();
    clearCatalogCache();
    clearFileScanCache();
  });

  bb.log.info("AI Spend plugin loaded");
}
