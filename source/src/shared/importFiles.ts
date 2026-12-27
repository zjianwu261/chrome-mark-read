import { BOOK_ACCEPT, BOOK_MIME, bookFormat, isFileEntry } from './books'
import { fileExcerpt } from './fileExcerpt'
import { putArticle } from './idb'
import type { SavedPageEntry } from './messages'
import { editPages, listPages } from './pages'
import { tagNew } from './tagQueue'

/** `accept` for the file picker. */
export const IMPORT_ACCEPT = `application/pdf,.pdf,${BOOK_ACCEPT}`

export interface ImportResult {
  /** What happened, for the user. */
  message: string
  failed: boolean
  /** The last file's record (the existing one when it had been imported before). */
  lastId?: string
}

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)

/**
 * Local PDFs and e-books into 稍后阅读: the file itself goes into IndexedDB (read by the PDF / e-book reader) and
 * is uploaded to Drive as is by the next sync. The same file (name + size) is not added twice.
 */
export async function importFiles(files: FileList | File[], tags?: string[], onProgress?: (text: string) => void): Promise<ImportResult> {
  const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name))
  if (!list.length) return { message: '只能导入 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）。', failed: true }
  const existing: Pick<SavedPageEntry, 'id' | 'title' | 'size'>[] = (await listPages()).filter((p) => isFileEntry(p) && !p.deleted)
  const skipped: string[] = []
  const errors: string[] = []
  const added: string[] = []
  let lastId: string | undefined
  for (const [i, f] of list.entries()) {
    onProgress?.(`正在导入 ${i + 1}/${list.length}：${f.name}`)
    const format = isPdf(f) ? undefined : bookFormat(f.name)
    const title = f.name.replace(/\.[a-z0-9]+$/i, '') || (format ? '电子书' : 'PDF')
    const dup = existing.find((p) => p.title === title && p.size === f.size)
    if (dup) { skipped.push(f.name); lastId = dup.id; continue }
    try {
      const id = crypto.randomUUID()
      const savedAt = new Date().toISOString()
      const siteName = format ? '电子书' : '本地 PDF'
      const file = new Blob([f], { type: format ? BOOK_MIME[format] : 'application/pdf' })
      const stored = format ? { book: file } : { pdf: file }
      const excerpt = await fileExcerpt(stored, format)
      await putArticle({ id, title, url: '', siteName, byline: '', content: '', savedAt, ...stored, ...(excerpt ? { excerpt } : {}) })
      await editPages((l) => [{ id, title, url: '', siteName, savedAt, size: f.size, pending: true, ...(format ? { kind: 'ebook', format } : { kind: 'pdf' }), ...(tags?.length ? { tags } : {}), updatedAt: Date.now() }, ...l])
      existing.push({ id, title, size: f.size })
      lastId = id
      added.push(id)
    } catch (e) {
      errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`)
    }
  }
  await tagNew(added, { add: true })
  if (added.length) void chrome.runtime.sendMessage({ type: 'DRIVE_SYNC_NOW' }).catch(() => {})
  const message = [
    added.length ? `已导入 ${added.length} 个文件。` : '',
    skipped.length ? `${skipped.length === 1 ? `「${skipped[0]}」` : `${skipped.length} 个文件`}之前已经导入过，没有重复添加。` : '',
    ...errors,
  ].filter(Boolean).join('')
  return { message, failed: errors.length > 0, lastId }
}
