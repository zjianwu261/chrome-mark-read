import { normalizeUrl } from './pages'

/**
 * Reading position per article: chrome.storage.local['readPos:saved:<id>' | 'readPos:url:<url>'] = { ratio, at }.
 * `ratio` is the scrolled fraction (0–1) for articles, page / pages for PDFs — independent of font size and width.
 */
export const READ_POS_PREFIX = 'readPos:'
export interface ReadPos { ratio: number; at: number }

export const posKey = (savedId?: string, url?: string) =>
  savedId ? `${READ_POS_PREFIX}saved:${savedId}` : url ? `${READ_POS_PREFIX}url:${normalizeUrl(url)}` : ''

/** Counts as finished from here on. */
export const READ_DONE = 0.98
