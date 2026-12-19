import type { ClientModule } from 'claude-code'

/** A day as the terminal draws it: its square's colour and its line. */
type Props = { days: { color: string; text: string }[]; selected: number }

/** Daily activity in the terminal: a square under the pointer shows its day. */
const Activity: ClientModule<Props, { over: number | null }> = ({ days, selected }, surface) => {
  const { Box, Text } = surface.elements
  // Columns are weeks of seven, the newest at the right; a narrow pane shows the last ones.
  const weeks = Math.ceil(days.length / 7)
  const shown = Math.min(weeks, Math.max(1, surface.columns || weeks))
  const first = weeks - shown
  const day = days[surface.state?.over ?? selected]

  surface.onPointer(({ type, x, y }) => {
    const over = (first + x) * 7 + (y - 1)
    const isDay = type !== 'leave' && x >= 0 && x < shown && y >= 1 && y <= 7 && over < days.length
    const next = isDay ? over : null
    if (next !== (surface.state?.over ?? null)) surface.setState({ over: next })
  })

  return (
    <Box flexDirection="column">
      <Box justifyContent="space-between" columnGap={2}>
        <Box flexShrink={0}><Text weight="bold">Daily activity</Text></Box>
        <Text dimColor wrap="truncate">{day?.text ?? ''}</Text>
      </Box>
      {[0, 1, 2, 3, 4, 5, 6].map(row => {
        const runs: { color: string; text: string }[] = []
        for (let week = first; week < weeks; week++) {
          const cell = days[week * 7 + row]
          const last = runs.at(-1)
          if (!cell) continue
          if (last?.color === cell.color) last.text += '■'
          else runs.push({ color: cell.color, text: '■' })
        }
        return (
          <Text wrap="clip">
            {runs.map(run => (
              <Text color={run.color}>{run.text}</Text>
            ))}
          </Text>
        )
      })}
    </Box>
  )
}

export default Activity
