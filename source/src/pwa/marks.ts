/**
 * Highlights on this device: a full copy of Drive's highlights.json (IndexedDB), edited locally
 * and merged back to Drive shortly after each change, or on the next refresh when offline.
 * Edits follow the extension's rules (src/shared/sync.ts editHighlights): every changed mark
 * gets a fresh `updatedAt`, every removed one a tombstone, so both sides merge cleanly.
 */
import type { HighlightsFile } from '../shared/highlightsMerge'
import type { HighlightRecord } from '../shared/sync'
import { getKv, setKv } from './cache'
import { emptyHighlights, hasToken, syncHighlights } from './google'

const KEY = 'highlights'
const DIRTY = 'mr-hl-dirty'

let file: HighlightsFile | undefined
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((l) => l())

export async function loadMarks(): Promise<HighlightsFile> {
  return file ??= (await getKv<HighlightsFile>(KEY).catch(() => undefined)) ?? emptyHighlights()
}
export const marksFor = (url: string): HighlightRecord => file?.marks[url] ?? {}
export function onMarks(l: () => void) { listeners.add(l); return () => { listeners.delete(l) } }

/** The page's URL as the extension keys its highlights (no #fragment). */
export const markUrl = (url: string) => url.split('#')[0]

export async function editMarks(url: string, change: (saved: HighlightRecord) => void) {
  const f = await loadMarks()
  const before = f.marks[url] ?? {}
  const saved: HighlightRecord = JSON.parse(JSON.stringify(before))
  change(saved)
  const body = (m: object) => { const { updatedAt: _u, ...rest } = m as { updatedAt?: number }; return JSON.stringify(rest) }
  const now = Date.now()
  for (const [id, m] of Object.entries(saved)) if (!before[id] || body(before[id]) !== body(m)) m.updatedAt = now
  const gone = Object.keys(before).filter((id) => !(id in saved))
  if (gone.length) { f.tombstones[url] ??= {}; for (const id of gone) f.tombstones[url][id] = now }
  if (Object.keys(saved).length) f.marks[url] = saved
  else delete f.marks[url]
  await setKv(KEY, f)
  localStorage.setItem(DIRTY, '1')
  notify()
  schedulePush()
}

let timer: ReturnType<typeof setTimeout> | undefined
let running: Promise<void> | undefined
function schedulePush() {
  clearTimeout(timer)
  timer = setTimeout(() => void syncMarks(), 3000)
}

/** Merge with Drive. Quietly does nothing without a sign-in or network; retried on the next refresh. */
export function syncMarks(): Promise<void> {
  running ??= (async () => {
    if (!hasToken() || !navigator.onLine) return
    const mine = await loadMarks()
    const snapshot = JSON.stringify(mine)
    const merged = await syncHighlights(JSON.parse(snapshot))
    // Edited meanwhile: keep the edits, they go up with the next push.
    if (JSON.stringify(file) !== snapshot) { schedulePush(); return }
    file = merged
    await setKv(KEY, merged)
    localStorage.removeItem(DIRTY)
    notify()
  })().catch(() => { /* stays dirty; next refresh retries */ }).finally(() => { running = undefined })
  return running
}
export const hasUnsyncedMarks = () => localStorage.getItem(DIRTY) === '1'
/** Drop in-memory marks and dirty flag when switching to a different Google account. */
export function resetMarks() {
  clearTimeout(timer)
  file = emptyHighlights()
  localStorage.removeItem(DIRTY)
  notify()
}
