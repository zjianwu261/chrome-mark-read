import { editPages } from './pages'
import { STARRED, isStarred } from './Star'

/** Archive / unarchive pages (they keep their tags). */
export async function setArchived(ids: string[], archived: boolean) {
  const set = new Set(ids)
  await editPages((list) => list.map((p) => set.has(p.id) && !!p.archived !== archived
    ? { ...p, archived: archived || undefined, updatedAt: Date.now() } : p))
}

/** Asked before 重新抓取 replaces a text that was edited by hand. */
export const REFETCH_EDITED = '这篇的正文你编辑过。重新抓取会用原网页的内容覆盖，你的改动会丢掉。继续？'

/** 读完 / back to unread, by hand. */
export async function setDone(ids: string[], done: boolean) {
  const set = new Set(ids)
  await editPages((list) => list.map((p) => set.has(p.id) && p.done !== done ? { ...p, done, updatedAt: Date.now() } : p))
}
/** Into Inbox from wherever it is: not archived, not finished, no star (each of them keeps a page out of Inbox). */
export async function toInbox(id: string) {
  await editPages((list) => list.map((p) => p.id === id && (p.archived || p.done !== false || isStarred(p))
    ? { ...p, archived: undefined, done: false, ...(isStarred(p) ? { rating: undefined } : {}), updatedAt: Date.now() } : p))
}

/** Star on / off (see Star.tsx). Synced like archiving: the record gets a fresh updatedAt. */
export async function setStarred(id: string, on: boolean) {
  await editPages((list) => list.map((p) => p.id === id && isStarred(p) !== on
    ? { ...p, rating: on ? STARRED : undefined, updatedAt: Date.now() } : p))
}
