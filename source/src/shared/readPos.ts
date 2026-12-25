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
/**
 * 读完: out of Inbox, into its own list. The mark on the record decides (reading it again and scrolling back up
 * changes nothing); until the computer has set one, the reading position on this device.
 */
export const isDone = (p: { done?: boolean }, ratio = 0) => p.done ?? ratio >= READ_DONE
