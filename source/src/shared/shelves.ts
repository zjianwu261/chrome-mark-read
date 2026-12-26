import type { SavedPageEntry } from './messages'
import { editPages } from './pages'

/**
 * Folders in 「★ 星标」 and 「归档」: a page is in one at most (tags describe, folders put away). The name is on the
 * record (`shelf`; `folder` is the field of before 0.52 and counts as a tag), so a folder exists on every device
 * as long as something is in it. Empty ones made here are remembered on this computer, per list.
 */
export const SHELF_MAX = 24
export type ShelfView = 'star' | 'archive'
export const hasShelves = (view: string): view is ShelfView => view === 'star' || view === 'archive'
export const SHELVES_KEY = 'emptyShelves'
export type EmptyShelves = Partial<Record<ShelfView, string[]>>

export const cleanShelf = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, SHELF_MAX).trim()
export const shelfOf = (p: Pick<SavedPageEntry, 'shelf'>): string | undefined => (typeof p.shelf === 'string' && cleanShelf(p.shelf)) || undefined
const byName = (a: string, b: string) => a.localeCompare(b, 'zh', { numeric: true })

/** Folder names in use (and `extra` ones), by name. */
export const shelfNames = (pages: SavedPageEntry[], extra: string[] = []): string[] =>
  [...new Set([...pages.flatMap((p) => shelfOf(p) ?? []), ...extra])].sort(byName)
/** The pages folder by folder, then the ones in none; the order within each stays as given. */
export function groupByShelf(pages: SavedPageEntry[], extra: string[] = []): { shelves: [string, SavedPageEntry[]][]; loose: SavedPageEntry[] } {
  return { shelves: shelfNames(pages, extra).map((s) => [s, pages.filter((p) => shelfOf(p) === s)]), loose: pages.filter((p) => !shelfOf(p)) }
}
/** What a typed name stands for: an existing folder when only upper / lower case differs. */
export const matchShelf = (typed: string, names: string[]): string | undefined => {
  const name = cleanShelf(typed)
  return names.find((n) => n.toLowerCase() === name.toLowerCase()) ?? (name || undefined)
}

const change = (match: (p: SavedPageEntry) => boolean, shelf: string | undefined) =>
  editPages((l) => l.map((p) => match(p) && !p.deleted && shelfOf(p) !== shelf ? { ...p, shelf, updatedAt: Date.now() } : p))
const editEmpty = async (edit: (names: string[]) => string[], only?: ShelfView) => {
  const cur = ((await chrome.storage.local.get(SHELVES_KEY))[SHELVES_KEY] ?? {}) as EmptyShelves
  const next: EmptyShelves = { ...cur }
  for (const v of only ? [only] : ['star', 'archive'] as const) next[v] = [...new Set(edit(cur[v] ?? []))]
  await chrome.storage.local.set({ [SHELVES_KEY]: next })
}

/** Put a page into a folder, or take it out (undefined). */
export const setShelf = (id: string, shelf: string | undefined) => change((p) => p.id === id, shelf)
export const addShelf = (view: ShelfView, name: string) => editEmpty((l) => [...l, name], view)
/** Rename everywhere (to an existing one: the two are merged). */
export async function renameShelf(from: string, to: string) {
  await editEmpty((l) => l.map((n) => (n === from ? to : n)))
  await change((p) => shelfOf(p) === from, to)
}
/** Remove the folder; its pages stay where they are, in no folder. */
export async function removeShelf(name: string) {
  await editEmpty((l) => l.filter((n) => n !== name))
  await change((p) => shelfOf(p) === name, undefined)
}
