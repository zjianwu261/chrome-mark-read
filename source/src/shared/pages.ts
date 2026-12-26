import { SAVED_PAGES_KEY, type SavedPageEntry } from './messages'
import { deleteArticle, getArticle } from './idb'
import { getSyncedLinks, urlKey } from './sync'
import { isFileEntry } from './books'

export const PAGES_REV_KEY = 'pagesRev'

export async function listPages(): Promise<SavedPageEntry[]> {
  const stored = (await chrome.storage.local.get(SAVED_PAGES_KEY))[SAVED_PAGES_KEY]
  return Array.isArray(stored) ? stored.map(normalizePage).filter((p): p is SavedPageEntry => !!p) : []
}

/** Records come from older versions and other devices: fill in anything missing, drop junk. */
export function normalizePage(p: unknown): SavedPageEntry | undefined {
  if (!p || typeof p !== 'object') return
  const r = p as Partial<SavedPageEntry> & Record<string, unknown>
  const url = typeof r.url === 'string' ? r.url : ''
  if (!r.id && !url) return
  return {
    ...r,
    id: typeof r.id === 'string' && r.id ? r.id : 'legacy:' + url,
    url,
    title: typeof r.title === 'string' && r.title ? r.title : url || '未命名',
    siteName: typeof r.siteName === 'string' ? r.siteName : '',
    savedAt: typeof r.savedAt === 'string' ? r.savedAt : '',
    ...(r.tags !== undefined ? { tags: Array.isArray(r.tags) ? r.tags.filter((t) => typeof t === 'string') : undefined } : {}),
    size: Number(r.size) || 0,
  } as SavedPageEntry
}

/**
 * Read-modify-write of the page records under one lock (SW, manager and Drive sync all write them).
 * Nothing is written (and no sync triggered) when the change leaves the records as they were.
 */
export function editPages(change: (list: SavedPageEntry[]) => SavedPageEntry[] | void): Promise<void> {
  const run = async () => {
    const list = await listPages()
    const before = JSON.stringify(list)
    const next = change(list) ?? list
    if (JSON.stringify(next) === before) return
    await chrome.storage.local.set({ [SAVED_PAGES_KEY]: next, [PAGES_REV_KEY]: Date.now() })
  }
  return navigator.locks ? navigator.locks.request('instaexplain-pages', run) : run()
}

/**
 * One-time upgrades of old records (idempotent, safe to call often):
 *  - local-folder entries with a cached article become normal records waiting for upload (files on disk are left alone);
 *    the ones without an article stay as url/title records;
 *  - links synced in the old storage.sync `sv:` items become url/title records.
 */
export async function migratePages() {
  const flags = await chrome.storage.local.get('svMigrated')
  const links = flags.svMigrated ? [] : await getSyncedLinks().catch(() => [])
  const legacyIds = new Set<string>()
  for (const p of await listPages()) if (p.location || p.filename || p.updatedAt == null) legacyIds.add(p.id)
  const hasArticle = new Map<string, boolean>()
  for (const id of legacyIds) hasArticle.set(id, !!(await getArticle(id).catch(() => undefined)))
  const stubIds = await Promise.all(links.map(async (l) => 'sv:' + await urlKey(l.u)))
  if (!legacyIds.size && !links.length && flags.svMigrated) return
  await editPages((list) => {
    const out = list.map((p) => {
      if (!legacyIds.has(p.id)) return p
      const { location, downloadId, dirFile, filename, ...rest } = p
      void location; void downloadId; void dirFile; void filename
      return hasArticle.get(p.id) ? { ...rest, pending: true, updatedAt: Date.now() } : { ...rest, updatedAt: Date.parse(p.savedAt) || Date.now() }
    })
    links.forEach((l, i) => {
      if (out.some((p) => p.url === l.u)) return
      out.push({ id: stubIds[i], title: l.t, url: l.u, siteName: '', savedAt: l.at, size: 0, updatedAt: Date.parse(l.at) || Date.now() })
    })
    return out
  })
  await chrome.storage.local.set({ svMigrated: true })
  await dedupePages()
}

/** Soft-delete: marked deleted (synced to the other devices), the local copy is dropped. */
export async function deletePage(id: string) {
  await editPages((list) => list.map((p) => p.id === id ? { ...p, deleted: true, pending: false, updatedAt: Date.now() } : p))
  await deleteArticle(id).catch(() => {})
}

/** Pages that can be matched by URL (not PDFs, not old url-only stubs). */
const dedupable = (p: SavedPageEntry) => !p.deleted && !!p.url && !isFileEntry(p) && !p.id.startsWith('sv:')

/** The saved record for this page, if any (same URL after normalizeUrl). */
export function findSamePage(list: SavedPageEntry[], url: string): SavedPageEntry | undefined {
  const key = normalizeUrl(url)
  return list.filter(dedupable).filter((p) => normalizeUrl(p.url) === key)
    .sort((a, b) => a.savedAt.localeCompare(b.savedAt) || a.id.localeCompare(b.id))[0]
}

/**
 * The same page saved more than once (older versions, or two devices at once): keep the earliest record
 * (its archive state / reading position), add the others' tags (and folder, if it has none) to it, and
 * delete the rest (the deletion syncs, and the sync trashes their Drive files). Deterministic, so every
 * device picks the same keeper.
 */
export async function dedupePages(): Promise<number> {
  const dropped: string[] = []
  await editPages((list) => {
    const groups = new Map<string, SavedPageEntry[]>()
    for (const p of list) if (dedupable(p)) {
      const k = normalizeUrl(p.url)
      groups.set(k, [...(groups.get(k) ?? []), p])
    }
    const keepPatch = new Map<string, Partial<SavedPageEntry>>()
    for (const group of groups.values()) {
      if (group.length < 2) continue
      group.sort((a, b) => a.savedAt.localeCompare(b.savedAt) || a.id.localeCompare(b.id))
      const [keep, ...rest] = group
      const tags = [...new Set(group.flatMap((p) => [...(p.folder ? [p.folder] : []), ...(p.tags ?? [])]))]
      const had = [...(keep.folder ? [keep.folder] : []), ...(keep.tags ?? [])]
      const shelf = keep.shelf ? undefined : rest.find((p) => p.shelf)?.shelf
      if (tags.length > had.length || shelf) keepPatch.set(keep.id, { ...(tags.length > had.length ? { tags, folder: undefined } : {}), ...(shelf ? { shelf } : {}), updatedAt: Date.now() })
      dropped.push(...rest.map((p) => p.id))
    }
    if (!dropped.length) return
    const gone = new Set(dropped)
    return list.map((p) => gone.has(p.id) ? { ...p, deleted: true, pending: false, updatedAt: Date.now() }
      : keepPatch.has(p.id) ? { ...p, ...keepPatch.get(p.id) } : p)
  })
  for (const id of dropped) await deleteArticle(id).catch(() => {})
  return dropped.length
}

const TRACKING = /^(utm_\w+|ref|ref_src|ref_url|fbclid|gclid|mc_cid|mc_eid|si|spm|share_source|share_medium|from|igshid)$/i

/**
 * Comparison key for "is this page already saved?": host lower-cased without www./mobile.,
 * twitter.com = x.com, no hash, no trailing slash, no tracking parameters (and no ?s= / ?t= on X).
 */
export function normalizeUrl(raw: string): string {
  try {
    const u = new URL(raw)
    u.hash = ''
    let host = u.hostname.toLowerCase().replace(/^(www|mobile|m)\./, '')
    if (host === 'twitter.com') host = 'x.com'
    const isX = host === 'x.com'
    const params = [...u.searchParams].filter(([k]) => !TRACKING.test(k) && !(isX && /^(s|t)$/.test(k)))
    params.sort(([a], [b]) => a.localeCompare(b))
    const q = new URLSearchParams(params).toString()
    const path = u.pathname.replace(/\/+$/, '') || '/'
    return `${u.protocol}//${host}${u.port ? ':' + u.port : ''}${path}${q ? '?' + q : ''}`
  } catch {
    return raw.split('#')[0].trim()
  }
}

/** Normalized URLs of all pages currently in 稍后阅读 (not deleted). */
export async function savedUrlSet(): Promise<Set<string>> {
  return new Set((await listPages()).filter((p) => !p.deleted && p.url).map((p) => normalizeUrl(p.url)))
}
