import type { On } from 'claude-code'
import type { Engine } from 'claude-code/testing'
import { expect, mock, test } from 'claude-code/testing'

import type { AiSpendSnapshot } from '../types'
import { snapshot } from './fixture'

const NOW = new Date(2026, 11, 19, 12).getTime()

const PANE = {
  plugin: 'ai-spend',
  component: 'Pane',
  requestId: 'ai-spend',
  props: { title: 'AI Spend', isFocused: true, bodyColumns: 64, placement: 'dock', scroll: { offset: 0, bodyRows: 40 }, view: {} },
} as const
const SURFACES = ['terminal', 'desktop', 'vscode', 'mobile'] as const

type World = { commands: string[]; inputs: Record<string, unknown>[]; copied: string[]; models: number; fails: number }

/** Stands for Claude Code and for the engine's process beneath the plugin. */
function world(on: On, { answer = snapshot(NOW), node = true, statusLine, theme = 'dark', stored }: {
  answer?: AiSpendSnapshot
  node?: boolean
  statusLine?: object
  theme?: string
  stored?: Record<string, object>
} = {}) {
  const seen: World = { commands: [], inputs: [], copied: [], models: 0, fails: 0 }
  const clock = mock.clock(on, { now: NOW })
  mock.store(on, stored as never)
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.surfaces', () => ({ value: ['terminal'] }))
  on('command.register', () => ({ value: { command: 'ai-spend' } }))
  on('ui.open', () => ({ value: { isPlaced: true } }))
  on('ui.copy', (_, e) => {
    seen.copied.push(e.text)
    return { value: { isCopied: true } }
  })
  on('ui.log', () => ({ value: undefined }))
  on('settings.read', () => ({ value: statusLine ? { statusLine } : {} }))
  on('config.list', () => ({
    value: [{ key: 'theme', label: 'Theme', kind: 'choice', value: theme, provider: { plugin: 'engine', tier: 'core' }, isLocked: false }],
  }) as never)
  on('model.complete', () => {
    seen.models++
    return { deny: 'no model here' }
  })
  on('process.run', () => ({ value: { exitCode: node ? 0 : 1, stdout: '', stderr: '', isStdoutTruncated: false, isStderrTruncated: false } }))
  on('process.spawn', async function* (_, e) {
    const command = e.argv[2]!
    seen.commands.push(command)
    seen.inputs.push(JSON.parse(e.input!))
    if (seen.fails) return { value: { code: seen.fails, signal: null } }
    const lines: object[] = command === 'report' ? [answer]
      : command === 'join' || command === 'resume' ? [{ url: 'https://inference.fluence.cloud/top/link/abc', opened: true }, { linked: true }]
      : command === 'leave' ? [{ left: true }]
      : [{ url: 'https://inference.fluence.cloud/s/abc', opened: true }]
    const text = lines.map(line => `${JSON.stringify(line)}\n`).join('')
    // A pipe cuts lines where it likes.
    yield { stream: 'stdout', text: text.slice(0, 10) }
    yield { stream: 'stdout', text: text.slice(10) }
    return { value: { code: 0, signal: null } }
  })
  return { seen, clock }
}

const start = { cwd: '/', surface: 'terminal', isInteractive: true } as const
const run = { command: 'ai-spend', args: '', origin: { kind: 'composer' }, presentation: { isFullscreen: true, columns: 160 } } as const

test('the pane shows the card on every surface', async ($, on) => {
  const { clock } = world(on)
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('Syncing usage…')
    await ui.unmount()
  }
  await $.session.start(start)
  await clock.settle()

  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...PANE, surface })
    for (const text of [/^4\.12B tokens$/, /4\.09B in {2}31\.0M out {2}96% cached/, /^2 subscriptions$/, /^\$314 API spend$/, /Max 20x/, /\$250 \(\$118\)/, /^Metered APIs · 220M$/, /^You’d be #12$/]) {
      expect(await ui.find({ type: 'Text', text })).toBeDefined()
    }
    expect((await ui.find({ type: surface === 'terminal' ? 'Button' : 'Link', text: /Can save/ }))?.text).toBe('Can save $148')
    await ui.press({ key: 'all' })
    expect(await ui.find({ type: 'Text', text: /^9\.99B tokens$/ })).toBeDefined()
    await ui.press({ key: '30d' })
    await ui.unmount()
  }
})

test('a square under the pointer shows its day', async ($, on) => {
  const { clock } = world(on)
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: 'Dec 19 · 120M tok', in: 'activity' })).toBeDefined()
  await ui.pointer({ type: 'move', x: 1, y: 3 })
  expect(await ui.find({ type: 'Text', text: /^day 9$/, in: 'activity' })).toBeDefined()
  await ui.pointer({ type: 'leave', x: 1, y: 3 })
  expect(await ui.find({ type: 'Text', text: 'Dec 19 · 120M tok', in: 'activity' })).toBeDefined()
  await ui.press({ key: 'today' })
  expect(await ui.find({ type: 'Text', text: /^day 362$/, in: 'activity' })).toBeDefined()
  await ui.unmount()
})

test('a session waits for the one that reads the logs', async ($, on) => {
  const { seen, clock } = world(on, { stored: { reading: { until: NOW + 5_000 } } })
  await $.session.start(start)
  await clock.settle()
  expect(seen.commands).toEqual([])
  await clock.advance(6_000)
  expect(seen.commands).toEqual(['report'])
})

test('a new session starts from the figures of the last one', async ($, on) => {
  const { seen, clock } = world(on, { stored: { 'snapshot-1': snapshot(NOW - 60_000) } })
  await $.session.start(start)
  await clock.settle()
  expect(seen.commands).toEqual([])
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^4\.12B tokens$/ })).toBeDefined()
  await ui.unmount()
})

test('nothing but the figures is asked for before a click', async ($, on) => {
  const { seen, clock } = world(on)
  await $.session.start(start)
  const answer = await $.command.run(run)
  await clock.settle()
  expect(answer).toEqual({})
  expect(seen.commands).toEqual(['report'])
  expect(seen.models).toBe(0)
})

test('Join starts joining, then reads the place', async ($, on) => {
  const { seen, clock } = world(on)
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'join' })
  await clock.settle()
  expect(seen.commands).toEqual(['report', 'join', 'report'])
  expect(seen.inputs[1]!.tokens30d).toBe(4_120_000_000)
  expect((seen.inputs[1]!.days as unknown[]).length).toBe(24)
  expect(seen.inputs[2]!.force).toBe(true)
  await ui.unmount()
})

test('Share sends the open period in the theme’s colours', async ($, on) => {
  const { seen, clock } = world(on, { theme: 'light' })
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: '7d' })
  await ui.press({ key: 'share-copy' })
  expect(seen.inputs[1]).toEqual({ card: 'l-7d', target: 'copy', open: true })
  expect(seen.copied).toEqual(['https://inference.fluence.cloud/s/abc'])
  expect((await ui.find({ key: 'share-copy' }))?.text).toBe('Copied')
  await clock.advance(1_300)
  expect((await ui.find({ key: 'share-copy' }))?.text).toBe('Copy link')
  await ui.unmount()
})

test('a joined machine shows its place', async ($, on) => {
  const { clock } = world(on, { answer: snapshot(NOW, { ranking: { state: 'joined', review: false, rank: 7, url: 'https://inference.fluence.cloud/top/me' } }) })
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'desktop' })
  expect(await ui.find({ type: 'Link', text: 'You’re #7' })).toBeDefined()
  expect(await ui.find({ key: 'join' })).toBeUndefined()
  await ui.unmount()
})

test('without Node the pane says so', async ($, on) => {
  const { seen, clock } = world(on, { node: false })
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: 'AI Spend needs Node.js 22.15+ or 23.8+' })).toBeDefined()
  expect(seen.commands).toEqual([])
  await ui.unmount()
})

const STATUS = { plugin: 'ai-spend', component: 'StatusLine', surface: 'terminal' } as const
const FIGURE = 'AI Spend today · 120M tokens · $4.20 API'

test('today’s figure is in the status line', async ($, on) => {
  const { clock } = world(on)
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...STATUS, props: { text: null, maxRows: 3, isManaged: false } as never })
  expect((await ui.find({ type: 'Text' }))?.text).toBe(FIGURE)
  await ui.unmount()
})

test('it stands aside for a status line of the person’s own', async ($, on) => {
  const { clock } = world(on, { statusLine: { type: 'command', command: 'npx --yes fluence-ai statusline' } })
  await $.session.start(start)
  await clock.settle()
  for (const text of [null, 'ϕ $1.20']) {
    const ui = await $.ui.mount({ ...STATUS, props: { text, maxRows: 3, isManaged: false } as never })
    expect(await ui.find({ type: 'Text', text: FIGURE })).toBeUndefined()
    await ui.unmount()
  }
})

test('a session without a person reads nothing', async ($, on) => {
  const { seen, clock } = world(on)
  await $.session.start({ cwd: '/', surface: null, isInteractive: false })
  await clock.settle()
  expect(seen.commands).toEqual([])
})

const statusLine = async ($: Engine) => {
  const ui = await $.ui.mount({ ...STATUS, props: { text: null, maxRows: 3, isManaged: false } as never })
  const found = await ui.find({ type: 'Text', text: /AI Spend today/ })
  await ui.unmount()
  return found?.text
}

test('a failed refresh stands above the figures it left', async ($, on) => {
  const { seen, clock } = world(on)
  await $.session.start(start)
  await clock.settle()
  await clock.advance(60_000)
  seen.fails = 1
  await $.command.run(run)
  await clock.settle()
  for (const surface of SURFACES) {
    const ui = await $.ui.mount({ ...PANE, surface })
    expect((await ui.find({ type: 'Text' }))?.text).toBe('Could not read usage')
    expect(await ui.find({ type: 'Text', text: /^4\.12B tokens$/ })).toBeDefined()
    await ui.unmount()
  }
  seen.fails = 0
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'retry' })
  expect(await ui.find({ key: 'retry' })).toBeUndefined()
  await ui.unmount()
})

test('yesterday’s figures are not today’s', async ($, on) => {
  const { seen, clock } = world(on)
  await $.session.start(start)
  await clock.settle()
  expect(await statusLine($)).toBe(FIGURE)
  seen.fails = 1
  await clock.set(new Date(2026, 11, 20, 0, 2).getTime())
  expect(await statusLine($)).toBeUndefined()
  expect(seen.commands).toEqual(['report', 'report'])
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ key: 'retry' })).toBeDefined()
  await ui.unmount()
})

test('local figures alone are asked for only while none are held for today', async ($, on) => {
  const { seen, clock } = world(on)
  await $.session.start(start)
  await clock.settle()
  await clock.advance(60_000)
  await $.command.run(run)
  await clock.settle()
  expect(seen.inputs.map(input => input.acceptMissingAccount)).toEqual([true, false])
})

test('figures without the account may be renewed by others without it', async ($, on) => {
  const { seen, clock } = world(on, { answer: snapshot(NOW, { isLocalOnly: true }) })
  await $.session.start(start)
  await clock.settle()
  await clock.advance(60_000)
  await $.command.run(run)
  await clock.settle()
  expect(seen.inputs.map(input => input.acceptMissingAccount)).toEqual([true, true])
})

test('without a connection every place says so', async ($, on) => {
  const { seen, clock } = world(on)
  await $.session.start(start)
  await clock.settle()
  await clock.advance(60_000)
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  seen.fails = 2
  await ui.press({ key: 'share-copy' })
  expect(await ui.find({ type: 'Text', text: /^No connection$/ })).toBeDefined()
  await clock.advance(4_000)
  expect(await ui.find({ type: 'Text', text: /^No connection$/ })).toBeUndefined()
  await ui.press({ key: 'join' })
  expect((await ui.find({ key: 'join' }))?.text).toBe('Try again')
  expect(await ui.find({ type: 'Text', text: /^No connection$/ })).toBeDefined()
  await ui.unmount()
  expect((await $.command.run({ ...run, args: 'leave' })).text).toBe('No connection. Try again')
  expect((await $.command.run({ ...run, args: 'join' })).text).toBe('No connection. Try again')
  await $.command.run(run)
  await clock.settle()
  const after = await $.ui.mount({ ...PANE, surface: 'terminal' })
  // Said once, above the figures.
  expect((await after.findAll({ type: 'Text', text: /^No connection$/ })).length).toBe(1)
  expect((await after.find({ key: 'join' }))?.text).toBe('Join')
  await after.unmount()
  await clock.advance(60_000)
  seen.fails = 0
  const later = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await later.press({ key: 'retry' })
  expect(await later.find({ type: 'Text', text: /^No connection$/ })).toBeUndefined()
  expect((await later.find({ key: 'join' }))?.text).toBe('Join')
  await later.unmount()
})

test('first figures without prices say why', async ($, on) => {
  const { clock } = world(on, { answer: snapshot(NOW, { isLocalOnly: true, isOffline: true, ranking: { state: 'unavailable' } }) })
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect((await ui.find({ type: 'Text' }))?.text).toBe('No connection')
  expect((await ui.findAll({ type: 'Button', text: /Try again/ })).length).toBe(1)
  await ui.unmount()
})

test('a joined person whose place cannot be read is told', async ($, on) => {
  const { seen, clock } = world(on, { answer: snapshot(NOW, { ranking: { state: 'unavailable' } }) })
  await $.session.start(start)
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /^Top 100 unavailable$/ })).toBeDefined()
  expect(await ui.find({ key: 'join' })).toBeUndefined()
  await ui.press({ key: 'retry' })
  expect(seen.inputs.at(-1)!.force).toBe(true)
  await ui.unmount()
})

test('the place is gone as soon as the person left', async ($, on) => {
  const { seen, clock } = world(on, { answer: snapshot(NOW, { ranking: { state: 'joined', review: false, rank: 7, url: null } }) })
  await $.session.start(start)
  await clock.settle()
  await $.command.run({ ...run, args: 'leave' })
  seen.fails = 2
  await clock.settle()
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  expect(await ui.find({ type: 'Text', text: /You’re #7/ })).toBeUndefined()
  await ui.unmount()
})

test('a join goes on in the next session', async ($, on) => {
  const { seen, clock } = world(on, { stored: { joining: { until: NOW + 60_000 }, 'snapshot-1': snapshot(NOW - 60_000) } })
  await $.session.start(start)
  await clock.settle()
  expect(seen.commands).toEqual(['resume', 'report'])
  expect(seen.inputs[1]!.force).toBe(true)
})

test('a join that ended, or is over, is left alone', async ($, on) => {
  const { seen, clock } = world(on, { stored: { joining: { until: NOW - 1 } } })
  await $.session.start(start)
  await clock.settle()
  expect(seen.commands).toEqual(['report'])
  const ui = await $.ui.mount({ ...PANE, surface: 'terminal' })
  await ui.press({ key: 'join' })
  await clock.settle()
  await ui.unmount()
  await $.session.start(start)
  await clock.settle()
  expect(seen.commands).toEqual(['report', 'join', 'report'])
})

test('toggles the terminal status line widget and shows ϕ before cost when connected on Fluence', async ($, on) => {
  const connected = snapshot(NOW, {
    isLocalOnly: false,
    periods: {
      ...snapshot(NOW).periods,
      today: {
        ...snapshot(NOW).periods.today,
        canSaveUsd: 0,
        canSaveLabel: '$0.00',
        canSavePctLabel: '',
        savedOnFluenceLabel: '$3.80',
        savedLabel: '$3.80',
      },
    },
  })
  const { clock } = world(on, { answer: connected })
  await $.session.start(start)
  await clock.settle()

  const line = await $.ui.mount({ ...STATUS, props: { text: null, maxRows: 3, isManaged: false } as never })
  expect((await line.find({ type: 'Text' }))?.text).toBe('ϕ $4.20 · 120M tokens today')
  await line.unmount()

  expect((await $.command.run({ ...run, args: 'statusline off' })).text).toBe('AI Spend status line hidden')
  const hidden = await $.ui.mount({ ...STATUS, props: { text: null, maxRows: 3, isManaged: false } as never })
  expect(await hidden.find({ type: 'Text' })).toBeUndefined()
  await hidden.unmount()

  expect((await $.command.run({ ...run, args: 'statusline on' })).text).toBe('AI Spend status line shown')
  const restored = await $.ui.mount({ ...STATUS, props: { text: null, maxRows: 3, isManaged: false } as never })
  expect((await restored.find({ type: 'Text' }))?.text).toBe('ϕ $4.20 · 120M tokens today')
  await restored.unmount()
})
