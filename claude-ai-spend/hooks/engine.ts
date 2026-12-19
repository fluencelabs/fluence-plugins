import type { EngineInterface } from 'claude-code'

import { NODE_CHECK } from './node-version'

/*
  The engine runs in a process of its own, with the person's Node: a hooks module has none, and Claude Code's native
  build offers none either.
*/

/** Where Node lives when the app that started Claude Code did not read the shell's profile. */
const SEARCH = `for n in node "$HOME/.volta/bin/node" "$HOME/.local/share/mise/shims/node" "$HOME/.asdf/shims/node" \
/opt/homebrew/bin/node /usr/local/bin/node /home/linuxbrew/.linuxbrew/bin/node "$HOME"/.nvm/versions/node/*/bin/node \
"$HOME"/.local/share/fnm/node-versions/*/installation/bin/node "$HOME/Library/Application Support/fnm/node-versions"/*/installation/bin/node; do
  p=$(command -v "$n" 2>/dev/null) && "$p" -e '${NODE_CHECK}' >/dev/null 2>&1 && { printf %s "$p"; exit 0; }
done
exit 1`

export class NoNode extends Error {}
/** Fluence could not be reached. */
export class NoConnection extends Error {}

export const isOffline = (error: unknown) => error instanceof NoConnection

let found: string | undefined

async function node($: EngineInterface): Promise<string> {
  if (found) return found
  const direct = await $.process.run(['node', '-e', NODE_CHECK]).catch(() => null)
  if (direct?.exitCode === 0) return (found = 'node')
  const search = await $.process.run(['/bin/sh', '-c', SEARCH]).catch(() => null)
  if (search?.exitCode === 0 && search.stdout) return (found = search.stdout)
  throw new NoNode()
}

/** Runs one command of the engine's process and hands back each line it answers. */
export async function* engine($: EngineInterface, command: string, input: object = {}): AsyncGenerator<unknown> {
  const child = $.process.spawn({
    argv: [await node($), `${$.plugin.root}/engine/ai-spend.mjs`, command],
    input: JSON.stringify(input),
  })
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
export async function ask<T>($: EngineInterface, command: string, input: object = {}): Promise<T> {
  for await (const line of engine($, command, input)) return line as T
  throw new Error(`ai-spend ${command} answered nothing`)
}
