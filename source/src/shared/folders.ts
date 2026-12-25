import { editPages } from './pages'

/**
 * Folders of the 稍后阅读 list. A page's folder lives on its record (`folder`, synced through
 * pages.json); the folder list itself is kept in chrome.storage.sync so empty folders and their
 * order also reach the other computers.
 */
export const FOLDERS_KEY = 'pageFolders'
export const FOLDER_MAX = 40

export const cleanFolderName = (name: string) => name.replace(/\s+/g, ' ').trim().slice(0, FOLDER_MAX)

export async function getFolders(): Promise<string[]> {
  const v = (await chrome.storage.sync.get(FOLDERS_KEY))[FOLDERS_KEY]
  return Array.isArray(v) ? v.filter((x): x is string => typeof x === 'string' && !!x) : []
}

async function setFolders(list: string[]) {
  await chrome.storage.sync.set({ [FOLDERS_KEY]: [...new Set(list)] })
}

export async function createFolder(name: string): Promise<string | undefined> {
  const n = cleanFolderName(name)
  if (!n) return
  const list = await getFolders()
  if (!list.includes(n)) await setFolders([...list, n])
  return n
}

/** Move pages into `folder` (undefined = Inbox). */
export async function moveToFolder(ids: string[], folder: string | undefined) {
  const set = new Set(ids)
  if (folder) await createFolder(folder)
  await editPages((list) => list.map((p) => set.has(p.id) && (p.folder || undefined) !== folder
    ? { ...p, folder, updatedAt: Date.now() } : p))
}

export async function renameFolder(from: string, to: string): Promise<string | undefined> {
  const n = cleanFolderName(to)
  if (!n || n === from) return
  const list = await getFolders()
  await setFolders(list.includes(n) ? list.filter((f) => f !== from) : list.map((f) => (f === from ? n : f)))
  await editPages((pages) => pages.map((p) => p.folder === from ? { ...p, folder: n, updatedAt: Date.now() } : p))
  return n
}

/** Removes the folder; its pages go back to Inbox (nothing is deleted). */
export async function deleteFolder(name: string) {
  await setFolders((await getFolders()).filter((f) => f !== name))
  await editPages((pages) => pages.map((p) => p.folder === name ? { ...p, folder: undefined, updatedAt: Date.now() } : p))
}

/** Archive / unarchive pages (they keep their folder). */
export async function setArchived(ids: string[], archived: boolean) {
  const set = new Set(ids)
  await editPages((list) => list.map((p) => set.has(p.id) && !!p.archived !== archived
    ? { ...p, archived: archived || undefined, updatedAt: Date.now() } : p))
}

/** 1–5 stars (undefined clears). Synced like archiving: the record gets a fresh updatedAt. */
export async function setRating(id: string, rating: number | undefined) {
  await editPages((list) => list.map((p) => p.id === id && p.rating !== rating
    ? { ...p, rating, updatedAt: Date.now() } : p))
}
