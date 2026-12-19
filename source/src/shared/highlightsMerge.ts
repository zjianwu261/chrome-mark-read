/** Merging two copies of the highlights file (Drive sync). Pure: used by the extension and the phone web app. */
import type { HighlightMark, HighlightRecord, Tombstones } from './sync'

export const stable = (v: unknown): string => JSON.stringify(v, (_k, x) =>
  x && typeof x === 'object' && !Array.isArray(x) ? Object.fromEntries(Object.entries(x).sort(([a], [b]) => a.localeCompare(b))) : x)

/** Newest edit wins; if the winner only has a shortened (`trunc`) explanation, take the full one from the other side. */
export function mergeMark(a: HighlightMark, b: HighlightMark): HighlightMark {
  const ta = a.updatedAt ?? 0
  const tb = b.updatedAt ?? 0
  let win = ta > tb ? a : tb > ta ? b : (a.trunc && !b.trunc ? b : a)
  const lose = win === a ? b : a
  if (win.trunc && !lose.trunc && lose.explain) {
    const { trunc: _t, ...rest } = win
    win = { ...rest, explain: lose.explain }
  }
  return win
}

export interface HighlightsFile { version: 1; marks: Record<string, HighlightRecord>; tombstones: Tombstones }

export function mergeHighlights(local: HighlightsFile, remote: HighlightsFile): HighlightsFile {
  const marks: Record<string, HighlightRecord> = {}
  const tombstones: Tombstones = {}
  const urls = new Set([...Object.keys(local.marks), ...Object.keys(remote.marks), ...Object.keys(local.tombstones), ...Object.keys(remote.tombstones)])
  for (const url of urls) {
    const ids = new Set([...Object.keys(local.marks[url] ?? {}), ...Object.keys(remote.marks[url] ?? {})])
    const tomb: Record<string, number> = {}
    for (const id of new Set([...Object.keys(local.tombstones[url] ?? {}), ...Object.keys(remote.tombstones[url] ?? {})])) {
      tomb[id] = Math.max(local.tombstones[url]?.[id] ?? 0, remote.tombstones[url]?.[id] ?? 0)
    }
    const out: HighlightRecord = {}
    for (const id of ids) {
      const l = local.marks[url]?.[id]
      const r = remote.marks[url]?.[id]
      const m = l && r ? mergeMark(l, r) : (l ?? r)!
      if ((tomb[id] ?? 0) > (m.updatedAt ?? 0)) continue // deleted after its last edit
      out[id] = m
    }
    if (Object.keys(out).length) marks[url] = out
    if (Object.keys(tomb).length) tombstones[url] = tomb
  }
  return { version: 1, marks, tombstones }
}
