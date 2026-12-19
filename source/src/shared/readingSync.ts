/**
 * Reading progress shared between devices: MarkRead/reading.json = {version:1, pos:{<pageId>:{ratio, at}}}.
 * Feeds 「最近阅读」 sorting and resuming on another device. Per article the newest `at` wins.
 * Only real reading is shared (ratio > 0.01): merely opening an article must not reset another device's position.
 */
export const READING_FILE = 'reading.json'
export interface ReadingEntry { ratio: number; at: number }
export interface ReadingFile { version: 1; pos: Record<string, ReadingEntry> }

export const MIN_READ = 0.01

export function mergeReading(a: Record<string, ReadingEntry>, b: Record<string, ReadingEntry>): Record<string, ReadingEntry> {
  const out: Record<string, ReadingEntry> = { ...a }
  for (const [id, e] of Object.entries(b)) {
    if (!e || !(Number(e.at) > 0)) continue
    const cur = out[id]
    if (!cur || e.at > cur.at) out[id] = { ratio: Number(e.ratio) || 0, at: Number(e.at) }
  }
  return out
}

export const sameReading = (a: Record<string, ReadingEntry>, b: Record<string, ReadingEntry>) =>
  Object.keys(a).length === Object.keys(b).length && Object.entries(a).every(([id, e]) => b[id]?.at === e.at && b[id]?.ratio === e.ratio)
