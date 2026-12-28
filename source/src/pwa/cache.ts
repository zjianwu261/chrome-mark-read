/** Offline copy on this device: the page list and every article opened once (IndexedDB). */
import type { SavedPageEntry } from '../shared/messages'

/** `ver` = the record's updatedAt when downloaded: a newer record (e.g. 重新抓取 on the computer) means a newer copy on Drive. */
export interface CachedArticle { id: string; title: string; url: string; siteName: string; byline: string; savedAt: string; content: string; ver?: number }

const DB = 'markread-pwa'
let opening: Promise<IDBDatabase> | undefined
const db = () => opening ??= new Promise((resolve, reject) => {
  const req = indexedDB.open(DB, 1)
  req.onupgradeneeded = () => {
    req.result.createObjectStore('kv')
    req.result.createObjectStore('articles', { keyPath: 'id' })
  }
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})

async function run<T>(store: string, mode: IDBTransactionMode, op: (s: IDBObjectStore) => IDBRequest): Promise<T> {
  const tx = (await db()).transaction(store, mode)
  return new Promise((resolve, reject) => {
    const req = op(tx.objectStore(store))
    req.onsuccess = () => resolve(req.result as T)
    req.onerror = () => reject(req.error)
  })
}

export const getCachedPages = () => run<{ pages: SavedPageEntry[]; at: string } | undefined>('kv', 'readonly', (s) => s.get('pages'))
export const setCachedPages = (pages: SavedPageEntry[]) => run('kv', 'readwrite', (s) => s.put({ pages, at: new Date().toISOString() }, 'pages'))
export const getCachedArticle = (id: string) => run<CachedArticle | undefined>('articles', 'readonly', (s) => s.get(id))
export const putCachedArticle = (a: CachedArticle) => run('articles', 'readwrite', (s) => s.put(a))
export const cachedArticleIds = async () => new Set(await run<string[]>('articles', 'readonly', (s) => s.getAllKeys()))
/** Drop offline copies of pages that are no longer in the list. */
export async function pruneArticles(keep: Set<string>) {
  for (const id of await cachedArticleIds()) if (!keep.has(id)) await run('articles', 'readwrite', (s) => s.delete(id))
  // E-book files (kv 'book:<id>'), unsaved edits ('draft:<id>')
  const keys = await run<IDBValidKey[]>('kv', 'readonly', (s) => s.getAllKeys())
  for (const k of keys) if (typeof k === 'string' && /^(book|draft):/.test(k) && !keep.has(k.slice(k.indexOf(':') + 1))) await run('kv', 'readwrite', (s) => s.delete(k))
}
export const getKv = <T,>(key: string) => run<T | undefined>('kv', 'readonly', (s) => s.get(key))
export const setKv = (key: string, value: unknown) => run('kv', 'readwrite', (s) => s.put(value, key))
export const delKv = (key: string) => run('kv', 'readwrite', (s) => s.delete(key))
/** Wipe all cached articles & metadata (used when switching to a different Google account on this device). */
export async function clearAllCache(): Promise<void> {
  await run('kv', 'readwrite', (s) => s.clear())
  await run('articles', 'readwrite', (s) => s.clear())
}

/** Which version of the text Drive has: stars, tags or 归档 changes don't make the copy on this device outdated. */
export const contentVersion = (p: SavedPageEntry) => p.contentAt ?? p.updatedAt
/** An edited text that isn't on Drive yet; `ver`: the version it was made from. */
export interface Draft { title: string; html: string; ver?: number }
