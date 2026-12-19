/** The colours of model families, [light, dark], as the AI Spend card has them. */
const FAMILIES: Record<string, readonly [string, string]> = {
  Anthropic: ['#d25831', '#ff9369'],
  GPT: ['#181818', '#dedede'],
  Gemini: ['#007ced', '#56b9ff'],
  DeepSeek: ['#6541d0', '#a28aff'],
  GLM: ['#ba388a', '#fa80ce'],
  Kimi: ['#0086a4', '#42d4ec'],
  Qwen: ['#a638ca', '#db86ff'],
  Grok: ['#00875a', '#44d9a0'],
  MiniMax: ['#d53057', '#ff7698'],
  Mistral: ['#ca8100', '#ffc750'],
  Llama: ['#2b84cc', '#5cbffc'],
  Gemma: ['#678712', '#bbda62'],
  MiMo: ['#b85a12', '#ffae5d'],
  Other: ['#63748a', '#a0afc4'],
}

const SURFACE = ['#ffffff', '#1f1e1d'] as const
const EMPTY = ['#e4e2dc', '#3a3936'] as const
const LEVELS = [0, 0.22, 0.4, 0.6, 0.8, 1]

export const familyColor = (family: string, isDark: boolean): string =>
  (FAMILIES[family] ?? FAMILIES.Other!)[isDark ? 1 : 0]

/** A day's square: its family's colour, the stronger the busier the day. */
export function dayColor(family: string | null, level: number, isDark: boolean): string {
  const side = isDark ? 1 : 0
  if (level <= 0) return EMPTY[side]
  const share = LEVELS[Math.min(5, level)]!
  const channels = (hex: string) => [1, 3, 5].map(at => parseInt(hex.slice(at, at + 2), 16))
  const under = channels(SURFACE[side])
  return `#${channels(familyColor(family ?? 'Other', isDark))
    .map((value, at) => Math.round(value * share + under[at]! * (1 - share)).toString(16).padStart(2, '0'))
    .join('')}`
}
