/** Reader typography preferences, shared by the reader and the 稍后阅读 page's left-hand controls. */
export type Theme = 'light' | 'sepia' | 'dark'
export type Font = 'sans' | 'serif'
export type Width = 'narrow' | 'medium' | 'wide' | 'full'
export interface Prefs { theme: Theme; font: Font; size: number; width: Width; sidebar: boolean; notesWidth: number }

/** Article column width in the full-tab reader (the side panel is narrow anyway). */
export const WIDTHS: Record<Width, { label: string; max: number | 'none' }> = {
  narrow: { label: '窄', max: 640 }, medium: { label: '中', max: 800 }, wide: { label: '宽', max: 1000 }, full: { label: '全宽', max: 'none' },
}
export const THEMES: Record<Theme, { label: string; swatch: string }> = {
  light: { label: '浅色', swatch: '#ffffff' }, sepia: { label: '米色', swatch: '#f4ecd8' }, dark: { label: '深色', swatch: '#1e1f22' },
}

export const PREFS_KEY = 'readerPrefs'
export const DEFAULT_PREFS: Prefs = { theme: 'light', font: 'sans', size: 17, width: 'medium', sidebar: true, notesWidth: 360 }
/** Bounds for the draggable annotations column. */
export const NOTES_WIDTH = { min: 240, max: 640 }
export const SIZE = { min: 13, max: 26 }

export async function loadPrefs(): Promise<Prefs> {
  const d = await chrome.storage.local.get(PREFS_KEY)
  return { ...DEFAULT_PREFS, ...(d[PREFS_KEY] ?? {}) }
}

export function savePrefs(prefs: Prefs) {
  return chrome.storage.local.set({ [PREFS_KEY]: prefs })
}

/** Calls `cb` whenever prefs are changed from another page (side panel, embedded reader, controls). */
export function onPrefsChanged(cb: (prefs: Prefs) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area === 'local' && changes[PREFS_KEY]) cb({ ...DEFAULT_PREFS, ...(changes[PREFS_KEY].newValue ?? {}) })
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
