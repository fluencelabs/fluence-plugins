import type { AiSpendPeriod, AiSpendSnapshot } from '../types'

const period: AiSpendPeriod = {
  totalTokensLabel: '4.12B', inputTokensLabel: '4.09B', outputTokensLabel: '31.0M', cachePctLabel: '96% cached',
  subscriptionCount: 2, subscriptionTokensLabel: '3.90B',
  subscriptions: [
    { id: 'claude-code', name: 'Claude Code', tokensLabel: '2.80B', value: 'Max 20x' },
    { id: 'codex', name: 'Codex', tokensLabel: '1.10B', value: 'Pro' },
  ],
  apiSpendLabel: '$314', apiTokensLabel: '220M',
  apis: [
    { id: 'openrouter', name: 'OpenRouter', tokensLabel: '180M', value: '$250', delta: '$118', isSaved: false },
    { id: 'anthropic', name: 'Anthropic', tokensLabel: '40.0M', value: '$64', delta: '$30', isSaved: false },
  ],
  canSaveUsd: 148, canSaveLabel: '$148', canSavePctLabel: '-47%', savedOnFluenceLabel: '', savedLabel: '$0', defaultDayIdx: 363,
}

const card = { all: 'l-all', '30d': 'l-30d', '7d': 'l-7d', today: 'l-today' }

export const snapshot = (at: number, over: Partial<AiSpendSnapshot> = {}): AiSpendSnapshot => {
  const day = new Date(at)
  return {
    day: [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(part => String(part).padStart(2, '0')).join('-'),
    at,
    signupUrl: 'https://inference.fluence.cloud/r/x',
    periods: {
      all: { ...period, totalTokensLabel: '9.99B' },
      '30d': period,
      '7d': period,
      today: { ...period, totalTokensLabel: '120M', apiSpendLabel: '$4.20', defaultDayIdx: 362 },
    },
    days: Array.from({ length: 364 }, (_, at) => ({
      text: at === 363 ? 'Dec 19 · 120M tok' : `day ${at}`,
      family: at % 3 ? 'Anthropic' : 'GPT',
      level: at % 6,
    })),
    tokens30d: 4_120_000_000,
    isLocalOnly: false,
    ranking: { state: 'offer', rank: 12, people: 80 },
    cards: { light: card, dark: { all: 'd-all', '30d': 'd-30d', '7d': 'd-7d', today: 'd-today' } },
    ...over,
  }
}
