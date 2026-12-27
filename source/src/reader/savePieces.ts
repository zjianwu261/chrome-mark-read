import { putArticle } from '../shared/idb'
import type { SavedPageEntry } from '../shared/messages'
import { editPages, findSamePage, listPages } from '../shared/pages'
import { LOCAL_HL_PREFIX, editHighlights, type HighlightRecord } from '../shared/sync'
import { tagNew } from '../shared/tagQueue'
import { tagsOf } from '../shared/tags'

export interface NewArticle { title: string; content: string; /** The chapter's anchor in the book. */ anchor: string; /** Highlights inside it. */ marks: string[] }

/**
 * Save chapters of a converted book as articles of their own: in Inbox, with the book's name as their site, its
 * tags, and the highlights / notes made in them. The address says which chapter of which book it is, so
 * saving the same one again updates the article instead of adding a second one.
 */
export async function savePieces(bookId: string, book: { title: string; byline: string; url: string }, articles: NewArticle[]): Promise<{ ids: string[]; updated: number; kept: number }> {
  const list = await listPages()
  const parent = list.find((p) => p.id === bookId)
  const tags = parent ? tagsOf(parent) : []
  const key = LOCAL_HL_PREFIX + book.url.split('#')[0]
  const marks: HighlightRecord = (await chrome.storage.local.get(key))[key] ?? {}
  const now = Date.now()
  const ids: string[] = []
  const recs: SavedPageEntry[] = []
  let updated = 0
  let kept = 0
  for (const [i, a] of articles.entries()) {
    const url = `markread://chapter/${encodeURIComponent(bookId)}/${encodeURIComponent(a.anchor)}`
    const same = findSamePage(list, url)
    // Edited by hand since: not overwritten.
    if (same?.edited) { kept++; ids.push(same.id); continue }
    if (same) updated++
    const id = same?.id ?? crypto.randomUUID()
    // A little apart, so that lists (newest first) show them in the book's order.
    const savedAt = same?.savedAt ?? new Date(now - i).toISOString()
    await putArticle({ id, title: a.title, url, siteName: book.title, byline: book.byline, content: a.content, savedAt })
    if (a.marks.length) await editHighlights(url, (saved) => { for (const m of a.marks) if (marks[m]) saved[m] ??= { ...marks[m] } })
    ids.push(id)
    recs.push({ ...(same ?? (tags.length ? { tags } : {})), id, title: a.title, url, siteName: book.title, byline: book.byline || undefined, savedAt,
      size: new Blob([a.content]).size, pending: true, uploadError: undefined, archived: undefined, ...(same?.done ? { done: false } : {}), updatedAt: now })
  }
  const byId = new Map(recs.map((r) => [r.id, r]))
  await editPages((l) => [...recs.filter((r) => !l.some((p) => p.id === r.id)), ...l.map((p) => byId.get(p.id) ?? p)])
  // The book's tags say little about one article: the AI adds its own.
  await tagNew(recs.map((r) => r.id).filter((id) => !list.some((p) => p.id === id)), { add: true })
  void chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
  return { ids, updated, kept }
}
