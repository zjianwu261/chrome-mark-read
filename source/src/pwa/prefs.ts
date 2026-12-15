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
