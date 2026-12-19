/**
 * Links added on the phone (PWA) to be saved by the extension: Drive file MarkRead/inbox.json.
 * The phone can't fetch other sites (CORS), so it only queues the URL; the extension picks the
 * queue up on its next Drive sync, saves the page like a Reading List import, and reports back.
 * Both sides edit the file: merge per item, newest `updatedAt` wins (removals are kept as `removed`).
 */
export interface InboxItem {
  id: string
  url: string
  title?: string
  addedAt: string
  state: 'waiting' | 'saving' | 'done' | 'failed'
  error?: string
  /** 重新抓取 of an article already saved (its record id): re-extract and overwrite instead of adding. */
  refetch?: string
  /** Dismissed from the phone's list: kept so the other side doesn't bring it back. */
  removed?: boolean
  updatedAt: number
}
export interface InboxFile { version: 1; items: InboxItem[] }
export const INBOX_FILE = 'inbox.json'
/** Finished / dismissed items older than this are dropped from the file. */
const KEEP_MS = 14 * 24 * 3600e3

export function mergeInbox(a: InboxItem[], b: InboxItem[]): InboxItem[] {
  const byId = new Map<string, InboxItem>()
  for (const it of [...a, ...b]) {
    const cur = byId.get(it.id)
    if (!cur || it.updatedAt > cur.updatedAt) byId.set(it.id, it)
  }
  const now = Date.now()
  return [...byId.values()]
    .filter((it) => !((it.removed || it.state === 'done') && now - it.updatedAt > KEEP_MS))
    .sort((x, y) => y.addedAt.localeCompare(x.addedAt))
}
