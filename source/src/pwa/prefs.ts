/** Reading preferences and positions on this device (localStorage). */
import { DEFAULT_SORT, SORTS, type SortKey } from '../shared/SortMenu'
import { MIN_READ, type ReadingEntry } from '../shared/readingSync'
import { DEFAULT_PREFS, type Prefs } from '../shared/readerPrefs'
import { syncReading } from './google'

const PREFS_KEY = 'mr-prefs'
const POS_PREFIX = 'mr-pos:'
export const READ_DONE = 0.98

export function loadPrefs(): Prefs {
  try { return { ...DEFAULT_PREFS, ...JSON.parse(localStorage.getItem(PREFS_KEY) ?? '{}') } } catch { return DEFAULT_PREFS }
}
export const savePrefs = (p: Prefs) => localStorage.setItem(PREFS_KEY, JSON.stringify(p))

export function getPos(id: string): number | undefined {
  const v = Number(localStorage.getItem(POS_PREFIX + id))
  return Number.isFinite(v) && v > 0 ? v : undefined
}
export const setPos = (id: string, ratio: number) => {
  localStorage.setItem(POS_PREFIX + id, String(Math.round(ratio * 1000) / 1000))
  if (ratio > MIN_READ) touchRead(id)
}

/** When an article was last opened on this device (for 「最近阅读」 sorting). */
const READ_AT_PREFIX = 'mr-read-at:'
export const getReadAt = (id: string) => Number(localStorage.getItem(READ_AT_PREFIX + id)) || 0
export const touchRead = (id: string) => localStorage.setItem(READ_AT_PREFIX + id, String(Date.now()))

/** This device's reading progress in reading.json form (only articles actually read). */
export function localReading(): Record<string, ReadingEntry> {
  const out: Record<string, ReadingEntry> = {}
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i)
    if (!k?.startsWith(READ_AT_PREFIX)) continue
    const id = k.slice(READ_AT_PREFIX.length)
    const ratio = getPos(id) ?? 0
    const at = getReadAt(id)
    if (ratio > MIN_READ && at > 0) out[id] = { ratio, at }
  }
  return out
}
/** Take in positions from other devices that are newer than this one's. */
export function applyReading(merged: Record<string, ReadingEntry>) {
  for (const [id, e] of Object.entries(merged)) {
    if ((getPos(id) ?? 0) > MIN_READ && getReadAt(id) >= e.at) continue
    localStorage.setItem(POS_PREFIX + id, String(Math.round(e.ratio * 1000) / 1000))
    localStorage.setItem(READ_AT_PREFIX + id, String(Math.max(getReadAt(id), e.at)))
  }
}

export const loadSort = (): SortKey => { const v = localStorage.getItem('mr-sort') ?? ''; return v in SORTS ? v as SortKey : DEFAULT_SORT }
export const saveSort = (v: SortKey) => localStorage.setItem('mr-sort', v)

/** Side margin of the reading page in px (phone screens are narrow: let the reader trade margin for text). */
export const MARGIN = { min: 0, max: 40, step: 4, def: 12 }
export function loadMargin(): number {
  const raw = localStorage.getItem('mr-margin')
  const v = raw == null || raw === '' ? NaN : Number(raw)
  return Number.isFinite(v) && v >= MARGIN.min && v <= MARGIN.max ? v : MARGIN.def
}
export const saveMargin = (v: number) => localStorage.setItem('mr-margin', String(v))

/** 水墨屏模式 (this device only): page-by-page turning, pure black on white, no animations. */
export const loadEink = () => localStorage.getItem('mr-eink') === '1'
export const saveEink = (on: boolean) => localStorage.setItem('mr-eink', on ? '1' : '0')
/** 水墨屏: the big ‹ › page buttons on the sides (on unless switched off). */
export const loadArrows = () => localStorage.getItem('mr-arrows') !== '0'
export const saveArrows = (on: boolean) => localStorage.setItem('mr-arrows', on ? '1' : '0')

/** Exchange reading progress with the other devices (reading.json). Best effort: never fails a sync. */
export const pushReading = async () => { try { applyReading(await syncReading(localReading())) } catch { /* next time */ } }
/** Drop this device's saved reading positions when switching to a different Google account. */
export function clearReading() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i)
    if (k && (k.startsWith(POS_PREFIX) || k.startsWith(READ_AT_PREFIX))) localStorage.removeItem(k)
  }
}
