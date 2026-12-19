export declare const SHARE_PERIODS: readonly ["all", "30d", "7d", "today"];
export type SharePeriod = (typeof SHARE_PERIODS)[number];
export declare const GRID_CELLS: number;
export declare const LEVELS: number;
export declare const DAY_MS: number;
export declare const MAX_TOKENS: number;
export declare const MAX_CENTS: number;
export declare const THEME_COLORS: readonly ["surface", "text", "muted", "subtle", "border", "recessed", "positive", "warning"];

/** The colours the card has where its owner shares it. */
export type CardTheme = { dark: boolean } & Record<(typeof THEME_COLORS)[number], string>;
export declare const DEFAULT_THEME: CardTheme;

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

export declare function encodeShare(report: ShareReport, key: SharePeriod, theme?: CardTheme, dayIdx?: number): string;
