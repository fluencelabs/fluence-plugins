/** Codex's compressed logs need zstd: Node 22.15, or 23.8 and newer. These have the SQLite that Antigravity's logs need, too. */
export const NODE_NEEDED = 'Node.js 22.15+ or 23.8+'

/** Ends with 0 on a Node that reads every log; an older one would count too little. Runs inside single quotes in a shell. */
export const NODE_CHECK = 'const [a, b] = process.versions.node.split(".").map(Number); '
  + 'process.exit(a > 23 || (a === 23 && b >= 8) || (a === 22 && b >= 15) ? 0 : 1)'
