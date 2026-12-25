import { isDocEntry } from './books'
import type { SavedPageEntry } from './messages'
import { editPages } from './pages'

/**
 * Tags of saved pages. They only describe: an article stays in Inbox (or 归档) whatever its tags, and can have
 * several. Stored on the record (`tags`, synced through pages.json). Before 0.52 pages were in one folder
 * instead: that `folder` counts as a tag, and becomes one for good when the page's tags are next edited.
 */
export const TAG_MAX = 16
/** Every PDF, e-book and converted book carries this one by itself (it can't be removed or renamed). */
export const DOCS_TAG = 'PDF·书'

export const cleanTag = (name: string) => name.replace(/[#＃,，、;；"'\s]+/g, ' ').trim().slice(0, TAG_MAX)
const unique = (tags: string[]) => {
  const seen = new Set<string>()
  return tags.map(cleanTag).filter((t) => { const k = t.toLowerCase(); return t && t !== DOCS_TAG && !seen.has(k) && !!seen.add(k) })
}

type Tagged = Pick<SavedPageEntry, 'tags' | 'folder' | 'kind' | 'url'>
/** The tags given to a page (by the reader or the AI). */
export const tagsOf = (p: Pick<Tagged, 'tags' | 'folder'>): string[] => unique([...(p.folder ? [p.folder] : []), ...(p.tags ?? [])])
/** …and the automatic one: what lists and filters go by. */
export const allTagsOf = (p: Tagged): string[] => [...(isDocEntry(p) ? [DOCS_TAG] : []), ...tagsOf(p)]

/** Tags in use, most used first. */
export function countTags(pages: Tagged[]): [string, number][] {
  const n = new Map<string, number>()
  for (const p of pages) for (const t of allTagsOf(p)) n.set(t, (n.get(t) ?? 0) + 1)
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'zh'))
}

const withTags = (p: SavedPageEntry, tags: string[]): SavedPageEntry => {
  const next = unique(tags)
  return next.join('\n') === tagsOf(p).join('\n') && !p.folder ? p : { ...p, folder: undefined, tags: next.length ? next : undefined, updatedAt: Date.now() }
}
/** Give each of these pages exactly these tags. */
export const setTags = (byId: Record<string, string[]>) => editPages((l) => l.map((p) => byId[p.id] ? withTags(p, byId[p.id]) : p))
/** Add tags to what the pages have by now. */
export const addTags = (byId: Record<string, string[]>) => editPages((l) => l.map((p) => byId[p.id]?.length ? withTags(p, [...tagsOf(p), ...byId[p.id]]) : p))
/** Rename a tag everywhere (to an existing one: the two are merged). Returns the new name. */
export async function renameTag(from: string, to: string): Promise<string | undefined> {
  const name = cleanTag(to)
  if (!name || name === from || name === DOCS_TAG) return
  await editPages((l) => l.map((p) => tagsOf(p).includes(from) ? withTags(p, tagsOf(p).map((t) => (t === from ? name : t))) : p))
  return name
}
/** Take a tag off all pages. */
export const removeTag = (name: string) => editPages((l) => l.map((p) => tagsOf(p).includes(name) ? withTags(p, tagsOf(p).filter((t) => t !== name)) : p))
