/** In-memory stand-in for src/shared/idb.ts. */
export const HISTORY = 'history'
export const ARTICLES = 'articles'
const g = globalThis as unknown as { __idb?: Record<string, Map<string, { id: string }>> }
const store = (name: string) => ((g.__idb ??= {})[name] ??= new Map())
export const resetIdb = () => { g.__idb = {} }
export const putArticle = async (a: { id: string }) => { store(ARTICLES).set(a.id, a) }
export const getArticle = async (id: string) => store(ARTICLES).get(id)
export const deleteArticle = async (id: string) => { store(ARTICLES).delete(id) }
export const articleIds = async () => new Set(store(ARTICLES).keys())
export const clearStore = async (name: string) => { store(name).clear() }
export const allRecords = async (name: string) => [...store(name).values()]
export const putRecords = async (name: string, items: { id: string }[]) => { for (const x of items) store(name).set(x.id, x) }
