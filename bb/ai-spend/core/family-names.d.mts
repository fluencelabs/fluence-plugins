export const FAMILIES: Record<string, string>;
export function familyCode(family: string | null): string;
export function classifyModelFamily(modelSlug?: string | null): string;
export function computeTokenHeatLevel(totalTokens: number): 0 | 1 | 2 | 3 | 4 | 5;
