/** One IndexedDB database (extension origin) shared by pages and the service worker. */
export const DB_NAME = 'instaexplain'
export const ARTICLES = 'articles'
export const HANDLES = 'handles'
export const HISTORY = 'history'

export interface StoredArticle {
  id: string
  title: string
  url: string
  siteName: string
  byline: string
  /** Readability HTML (images inlined when possible). Must be sanitized before display. Empty for PDFs. */
  content: string
  savedAt: string
  /** The file itself, for imported PDFs. */
  pdf?: Blob
  /** The file itself, for imported e-books (format in the page record). */
  book?: Blob
  /** First words of the file (see fileExcerpt.ts), for the AI tags. */
  excerpt?: string
}

function open(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 3)
    req.onupgradeneeded = () => {
      const db = req.result
      if (!db.objectStoreNames.contains(ARTICLES)) db.createObjectStore(ARTICLES, { keyPath: 'id' })
      // Folder handles belonged to the removed local-folder saving.
      if (db.objectStoreNames.contains(HANDLES)) db.deleteObjectStore(HANDLES)
      if (!db.objectStoreNames.contains(HISTORY)) db.createObjectStore(HISTORY, { keyPath: 'id' })
    }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}

async function run<T>(store: string, mode: IDBTransactionMode, fn: (s: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await open()
  try {
    return await new Promise<T>((resolve, reject) => {
      const tx = db.transaction(store, mode)
      const req = fn(tx.objectStore(store))
      tx.oncomplete = () => resolve(req.result)
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}

export const putArticle = (a: StoredArticle) => run(ARTICLES, 'readwrite', (s) => s.put(a)).then(() => undefined)
export const getArticle = (id: string) => run<StoredArticle | undefined>(ARTICLES, 'readonly', (s) => s.get(id))
/** Ids of the articles kept on this computer (without loading them). */
export const articleIds = async () => new Set(await run<IDBValidKey[]>(ARTICLES, 'readonly', (s) => s.getAllKeys()) as string[])
export const deleteArticle = (id: string) => run(ARTICLES, 'readwrite', (s) => s.delete(id)).then(() => undefined)
export const clearStore = (store: string) => run(store, 'readwrite', (s) => s.clear()).then(() => undefined)

export async function allRecords<T>(store: string): Promise<T[]> {
  return run<T[]>(store, 'readonly', (s) => s.getAll() as IDBRequest<T[]>)
}

export async function putRecords(store: string, items: object[]): Promise<void> {
  if (!items.length) return
  const db = await open()
  try {
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(store, 'readwrite')
      const os = tx.objectStore(store)
      for (const item of items) os.put(item)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
      tx.onabort = () => reject(tx.error)
    })
  } finally {
    db.close()
  }
}
