import { editPages } from './pages'
import { STARRED, isStarred } from './Star'

/** Archive / unarchive pages (they keep their tags). */
export async function setArchived(ids: string[], archived: boolean) {
  const set = new Set(ids)
  await editPages((list) => list.map((p) => set.has(p.id) && !!p.archived !== archived
    ? { ...p, archived: archived || undefined, updatedAt: Date.now() } : p))
}

/** Star on / off (see Star.tsx). Synced like archiving: the record gets a fresh updatedAt. */
export async function setStarred(id: string, on: boolean) {
  await editPages((list) => list.map((p) => p.id === id && isStarred(p) !== on
    ? { ...p, rating: on ? STARRED : undefined, updatedAt: Date.now() } : p))
}
