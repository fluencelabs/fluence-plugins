import type { Elements, RenderChildren, RenderElement, RenderSurface, UiPressArgument } from 'claude-code'

import type { AiSpendData, AiSpendDay, AiSpendPeriod, AiSpendPeriodKey, AiSpendRow, AiSpendSnapshot, AiSpendUi } from '../types/index'
import { dayColor, familyColor } from './palette'
import { NODE_NEEDED } from './node-version'
import { activitySvg } from './picture'

export const PERIODS: readonly (readonly [AiSpendPeriodKey, string])[] = [
  ['all', 'All time'],
  ['30d', '30d'],
  ['7d', '7d'],
  ['today', 'Today'],
]

const TARGETS = [['x', 'X'], ['facebook', 'Facebook'], ['threads', 'Threads'], ['copy', 'Copy link']] as const
export type ShareTarget = (typeof TARGETS)[number][0]

export const PROBLEMS = {
  node: `AI Spend needs ${NODE_NEEDED}`,
  offline: 'No connection',
  failed: 'Could not read usage',
} as const

export type Acts = {
  pick: (period: AiSpendPeriodKey) => Promise<unknown>
  share: (target: ShareTarget, from: UiPressArgument) => Promise<unknown>
  join: (from: UiPressArgument) => Promise<unknown>
  retry: () => Promise<unknown>
  open: (label: string, url: string) => Promise<unknown>
  toggleStatusLine?: () => Promise<unknown>
}

type Site = {
  surface: RenderSurface
  table: Elements[RenderSurface]
  columns: number
  isDark: boolean
  isWidget: boolean
  isToday: boolean
  statusLine?: boolean
}

type Drawn = Site & { hasNotice: boolean }

const count = (value: number) => value.toLocaleString('en-US')

function fluenceFigure(period: AiSpendPeriod): { label: string; amount: string; under: string; isSaved: boolean } | null {
  if (period.canSaveUsd > 0) {
    const share = period.canSavePctLabel ? ` (${period.canSavePctLabel})` : ''
    return { label: 'Can save', amount: period.canSaveLabel, under: `via Fluence${share}`, isSaved: false }
  }
  return period.savedOnFluenceLabel ? { label: 'Saved', amount: period.savedLabel, under: 'on Fluence', isSaved: true } : null
}

/** A link; in the terminal a button, since many terminals draw a link as its whole address. */
function visit({ surface, table }: Site, label: string, url: string, acts: Acts): RenderElement {
  const { Button, Link, Text } = table
  if (surface !== 'terminal') return <Link href={url} label={label} />
  return <Button key={`open-${url}`} plain label={label} onPress={() => acts.open(label, url)}><Text underline>{label}</Text></Button>
}

/** The place, linked to the person's page; before joining, the place these tokens would take and the way to it. */
function rankLine(site: Drawn, { ranking }: AiSpendSnapshot, ui: AiSpendUi, acts: Acts): RenderElement | null {
  const isOffline = ui.join === 'offline' && !site.hasNotice
  const { Box, Button, Text } = site.table
  if (ranking.state === 'joined') {
    if (ranking.review) return <Text dimColor>Rank in review</Text>
    if (ranking.rank === null) return null
    const place = `You’re #${count(ranking.rank)}`
    return ranking.url ? visit(site, place, ranking.url, acts) : <Text>{place}</Text>
  }
  if (ranking.state === 'closed') return null
  if (ranking.state === 'unavailable') {
    return (
      <Box columnGap={1}>
        <Text>Top 100 unavailable</Text>
        {site.hasNotice ? null : <Button key="retry" label="Try again" onPress={acts.retry} />}
      </Box>
    )
  }
  return (
    <Box columnGap={1}>
      {isOffline ? <Text>{PROBLEMS.offline}</Text> : <Text>You’d be <Text weight="bold">#{count(ranking.rank)}</Text></Text>}
      {ui.join === 'busy' ? <Text dimColor>Joining…</Text> : (
        <Button key="join" label={isOffline || ui.join === 'failed' ? 'Try again' : 'Join'} onPress={acts.join} />
      )}
    </Box>
  )
}

function overview(site: Drawn, snapshot: AiSpendSnapshot, period: AiSpendPeriod, ui: AiSpendUi, acts: Acts): RenderElement {
  const { Box, Text } = site.table
  const fluence = fluenceFigure(period)
  const rank = rankLine(site, snapshot, ui, acts)
  const stat = (figure: RenderChildren, under: RenderChildren) => (
    <Box flexDirection="column" width={site.columns >= 48 ? '50%' : '100%'} paddingRight={1}>
      {figure}
      {under}
    </Box>
  )
  const names = (rows: readonly AiSpendRow[]) => (
    <Text dimColor wrap="truncate">{rows.filter(row => row.tokensLabel !== '–').map(row => row.name).join(', ')}</Text>
  )
  return (
    <Box flexWrap="wrap" rowGap={1}>
      {stat(
        <Text wrap="truncate"><Text weight="bold">{period.totalTokensLabel}</Text> tokens</Text>,
        <Text dimColor wrap="truncate">
          {[`${period.inputTokensLabel} in`, `${period.outputTokensLabel} out`, period.cachePctLabel].join('  ')}
        </Text>,
      )}
      {stat(
        <Text wrap="truncate">
          <Text weight="bold">{period.subscriptionCount}</Text> {period.subscriptionCount === 1 ? 'subscription' : 'subscriptions'}
        </Text>,
        names(period.subscriptions),
      )}
      {stat(
        <Text wrap="truncate"><Text weight="bold">{period.apiSpendLabel}</Text> API spend</Text>,
        names(period.apis),
      )}
      {fluence || rank ? stat(
        <Box>
          <Text color={fluence && !fluence.isSaved ? 'warning' : 'success'}>ϕ </Text>
          {visit(site, fluence ? `${fluence.label} ${fluence.amount}` : 'Fluence', snapshot.signupUrl, acts)}
        </Box>,
        rank ?? <Text dimColor wrap="truncate">{fluence!.under}</Text>,
      ) : null}
    </Box>
  )
}

function activity(site: Site, days: readonly AiSpendDay[], selected: number): RenderElement {
  const { Box, Text } = site.table
  const families = [...new Set(days.flatMap(day => (day.family && day.level > 0 ? [day.family] : [])))].sort()
  return (
    <Box flexDirection="column">
      {site.surface === 'terminal' ? terminalDays(site.table as Elements['terminal'], site.isDark, days, selected) : (
        <Box flexDirection="column" gap="xs">
          <Box justifyContent="space-between" columnGap={2}>
            <Text weight="semibold">Daily activity</Text>
            <Text dimColor tabular wrap="truncate">{days[selected]?.text ?? ''}</Text>
          </Box>
          {picture(site, days)}
        </Box>
      )}
      <Box flexWrap="wrap" columnGap={2}>
        {families.map(family => (
          <Text><Text color={familyColor(family, site.isDark)}>■</Text> <Text dimColor>{family}</Text></Text>
        ))}
      </Box>
    </Box>
  )
}

function terminalDays(table: Elements['terminal'], isDark: boolean, days: readonly AiSpendDay[], selected: number): RenderElement {
  const { Client } = table
  return (
    <Client
      key="activity"
      module="./activity.tsx"
      width="100%"
      height={8}
      props={{ selected, days: days.map(day => ({ text: day.text, color: dayColor(day.family, day.level, isDark) })) }}
    />
  )
}

function picture(site: Site, days: readonly AiSpendDay[]): RenderElement {
  const { Svg } = site.table as Elements['desktop']
  return <Svg source={activitySvg(days)} alt="Daily activity" isInteractive />
}

function table(site: Site, name: string, total: string, label: string, rows: readonly AiSpendRow[], empty: string): RenderElement {
  const { Box, Text } = site.table
  // Figures line up in columns as wide as their longest.
  const tokens = Math.max(6, ...rows.map(row => row.tokensLabel.length))
  const values = Math.max(label.length, ...rows.map(row => row.value.length + (row.delta ? row.delta.length + 3 : 0)))
  const line = (first: RenderChildren, second: RenderChildren, third: RenderChildren) => (
    <Box columnGap={2}>
      <Box flexGrow={1} flexShrink={1} minWidth={0}>{first}</Box>
      <Box width={tokens} flexShrink={0} justifyContent="flex-end">{second}</Box>
      <Box width={values} flexShrink={0} justifyContent="flex-end">{third}</Box>
    </Box>
  )
  return (
    <Box flexDirection="column" flexGrow={1} width={site.columns >= 96 ? '48%' : '100%'}>
      {line(
        <Text wrap="truncate"><Text weight="bold">{name}</Text> <Text dimColor>· {total}</Text></Text>,
        <Text dimColor>{rows.some(row => row.tokensLabel) ? 'Tokens' : ''}</Text>,
        <Text dimColor>{rows.length > 0 ? label : ''}</Text>,
      )}
      {rows.length === 0 ? <Text dimColor>{empty}</Text> : rows.map(row => line(
        <Text wrap="truncate">{row.name}</Text>,
        <Text tabular>{row.tokensLabel}</Text>,
        <Text tabular>{row.value}{row.delta ? <Text color={row.isSaved ? 'success' : 'warning'}> ({row.delta})</Text> : null}</Text>,
      ))}
    </Box>
  )
}

function head(site: Site, ui: AiSpendUi, acts: Acts): RenderElement {
  const { Box, Button, Text } = site.table
  return (
    <Box justifyContent="space-between" flexWrap="wrap" columnGap={3}>
      <Box columnGap={2}>
        {PERIODS.map(([key, label]) => (
          <Button key={key} plain onPress={() => acts.pick(key)}>
            {key === ui.period ? <Text weight="bold" underline>{label}</Text> : <Text dimColor>{label}</Text>}
          </Button>
        ))}
      </Box>
      <Box columnGap={2}>
        {site.surface === 'terminal' && acts.toggleStatusLine ? (
          <Button
            key="toggle-statusline"
            plain
            label={site.statusLine !== false ? 'Status line: on' : 'Status line: off'}
            onPress={() => acts.toggleStatusLine!()}
          />
        ) : null}
        <Text dimColor>Share</Text>
        {ui.share === 'busy' ? <Text dimColor>…</Text> : TARGETS.map(([target, label]) => (
          <Button key={`share-${target}`} plain label={target === 'copy' && ui.share === 'copied' ? 'Copied' : label} onPress={from => acts.share(target, from)} />
        ))}
      </Box>
    </Box>
  )
}

/** What stands above figures that could not be refreshed, or that are not from today. */
function notice({ table, isToday }: Site, { snapshot, problem: failure }: AiSpendData, acts: Acts): RenderElement | null {
  const { Box, Button, Text } = table
  const problem = failure ?? (snapshot?.isOffline ? 'offline' : null)
  if (problem) {
    return (
      <Box columnGap={2}>
        <Text>{PROBLEMS[problem]}</Text>
        <Button key="retry" label="Try again" onPress={acts.retry} />
      </Box>
    )
  }
  return snapshot && !isToday ? <Text dimColor>Syncing usage…</Text> : null
}

export function card(site: Site, data: AiSpendData, ui: AiSpendUi, acts: Acts): RenderElement {
  const { Box, Link, Text } = site.table
  const { snapshot } = data
  const state = notice(site, data, acts)
  if (!snapshot) return state ?? <Text dimColor>Syncing usage…</Text>
  const period = snapshot.periods[ui.period]
  if (site.isWidget) {
    const isFluence = !snapshot.isLocalOnly && Boolean(period.savedOnFluenceLabel) && !(period.canSaveUsd > 0)
    return (
      <Box flexDirection="column">
        {state}
        {isFluence ? (
          <Text><Text color="success">ϕ </Text><Text weight="bold">{period.apiSpendLabel}</Text> · {period.totalTokensLabel} tokens</Text>
        ) : (
          <>
            <Text><Text weight="bold">{period.totalTokensLabel}</Text> tokens</Text>
            <Text><Text weight="bold">{period.apiSpendLabel}</Text> API spend</Text>
          </>
        )}
      </Box>
    )
  }
  return (
    <Box flexDirection="column" rowGap={1}>
      {state}
      {head(site, ui, acts)}
      {ui.link ? <Link href={ui.link.url} label={ui.link.label} /> : null}
      {ui.share === 'failed' ? <Text color="error">Could not create the link</Text> : null}
      {ui.share === 'offline' ? <Text color="error">{PROBLEMS.offline}</Text> : null}
      {overview({ ...site, hasNotice: state !== null }, snapshot, period, ui, acts)}
      {activity(site, snapshot.days, period.defaultDayIdx)}
      <Box flexWrap="wrap" justifyContent="space-between" rowGap={1}>
        {table(site, 'Subscriptions', period.subscriptionTokensLabel, 'Plan', period.subscriptions, 'No subscription usage')}
        {table(site, 'Metered APIs', period.apiTokensLabel, 'Paid', period.apis, 'No metered API usage')}
      </Box>
    </Box>
  )
}

/** The same figures as plain lines, where no pane can be drawn. */
export function plainText({ snapshot, problem: failure }: AiSpendData, key: AiSpendPeriodKey): string {
  const problem = failure ?? (snapshot?.isOffline ? 'offline' : null)
  if (!snapshot) return problem ? PROBLEMS[problem] : 'Syncing usage…'
  const period = snapshot.periods[key]
  const fluence = fluenceFigure(period)
  const { ranking } = snapshot
  const rows = (list: readonly AiSpendRow[]) => list.map(row => `  ${row.name}  ${row.tokensLabel}  ${row.value}${row.delta ? ` (${row.delta})` : ''}`)
  return [
    ...(problem ? [PROBLEMS[problem]] : []),
    `AI Spend (${PERIODS.find(([id]) => id === key)![1]})`,
    `${period.totalTokensLabel} tokens (${period.inputTokensLabel} in, ${period.outputTokensLabel} out, ${period.cachePctLabel})`,
    `${period.apiSpendLabel} API spend`,
    ...(fluence ? [`${fluence.label} ${fluence.amount} ${fluence.under}: ${snapshot.signupUrl}`] : []),
    ...(ranking.state === 'unavailable' ? ['Top 100 unavailable'] : []),
    ...(ranking.state === 'offer' ? [`You’d be #${count(ranking.rank)}`] : []),
    ...(ranking.state === 'joined' && ranking.review ? ['Rank in review'] : []),
    ...(ranking.state === 'joined' && !ranking.review && ranking.rank !== null ? [`You’re #${count(ranking.rank)}${ranking.url ? `: ${ranking.url}` : ''}`] : []),
    `Subscriptions · ${period.subscriptionTokensLabel}`,
    ...rows(period.subscriptions),
    `Metered APIs · ${period.apiTokensLabel}`,
    ...rows(period.apis),
  ].join('\n')
}
