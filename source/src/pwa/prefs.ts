/** Reading preferences and positions on this device (localStorage). */
import { DEFAULT_PREFS, type Prefs } from '../shared/readerPrefs'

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
export const setPos = (id: string, ratio: number) => localStorage.setItem(POS_PREFIX + id, String(Math.round(ratio * 1000) / 1000))

/** When an article was last opened on this device (for 「最近阅读」 sorting). */
const READ_AT_PREFIX = 'mr-read-at:'
export const getReadAt = (id: string) => Number(localStorage.getItem(READ_AT_PREFIX + id)) || 0
export const touchRead = (id: string) => localStorage.setItem(READ_AT_PREFIX + id, String(Date.now()))

export type SortKey = 'added' | 'read' | 'title'
export const SORTS: Record<SortKey, string> = { added: '最近添加', read: '最近阅读', title: '标题' }
export const loadSort = (): SortKey => { const v = localStorage.getItem('mr-sort'); return v === 'read' || v === 'title' ? v : 'added' }
export const saveSort = (v: SortKey) => localStorage.setItem('mr-sort', v)

/** Side margin of the reading page in px (phone screens are narrow: let the reader trade margin for text). */
export const MARGIN = { min: 0, max: 40, step: 4, def: 12 }
export function loadMargin(): number {
  const raw = localStorage.getItem('mr-margin')
  const v = raw == null || raw === '' ? NaN : Number(raw)
  return Number.isFinite(v) && v >= MARGIN.min && v <= MARGIN.max ? v : MARGIN.def
}
export const saveMargin = (v: number) => localStorage.setItem('mr-margin', String(v))
