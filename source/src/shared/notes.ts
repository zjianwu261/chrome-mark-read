import { putArticle } from './idb'
import type { SavedPageEntry } from './messages'
import { editPages } from './pages'
import { tagNew } from './tagQueue'
import { DOCS_TAG, tagsOf } from './tags'

export const NOTE_URL_PREFIX = 'markread://note/'
export const NOTE_SITE_NAME = '笔记'

/** A user-written text / image note saved in 稍后阅读. */
export const isNoteEntry = (p: { url?: string }) => !!p.url?.startsWith(NOTE_URL_PREFIX)

const ENTITIES: Record<string, string> = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" }
function decodeEntities(s: string): string {
  return s.replace(/&(#x?[0-9a-f]+|[a-z]+);/gi, (m, code: string) => {
    const low = code.toLowerCase()
    if (low in ENTITIES) return ENTITIES[low]
    if (low.startsWith('#x')) { const n = parseInt(low.slice(2), 16); return Number.isFinite(n) ? String.fromCodePoint(n) : m }
    if (low.startsWith('#')) { const n = parseInt(low.slice(1), 10); return Number.isFinite(n) ? String.fromCodePoint(n) : m }
    return m
  })
}

/** Pick a title for a note: the typed one, else the first non-empty line of its text, else a dated fallback. */
export function deriveNoteTitle(rawTitle: string, html: string, savedAt: string): string {
  const typed = rawTitle.replace(/\s+/g, ' ').trim()
  if (typed) return typed.slice(0, 200)
  const text = decodeEntities(
    html
      .replace(/<(script|style)[\s\S]*?<\/\1>/gi, '')
      .replace(/<(?:br|\/(?:p|div|h[1-6]|li|blockquote|pre|tr|figure|figcaption))\b[^>]*>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  )
  const firstLine = text.split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).find(Boolean)
  if (firstLine) return firstLine.slice(0, 50)
  const day = savedAt.slice(0, 10)
  return /<img\b/i.test(html) ? `图片笔记 ${day}` : `未命名笔记 ${day}`
}

/** Save a new note into IndexedDB and 稍后阅读 (Inbox), queue AI tagging, and trigger Drive sync. */
export async function createNote(input: { title?: string; content: string; tags?: string[] }): Promise<SavedPageEntry> {
  const id = crypto.randomUUID()
  const savedAt = new Date().toISOString()
  const url = NOTE_URL_PREFIX + id
  const content = input.content.trim()
  const title = deriveNoteTitle(input.title ?? '', content, savedAt)
  const tags = tagsOf({ tags: (input.tags ?? []).filter((t) => t !== DOCS_TAG) })
  await putArticle({ id, title, url, siteName: NOTE_SITE_NAME, byline: '', content, savedAt })
  const entry: SavedPageEntry = {
    id,
    title,
    url,
    siteName: NOTE_SITE_NAME,
    savedAt,
    size: new Blob([content]).size,
    pending: true,
    edited: true,
    ...(tags.length ? { tags } : {}),
    updatedAt: Date.now(),
  }
  await editPages((l) => [entry, ...l])
  await tagNew([id], tags.length ? { add: true } : undefined)
  void chrome.runtime?.sendMessage?.({ type: 'DRIVE_SYNC_NOW' })?.catch?.(() => {})
  return entry
}
