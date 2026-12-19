import type { SpendReport, Usage } from "./spend-engine.mjs";

export const RANKING_URL: string;

export interface RankingRow {
  day: string;
  tool: string;
  via: string;
  model: string;
  input: number;
  output: number;
  cached: number;
  /** Millionths of a dollar. */
  paid: number;
  save: number;
}
/** A member's place over 30 days. */
export interface Place {
  listed: boolean;
  /** Waiting for an administrator's look. */
  review: boolean;
  rank: number | null;
  rank_7: number | null;
  rank_30: number | null;
  people: number;
  tokens: number;
  url: string | null;
}
export interface Source {
  machine: string;
  token: string | null;
  through: string | null;
  /** When the last answer came, in milliseconds. */
  at: number;
  place: Place | null;
}
/** A join to finish in the browser. */
export interface PendingJoin {
  url: string;
  code: string;
  secret: string;
  /** When its link is over, in milliseconds. */
  until: number;
}
export type RankingState =
  | ({ state: "joined" } & Place)
  | { state: "offer"; rank: number; people: number }
  | { state: "closed" };
interface Transport {
  homeDir?: string;
  origin?: string;
  fetchImpl?: typeof fetch;
}

export function rankingRows(usage: Usage, since?: string): { from: string; to: string; rows: RankingRow[]; plans: Record<string, string> };
export function readSource(homeDir?: string): Source;
export function writeSource(source: Source, homeDir?: string): void;
export function pendingJoin(homeDir?: string): PendingJoin | null;
export function machineLabel(client: string, platform?: string): string;
export type Host = "bb" | "cli" | "vscode" | "orca" | "claude" | "pi" | "cmux" | "opencode";
export function startJoin(options: Transport & { client: Host; report: SpendReport }): Promise<{ url: string; code: string; secret: string }>;
export function claimJoin(options: Transport & { code: string; secret: string }): Promise<boolean>;
export function syncRanking(options: Transport & { usage: Usage }): Promise<Place | null>;
export function rankingState(options: Transport & { usage: Usage; report: SpendReport; force?: boolean }): Promise<RankingState>;
export function leaveRanking(options?: Transport): Promise<boolean>;
export function wouldBe(tokens: number, options?: Omit<Transport, "homeDir">): Promise<{ rank: number; people: number } | null>;
