import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, RenderChildren } from 'claude-code'

import type { AiSpendData, AiSpendSnapshot, AiSpendUi } from './figures'
import { card, PERIODS, plainText, type ShareTarget, type TerminalDays } from './card'
import { readsEveryLog } from './node-version'

const PANE = 'ai-spend'
const DATA: AiSpendData = { snapshot: null, problem: null }
const UI: AiSpendUi = { period: '30d', share: 'idle', join: 'idle', link: null }
const data = atom({ plugin: 'fluence-ai-spend', key: 'data' } as const, DATA, { shape: 'data-1' })
const ui = atom({ plugin: 'fluence-ai-spend', key: 'ui' } as const, UI, { shape: 'ui-1' })

/** The last figures, shared by every session and kept for the next one. */
const SNAPSHOT = 'snapshot-1'
const WIDGETS = 'widgets-1'
const LEASE = 'reading'
/** A join the person has yet to finish in the browser; its link lives this long. */
const JOINING = 'joining'
const JOIN_MS = 15 * 60_000
const LEASE_MS = 60_000
/** How old figures may be when the pane opens, and when a turn ends. */
const OPEN_MS = 45_000
const TURN_MS = 5 * 60_000

const OFFLINE = 'No connection. Try again'

/** The key the person typed into the plugin's settings, if any. */
let apiKey = ''

/*
  The engine runs in a process of its own, with the person's Node: a hooks module has none, and Claude Code's native
  build offers none either. The directory reads calls on `$` only in the file that declares the hooks, so they stay here.
*/

class NoNode extends Error {}
/** Fluence could not be reached. */
class NoConnection extends Error {}
const isOffline = (error: unknown) => error instanceof NoConnection

let found: string | undefined

async function isGoodNode($: EngineInterface, path: string): Promise<boolean> {
  const answer = await $.process.run([path, '--version']).catch(() => null)
  return answer?.exitCode === 0 && readsEveryLog(answer.stdout)
}

/** Where Node lives when the app that started Claude Code did not read the shell's profile. */
async function otherNodes($: EngineInterface): Promise<string[]> {
  const paths = ['/opt/homebrew/bin/node', '/usr/local/bin/node', '/home/linuxbrew/.linuxbrew/bin/node']
  const home = await $.env.get('HOME')
  if (!home) return paths
  paths.unshift(`${home}/.volta/bin/node`, `${home}/.local/share/mise/shims/node`, `${home}/.asdf/shims/node`)
  const managers = [
    [`${home}/.nvm/versions/node`, 'bin/node'],
    [`${home}/.local/share/fnm/node-versions`, 'installation/bin/node'],
    [`${home}/Library/Application Support/fnm/node-versions`, 'installation/bin/node'],
  ] as const
  for (const [folder, file] of managers) {
    const versions = await $.fs.list(folder).catch(() => [])
    for (const { name } of versions) if (readsEveryLog(name)) paths.push(`${folder}/${name}/${file}`)
  }
  return paths
}

async function node($: EngineInterface): Promise<string> {
  if (found) return found
  if (await isGoodNode($, 'node')) return (found = 'node')
  for (const path of await otherNodes($)) if (await isGoodNode($, path)) return (found = path)
  throw new NoNode()
}

/** Runs one command of the engine's process and hands back each line it answers. */
async function* engine($: EngineInterface, command: string, input: object = {}): AsyncGenerator<unknown> {
  const program = await node($)
  const child = $.process.spawn({ argv: [program, `${$.plugin.root}/engine/ai-spend.mjs`, command], input: JSON.stringify(input) })
  let rest = ''
  for await (const { stream, text } of child) {
    if (stream !== 'stdout') continue
    const lines = (rest + text).split('\n')
    rest = lines.pop()!
    for (const line of lines) yield JSON.parse(line)
  }
  const { code } = await child.result
  if (code === 2) throw new NoConnection(`ai-spend ${command}: no connection`)
  if (code !== 0) throw new Error(`ai-spend ${command} ended with ${code}`)
}

/** The one line a command of the engine answers. */
async function ask($: EngineInterface, command: string, input: object = {}): Promise<unknown> {
  for await (const line of engine($, command, input)) return line
  throw new Error(`ai-spend ${command} answered nothing`)
}

type Lease = { until: number }
type Widgets = { statusLine?: boolean }

async function statusLineEnabled($: EngineInterface): Promise<boolean> {
  return ((await $.store.get(WIDGETS)) as Widgets | undefined)?.statusLine !== false
}

async function setStatusLine($: EngineInterface, enabled: boolean): Promise<void> {
  await $.store.set(WIDGETS, { statusLine: enabled })
  $.ui.invalidate('ui.render')
}

const today = (now: number) => {
  const day = new Date(now)
  return [day.getFullYear(), day.getMonth() + 1, day.getDate()].map(part => String(part).padStart(2, '0')).join('-')
}

const isToday = async ($: EngineInterface, snapshot: AiSpendSnapshot) => snapshot.day === today(await $.clock.now())

async function show($: EngineInterface, snapshot: AiSpendSnapshot): Promise<void> {
  await update($, data, () => ({ snapshot, problem: null }))
  // Figures that came in show that joining can be tried afresh.
  await update($, ui, held => (held.join === 'offline' || held.join === 'failed' ? { ...held, join: 'idle' as const } : held))
}

let running: Promise<void> | null = null

/**
 * Brings the figures up to date unless they are younger than `maxAge`. One session reads the logs at a time; the others
 * take what it leaves in the store.
 */
function refresh($: EngineInterface, maxAge: number, force = false): Promise<void> {
  if (running && !force) return running
  const before = running ?? Promise.resolve()
  const next = before.then(() => load($, maxAge, force)).catch(async error => {
    await update($, data, held => ({ ...held, problem: error instanceof NoNode ? 'node' as const : isOffline(error) ? 'offline' as const : 'failed' as const }))
    $.ui.log(`refresh: ${error instanceof Error ? error.message : 'failed'}`, { to: 'debug' })
  }).finally(() => {
    if (running === next) running = null
  })
  running = next
  return next
}

async function load($: EngineInterface, maxAge: number, force: boolean): Promise<void> {
  const asked = await $.clock.now()
  for (;;) {
    const now = await $.clock.now()
    const stored = (await $.store.get(SNAPSHOT)) as AiSpendSnapshot | undefined
    const last = stored?.day === today(now) ? stored : undefined
    if (last) {
      await show($, last)
      if (force ? last.at > asked : now - last.at < maxAge) return
    }
    const lease = await $.store.get(LEASE, { isVersioned: true })
    const isFree = ((lease.value as Lease | undefined)?.until ?? 0) < now
    if (isFree && (await $.store.set(LEASE, { until: now + LEASE_MS }, { ifVersion: lease.version })).isSet) {
      const renew = $.clock.every(LEASE_MS / 3, async () => $.store.set(LEASE, { until: (await $.clock.now()) + LEASE_MS }))
      try {
        const answer = await ask($, 'report', { ...(apiKey ? { apiKey } : {}), force, acceptMissingAccount: !last || last.isLocalOnly, ranking: stored?.ranking })
        const snapshot = answer as AiSpendSnapshot
        await $.store.set(SNAPSHOT, snapshot)
        await show($, snapshot)
        return
      } finally {
        renew.cancel()
        await $.store.delete(LEASE)
      }
    }
    await $.clock.sleep(2_000)
  }
}

/** Starts joining; the person finishes in the browser, and the pane shows the place once they have. */
async function join($: EngineInterface, isLocal: boolean): Promise<string | null> {
  const { snapshot } = await read($, data)
  if (!snapshot) return null
  await update($, ui, held => ({ ...held, join: 'busy' as const, link: null }))
  const answers = engine($, 'join', { tokens30d: snapshot.tokens30d, days: snapshot.days.slice(-24), open: isLocal })
  let reason: 'offline' | 'failed' = 'failed'
  const started = await answers.next().catch(error => {
    if (isOffline(error)) reason = 'offline'
    return null
  })
  if (!started || started.done) {
    await update($, ui, held => ({ ...held, join: reason }))
    return null
  }
  const { url } = started.value as { url: string }
  await $.store.set(JOINING, { until: (await $.clock.now()) + JOIN_MS })
  await update($, ui, held => ({ ...held, join: 'idle' as const, link: { label: 'Finish joining', url } }))
  void follow($, answers, url).catch(() => {})
  return url
}

/** Waits for the person to finish in the browser, then brings the place. */
async function follow($: EngineInterface, answers: AsyncIterable<unknown>, opened?: string): Promise<void> {
  let link = opened
  for await (const answer of answers) {
    const { url, linked } = answer as { url?: string; linked?: boolean }
    if (url) {
      link = url
      await update($, ui, held => ({ ...held, link: { label: 'Finish joining', url } }))
    }
    if (linked === undefined) continue
    await $.store.delete(JOINING)
    await update($, ui, held => (link && held.link?.url === link ? { ...held, link: null } : held))
    if (linked) await refresh($, 0, true)
  }
}

/** Goes on with a join that Claude Code was closed on. */
async function resume($: EngineInterface): Promise<void> {
  const joining = (await $.store.get(JOINING)) as Lease | undefined
  if (joining && joining.until > (await $.clock.now())) await follow($, engine($, 'resume'))
}

async function leave($: EngineInterface): Promise<string> {
  const answer = await ask($, 'leave')
  const { left } = answer as { left: boolean }
  // The place goes at once, from the figures other sessions take too; the refresh brings the one these tokens would take.
  const gone = (held: AiSpendSnapshot): AiSpendSnapshot => ({ ...held, ranking: { state: 'closed' } })
  const stored = (await $.store.get(SNAPSHOT)) as AiSpendSnapshot | undefined
  if (stored) await $.store.set(SNAPSHOT, gone(stored))
  await update($, data, held => (held.snapshot ? { ...held, snapshot: gone(held.snapshot) } : held))
  void refresh($, 0, true)
  return left ? 'This machine left the ranking and its totals are deleted.' : 'This machine is not in the ranking.'
}

async function share($: EngineInterface, target: ShareTarget, from: { surface: 'terminal' | 'desktop' | 'mobile' | 'vscode' }): Promise<void> {
  const [{ snapshot }, { period }] = [await read($, data), await read($, ui)]
  if (!snapshot) return
  await update($, ui, held => ({ ...held, share: 'busy' as const, link: null }))
  const settle = async (outcome: AiSpendUi['share'], link: AiSpendUi['link'], ms: number) => {
    await update($, ui, held => ({ ...held, share: outcome, link }))
    if (outcome !== 'idle') $.clock.after(ms, () => update($, ui, held => (held.share === outcome ? { ...held, share: 'idle' as const } : held)))
  }
  try {
    const theme = (await isDark($)) ? 'dark' : 'light'
    const answer = await ask($, 'share', { card: snapshot.cards[theme][period], target, open: from.surface !== 'mobile' })
    const { url, opened } = answer as { url: string; opened: boolean }
    if (target === 'copy') {
      const { isCopied } = await $.ui.copy({ text: url, surface: from.surface })
      await settle(isCopied ? 'copied' : 'idle', isCopied ? null : { label: url, url }, 1_300)
    } else {
      await settle('idle', opened ? null : { label: 'Finish sharing', url }, 0)
    }
  } catch (error) {
    await settle(isOffline(error) ? 'offline' : 'failed', null, 4_000)
  }
}

/** Opens a page in the browser of this machine, or leaves its address in the pane. */
async function open($: EngineInterface, label: string, url: string): Promise<void> {
  const answer = await ask($, 'open', { url }).catch(() => ({ opened: false }))
  const { opened } = answer as { opened: boolean }
  await update($, ui, held => ({ ...held, link: opened ? null : { label, url } }))
}

async function isDark($: EngineInterface): Promise<boolean> {
  const theme = (await $.config.list()).find(row => row.key === 'theme')?.value
  return !String(theme ?? '').includes('light')
}

export const register: Register = (on, options) => {
  apiKey = String(options?.fluence_api_key ?? '').trim()

  on('session.start', async ($, e, next) => {
    await $.command.register({
      name: 'ai-spend',
      description: 'Tokens and dollars your coding agents used',
      argumentHint: '[all|30d|7d|today|statusline|join|leave]',
      immediate: true,
    })
    const started = await next(e)
    if (e.isInteractive) {
      void refresh($, TURN_MS)
      void resume($).catch(() => {})
      let day = today(await $.clock.now())
      // At midnight the figures become yesterday's: drop them from the status line and read again.
      $.clock.every(60_000, async () => {
        const now = today(await $.clock.now())
        if (now === day) return
        day = now
        $.ui.invalidate('ui.render')
        await refresh($, TURN_MS)
      })
    }
    return started
  })

  on('turn.complete', async ($, e, next) => {
    const done = await next(e)
    if ((await $.session.surfaces()).length > 0) void refresh($, TURN_MS)
    return done
  })

  on('command.run', { command: 'ai-spend' }, async ($, e) => {
    const trimmed = e.args.trim().toLowerCase()
    const [word = '', arg = ''] = trimmed.split(/\s+/)
    if (word === 'statusline') {
      if (arg && arg !== 'on' && arg !== 'off') return { text: '/ai-spend statusline [on|off]', isTextDisplayOnly: true }
      const next = arg === 'on' ? true : arg === 'off' ? false : !(await statusLineEnabled($))
      await setStatusLine($, next)
      return { text: next ? 'AI Spend status line shown' : 'AI Spend status line hidden', isTextDisplayOnly: true }
    }
    if (word === 'leave') return { text: await leave($).catch(error => isOffline(error) ? OFFLINE : 'Could not leave the ranking'), isTextDisplayOnly: true }

    const period = PERIODS.find(([key]) => key === word)?.[0]
    if (word && !period && word !== 'join') return { text: '/ai-spend [all|30d|7d|today|statusline|join|leave]', isTextDisplayOnly: true }
    if (period) await update($, ui, held => ({ ...held, period }))

    const { isPlaced } = await $.ui.open({ id: PANE, title: 'AI Spend', focus: true, closeOnEscape: true, rows: 34, columns: 72 })
    const fresh = refresh($, OPEN_MS)
    if (word === 'join' || !isPlaced) await fresh
    if (word === 'join') {
      const url = await join($, isPlaced)
      return { text: url ? `Finish joining: ${url}` : (await read($, ui)).join === 'offline' ? OFFLINE : 'Could not start joining', isTextDisplayOnly: true }
    }
    const key = (await read($, ui)).period
    return isPlaced ? {} : { text: plainText(await read($, data), key), isTextDisplayOnly: true }
  })

  on('ui.render', { component: 'Pane', requestId: PANE }, async ($, e) => {
    const held = await read($, data)
    const showLine = await statusLineEnabled($)
    let activity: ((props: TerminalDays) => RenderChildren) | undefined
    // The directory reads the module's path only from this form.
    if (e.surface === 'terminal') activity = props => h('Client', { key: 'activity', module: './activity.tsx', width: '100%', height: 8, props })
    return card(
      {
        surface: e.surface,
        table: $.ui.resolve(e),
        columns: e.props.bodyColumns,
        isDark: await isDark($),
        isWidget: e.props.placement === 'widget',
        isToday: held.snapshot !== null && await isToday($, held.snapshot),
        statusLine: showLine,
        activity,
      },
      held,
      await read($, ui),
      {
        pick: period => update($, ui, held => ({ ...held, period })),
        share: (target, from) => share($, target, from),
        join: from => join($, from.surface !== 'mobile'),
        retry: async () => {
          await update($, data, held => ({ ...held, problem: null }))
          await refresh($, 0, true)
        },
        open: (label, url) => open($, label, url),
        toggleStatusLine: () => setStatusLine($, !showLine),
      },
    )
  })

  // Today's figure takes the status line only where nothing else does: a line of the person's own, such as the one
  // Fluence's launchers install, has that figure already.
  on('ui.render', { component: 'StatusLine' }, async ($, e, next) => {
    if (e.surface !== 'terminal' || e.props.text !== null || !(await statusLineEnabled($)) || (await $.settings.read({ key: 'statusLine' })) !== undefined) return next(e)
    const { snapshot } = await read($, data)
    if (!snapshot || !(await isToday($, snapshot))) return next(e)
    const { Box, Text } = $.ui.resolve(e)
    const todayPeriod = snapshot.periods.today
    const { totalTokensLabel, apiSpendLabel } = todayPeriod
    const isFluence = !snapshot.isLocalOnly && Boolean(todayPeriod.savedOnFluenceLabel) && !(todayPeriod.canSaveUsd > 0)
    const lineText = isFluence
      ? `ϕ ${apiSpendLabel} · ${totalTokensLabel} tokens today`
      : `AI Spend today · ${totalTokensLabel} tokens · ${apiSpendLabel} API`
    return (
      <Box flexDirection="column">
        {await next(e)}
        <Text dimColor>{lineText}</Text>
      </Box>
    )
  })
}

