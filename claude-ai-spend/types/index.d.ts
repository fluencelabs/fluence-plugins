export type AiSpendPeriodKey = 'all' | '30d' | '7d' | 'today'

export type AiSpendRow = {
  id: string
  name: string
  tokensLabel: string
  /** A plan name, or the money paid. */
  value: string
  delta?: string
  isSaved?: boolean
}

export type AiSpendPeriod = {
  totalTokensLabel: string
  inputTokensLabel: string
  outputTokensLabel: string
  cachePctLabel: string
  subscriptionCount: number
  subscriptionTokensLabel: string
  subscriptions: AiSpendRow[]
  apiSpendLabel: string
  apiTokensLabel: string
  apis: AiSpendRow[]
  canSaveUsd: number
  canSaveLabel: string
  canSavePctLabel: string
  savedOnFluenceLabel: string
  savedLabel: string
  defaultDayIdx: number
}

export type AiSpendDay = { text: string; family: string | null; level: number }

export type AiSpendRanking =
  | { state: 'joined'; review: boolean; rank: number | null; url: string | null }
  | { state: 'offer'; rank: number; people: number }
  | { state: 'closed' }
  /** This machine joined, and its place cannot be read now. */
  | { state: 'unavailable' }

/** What the engine's process answers, and what one session leaves for the next. */
export type AiSpendSnapshot = {
  /** Local calendar day of the figures. */
  day: string
  at: number
  signupUrl: string
  periods: Record<AiSpendPeriodKey, AiSpendPeriod>
  days: AiSpendDay[]
  tokens30d: number
  /** The figures lack the Fluence account, so others that lack it may replace them. */
  isLocalOnly: boolean
  /** Read without a connection, so without prices. */
  isOffline?: boolean
  ranking: AiSpendRanking
  cards: { light: Record<AiSpendPeriodKey, string>; dark: Record<AiSpendPeriodKey, string> }
}

export type AiSpendData = {
  snapshot: AiSpendSnapshot | null
  problem: 'node' | 'offline' | 'failed' | null
}

export type AiSpendUi = {
  period: AiSpendPeriodKey
  share: 'idle' | 'busy' | 'copied' | 'offline' | 'failed'
  join: 'idle' | 'busy' | 'offline' | 'failed'
  /** An address the browser did not open by itself. */
  link: { label: string; url: string } | null
}

declare module 'claude-code' {
  interface PluginState {
    'fluence-ai-spend': { data: Shaped<AiSpendData>; ui: Shaped<AiSpendUi> }
  }
}
