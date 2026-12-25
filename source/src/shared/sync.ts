/**
 * Mirrors highlights and saved-page links into chrome.storage.sync, which Chrome
 * syncs through the signed-in Google account. Local storage stays the source the
 * page reads; sync holds one compact item per URL (8 KB per item, ~100 KB total).
 */

export const LOCAL_HL_PREFIX = 'web-highlights:'
export const SYNC_HL_PREFIX = 'hl:'
export const SYNC_LINK_PREFIX = 'sv:'

export interface HighlightMark {
  start: { path: number[]; offset: number }
  end: { path: number[]; offset: number }
  text: string
  /** Text-anchored marks (path [-1]): text just before the passage, to pick the right occurrence. */
  prefix?: string
  /** E-book marks (key book:<page id>): EPUB CFI of the passage, also the mark's id. */
  cfi?: string
  /** The reader's own note on this passage (UI caps it at NOTE_MAX chars). */
  note?: string
  /** Saved explanations; the synced copy may have them shortened (see `trunc`). */
  explain?: ExplainEntry[]
  /** Only in the synced copy: explanations were shortened/dropped to fit the sync quota. */
  trunc?: boolean
  /** ms; stamped on every local edit so Drive sync can tell which side is newer. */
  updatedAt?: number
}
/** A saved AI / dictionary answer attached to a highlight (kept apart from the user's own note). */
export interface ExplainEntry { action: string; text: string; at: string }
/** Append a saved explanation unless the same answer for the same button is already there (double-clicks, re-saves). */
export function pushExplain(list: ExplainEntry[] | undefined, entry: ExplainEntry): ExplainEntry[] {
  const out = list ?? []
  if (!out.some((e) => e.action === entry.action && e.text.trim() === entry.text.trim())) out.push(entry)
  return out
}
/** Which saved explanation to drop: its index, or the entry itself (matched by button + text). */
export type ExplainMatch = number | { action: string; text: string }
/** Removes one saved explanation in place; returns the list, or undefined when it ends up empty. */
export function dropExplain(list: ExplainEntry[] | undefined, match: ExplainMatch): ExplainEntry[] | undefined {
  if (!list) return undefined
  const i = typeof match === 'number' ? match
    : list.findIndex((e) => e.action === match.action && e.text.trim() === match.text.trim())
  if (i >= 0) list.splice(i, 1)
  return list.length ? list : undefined
}
export const NOTE_MAX = 1000
/** Stay under chrome.storage.sync's 8 KB per-item limit. */
const SYNC_ITEM_BUDGET = 7500
export type HighlightRecord = Record<string, HighlightMark>

/** Deleted marks: url -> markId -> deletedAt (ms). Lets a deletion survive Drive merges. */
export const TOMBSTONES_KEY = 'hl-tombstones'
export type Tombstones = Record<string, Record<string, number>>

/**
 * The one way to change a page's highlights: stamps `updatedAt` on added/changed marks and
 * records tombstones for removed ones (both needed for Drive sync). Safe to call from any context.
 */
export function editHighlights(url: string, change: (saved: HighlightRecord) => void): Promise<void> {
  const key = LOCAL_HL_PREFIX + url
  const body = (m: HighlightMark) => { const { updatedAt: _u, ...rest } = m; return JSON.stringify(rest) }
  const run = async () => {
    const before: HighlightRecord = (await chrome.storage.local.get(key))[key] ?? {}
    const saved: HighlightRecord = JSON.parse(JSON.stringify(before))
    change(saved)
    const now = Date.now()
    for (const [id, m] of Object.entries(saved)) {
      if (!before[id] || body(before[id]) !== body(m)) m.updatedAt = now
    }
    const gone = Object.keys(before).filter((id) => !(id in saved))
    if (gone.length) {
      const tomb: Tombstones = (await chrome.storage.local.get(TOMBSTONES_KEY))[TOMBSTONES_KEY] ?? {}
      tomb[url] ??= {}
      for (const id of gone) tomb[url][id] = now
      await chrome.storage.local.set({ [TOMBSTONES_KEY]: tomb })
    }
    if (Object.keys(saved).length) await chrome.storage.local.set({ [key]: saved })
    else await chrome.storage.local.remove(key)
  }
  return navigator.locks ? navigator.locks.request(key, run) : run()
}

/** Synced highlight item: the id of each mark is derived from its anchors. */
interface SyncedHighlights {
  u: string
  m: HighlightMark[]
}

/** Synced saved-page link. */
export interface SyncedLink {
  u: string
  t: string
  at: string
}

export async function urlKey(url: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(url))
  return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join('')
}

/**
 * Same string the page / reader use as the mark id. chrome.storage.sync hands objects back
 * with keys sorted, so rebuild {path, offset} in the original order instead of trusting it.
 */
const markId = (m: HighlightMark) =>
  JSON.stringify([{ path: m.start.path, offset: m.start.offset }, { path: m.end.path, offset: m.end.offset }])
const explainKey = (m: HighlightMark) => (m.explain ?? []).map((e) => `${e.action}\u0000${e.at}\u0000${e.text}`).join('\u0001')

function toRecord(marks: HighlightMark[]): HighlightRecord {
  return Object.fromEntries(marks.map((m) => [markId(m), m]))
}

/** Same marks AND same content: a note, text or explanation edit must count as a change, or it would never sync. */
function sameRecord(a: HighlightRecord | undefined, b: HighlightRecord | undefined): boolean {
  const ka = Object.keys(a ?? {}).sort()
  const kb = Object.keys(b ?? {}).sort()
  return ka.length === kb.length && ka.every((k, i) => k === kb[i]
    && (a![k].note ?? '') === (b![k].note ?? '') && a![k].text === b![k].text && (a![k].prefix ?? '') === (b![k].prefix ?? '')
    && !!a![k].trunc === !!b![k].trunc && explainKey(a![k]) === explainKey(b![k]))
}

const byteLength = (v: unknown) => new TextEncoder().encode(JSON.stringify(v)).length

/** The copy that goes to chrome.storage.sync: explanations are shortened, then dropped, if the item would be too big. */
export function toSyncItem(url: string, record: HighlightRecord): SyncedHighlights {
  let marks = Object.values(record).map((m) => ({ ...m }))
  if (byteLength({ u: url, m: marks }) > SYNC_ITEM_BUDGET) {
    marks = marks.map((m) => m.explain?.length
      ? { ...m, trunc: true, explain: m.explain.map((e) => ({ ...e, text: (e.text ?? '').slice(0, 120) })) } : m)
    if (byteLength({ u: url, m: marks }) > SYNC_ITEM_BUDGET) {
      marks = marks.map((m) => m.explain ? { ...m, trunc: true, explain: undefined } : m)
    }
  }
  return { u: url, m: marks.map((m) => JSON.parse(JSON.stringify(m)) as HighlightMark) }
}

/**
 * Merge a synced record into the local one, per mark. The synced side wins, except that a
 * shortened (`trunc`) explanation never replaces a full local one.
 */
export function mergeIncoming(local: HighlightRecord | undefined, incoming: HighlightRecord): HighlightRecord {
  const out: HighlightRecord = { ...local }
  for (const [id, m] of Object.entries(incoming)) {
    const mine = local?.[id]
    if (m.trunc && mine && !mine.trunc) {
      const { trunc: _t, ...rest } = m
      out[id] = { ...rest, ...(mine.explain ? { explain: mine.explain } : {}) }
    } else out[id] = m
  }
  return out
}

async function trySyncSet(items: Record<string, unknown>) {
  try {
    await chrome.storage.sync.set(items)
  } catch (e) {
    console.warn('[MarkRead] 同步空间不足或写入过快，本条仅保存在本机：', e)
  }
}

async function pushHighlights(url: string, record: HighlightRecord | undefined) {
  const key = SYNC_HL_PREFIX + await urlKey(url)
  const current = (await chrome.storage.sync.get(key))[key] as SyncedHighlights | undefined
  if (!record || !Object.keys(record).length) {
    if (current) await chrome.storage.sync.remove(key)
    return
  }
  const item = toSyncItem(url, record)
  if (current && sameRecord(toRecord(current.m), toRecord(item.m))) return
  await trySyncSet({ [key]: item })
}

async function pullHighlights(item: SyncedHighlights | undefined, removed: SyncedHighlights | undefined) {
  if (!item) {
    if (removed?.u) await chrome.storage.local.remove(LOCAL_HL_PREFIX + removed.u)
    return
  }
  const key = LOCAL_HL_PREFIX + item.u
  const local = (await chrome.storage.local.get(key))[key] as HighlightRecord | undefined
  const merged = mergeIncoming(local, toRecord(item.m))
  if (!sameRecord(local, merged)) await chrome.storage.local.set({ [key]: merged })
}

/** Old storage.sync `sv:` saved-page links: only read once, to migrate them into the page records (see pages.ts). */
export async function getSyncedLinks(): Promise<SyncedLink[]> {
  const all = await chrome.storage.sync.get(null)
  return Object.entries(all)
    .filter(([k]) => k.startsWith(SYNC_LINK_PREFIX))
    .map(([, v]) => v as SyncedLink)
}

/** Background only: keep local and sync in step, in both directions. */
export function startHighlightSync() {
  chrome.storage.onChanged.addListener((changes, area) => {
    for (const [key, change] of Object.entries(changes)) {
      if (area === 'local' && key.startsWith(LOCAL_HL_PREFIX)) {
        void pushHighlights(key.slice(LOCAL_HL_PREFIX.length), change.newValue)
      } else if (area === 'sync' && key.startsWith(SYNC_HL_PREFIX)) {
        void pullHighlights(change.newValue, change.oldValue)
      }
    }
  })
}

/** Merge both sides once (e.g. on startup, or after another device synced while offline). */
export async function reconcileHighlights() {
  const [local, synced] = await Promise.all([chrome.storage.local.get(null), chrome.storage.sync.get(null)])
  const merged = new Map<string, HighlightRecord>()
  for (const [k, v] of Object.entries(local)) {
    if (k.startsWith(LOCAL_HL_PREFIX)) merged.set(k.slice(LOCAL_HL_PREFIX.length), { ...(v as HighlightRecord) })
  }
  for (const [k, v] of Object.entries(synced)) {
    if (!k.startsWith(SYNC_HL_PREFIX)) continue
    const item = v as SyncedHighlights
    merged.set(item.u, mergeIncoming(merged.get(item.u), toRecord(item.m)))
  }
  for (const [url, record] of merged) {
    const key = LOCAL_HL_PREFIX + url
    if (!sameRecord(local[key], record)) await chrome.storage.local.set({ [key]: record })
    await pushHighlights(url, record)
  }
}
