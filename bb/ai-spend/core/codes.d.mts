/** [id, name] of a tool or an API. */
export type CodeEntry = readonly [id: string, name: string];
export const TOOLS: Record<string, CodeEntry>;
export const APIS: Record<string, CodeEntry>;
export const PLANS: readonly string[];
export function toolCode(id: string): string;
export function apiCode(id: string): string;
export { classifyModelFamily, computeTokenHeatLevel, FAMILIES, familyCode } from "./family-names.mjs";
