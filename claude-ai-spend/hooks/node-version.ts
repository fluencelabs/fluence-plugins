export const NODE_NEEDED = 'Node.js 22.15+ or 23.8+'

/** Codex's compressed logs need zstd: Node 22.15, or 23.8 and newer. These have the SQLite that Antigravity's logs need, too. */
export function readsEveryLog(version: string): boolean {
  const [major = 0, minor = 0] = version.trim().replace(/^v/, '').split('.').map(Number)
  return major > 23 || (major === 23 && minor >= 8) || (major === 22 && minor >= 15)
}
