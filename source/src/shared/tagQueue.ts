import { tagPages } from './autoTag'
import { getSettings } from './storage'

/**
 * New articles waiting for their AI tags. Pages only add to the list; the service worker does the asking, so closing
 * the page right after an import loses nothing, and what fails (offline, no key, no credit…) is tried again later.
 */
export const TAG_QUEUE_KEY = 'tagQueue'
export interface TagJob { id: string; /** Tag it even if it has tags already (its book's, the one it was dropped on). */ add?: true }
export interface TagQueue { items: TagJob[]; /** Why the last try failed. */ error?: string; tries?: number; /** ms: not again before this. */ next?: number }

const MAX = 500
const STEP = 20
const MINUTE = 60_000

export async function readTagQueue(): Promise<TagQueue> {
  const v = (await chrome.storage.local.get(TAG_QUEUE_KEY))[TAG_QUEUE_KEY] as TagQueue | undefined
  return Array.isArray(v?.items) ? v : { items: [] }
}
function edit(change: (q: TagQueue) => TagQueue): Promise<void> {
  const run = async () => { await chrome.storage.local.set({ [TAG_QUEUE_KEY]: change(await readTagQueue()) }) }
  return navigator.locks ? navigator.locks.request('markread-tag-queue', run) : run()
}

/** Newly saved or imported pages, when 设置 has it on. Never gets in the way of saving. */
export async function tagNew(ids: string[], opts: { add?: boolean } = {}): Promise<void> {
  try {
    if (!ids.length || (await getSettings()).autoTag === false) return
    await edit((q) => {
      const had = new Set(q.items.map((j) => j.id))
      return { ...q, items: [...q.items, ...ids.filter((id) => !had.has(id)).map((id): TagJob => ({ id, ...(opts.add ? { add: true } : {}) }))].slice(-MAX) }
    })
  } catch (e) { console.warn('[MarkRead] 没能安排 AI 标签：', e) }
}

/** 「不用打了」: 「AI 打标签」 in the list can still do them. */
export const clearTagQueue = () => edit(() => ({ items: [] }))

/** Pages were added since (not just the service worker's own bookkeeping). */
export function hasNewJobs(change: { oldValue?: unknown; newValue?: unknown }): boolean {
  const ids = (v: unknown) => ((v as TagQueue | undefined)?.items ?? []).map((j) => j.id)
  const before = new Set(ids(change.oldValue))
  return ids(change.newValue).some((id) => !before.has(id))
}

let running = false
let again = false
/** Service worker only. `now`: don't wait for the next planned try. */
export async function runTagQueue(now = false): Promise<void> {
  if (running) { again ||= now; return }
  running = true
  // A slow answer must not outlive the service worker (Chrome stops it after 30 s without extension calls).
  const alive = setInterval(() => { void chrome.runtime.getPlatformInfo() }, 20_000)
  try {
    for (;;) {
      const q = await readTagQueue()
      if (!q.items.length) { if (!again) return; again = false; continue }
      if ((await getSettings()).autoTag === false) { await clearTagQueue(); return }
      if (!now && (q.next ?? 0) > Date.now()) return
      const batch = q.items.slice(0, STEP)
      try {
        await tagPages(batch.map((j) => j.id), { add: new Set(batch.filter((j) => j.add).map((j) => j.id)) })
        const done = new Set(batch.map((j) => j.id))
        await edit((cur) => ({ items: cur.items.filter((j) => !done.has(j.id)) }))
      } catch (e) {
        const tries = (q.tries ?? 0) + 1
        await edit((cur) => ({ items: cur.items, error: e instanceof Error ? e.message : String(e), tries, next: Date.now() + Math.min(2 ** tries, 120) * MINUTE }))
        // Asked for while this one was failing (new key saved, 重试): once more, right away.
        if (!again) return
        again = false
        now = true
      }
    }
  } finally {
    clearInterval(alive)
    running = false
    again = false
  }
}
