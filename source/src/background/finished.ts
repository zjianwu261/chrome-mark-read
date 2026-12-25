import { editPages } from '../shared/pages'
import { READ_DONE, READ_POS_PREFIX, type ReadPos } from '../shared/readPos'

/**
 * Marks pages 读完 once their reading position reaches the end — whichever page wrote it (article, e-book, PDF,
 * or the Drive sync bringing the phone's). A page put back into Inbox by hand is only marked again when it is
 * really read to the end again: the position has to cross the line, not just be past it.
 */
const PREFIX = READ_POS_PREFIX + 'saved:'
const ended = (v: unknown) => (Number((v as ReadPos | undefined)?.ratio) || 0) >= READ_DONE

async function mark(ids: Set<string>, crossed: Set<string>) {
  if (!ids.size) return
  await editPages((list) => list.map((p) => ids.has(p.id) && (p.done === undefined || (p.done === false && crossed.has(p.id)))
    ? { ...p, done: true, updatedAt: Date.now() } : p))
}

export function onReadPosChanged(changes: Record<string, { oldValue?: unknown; newValue?: unknown }>) {
  const hits = Object.entries(changes).filter(([k, c]) => k.startsWith(PREFIX) && ended(c.newValue))
  const id = ([k]: [string, unknown]) => k.slice(PREFIX.length)
  return mark(new Set(hits.map(id)), new Set(hits.filter(([, c]) => !ended(c.oldValue)).map(id)))
}

/** Once at start: positions from before this existed, or that arrived while the worker was away. */
export async function markFinished() {
  const all = await chrome.storage.local.get(null)
  await mark(new Set(Object.keys(all).filter((k) => k.startsWith(PREFIX) && ended(all[k])).map((k) => k.slice(PREFIX.length))), new Set())
}
