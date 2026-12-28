/**
 * Full backup export / import (.zip) for MarkRead:
 * Packs pages.json, highlights.json, reading.json, history.json, shelves.json, and all saved
 * articles / notes / PDFs / e-books under `pages/<id>.<ext>`.
 * Useful for local backup and lossless migration between Google Drive, 坚果云 (WebDAV), or different accounts.
 */
import { buildCleanHtml, parsePageHtml } from '../background/pageHtml'
import { BOOK_MIME, isFileEntry } from './books'
import { mergeHighlights, type HighlightsFile } from './highlightsMerge'
import { listHistory, mergeHistory, putHistory, type HistoryRecord } from './history'
import { articleIds, getArticle, putArticle } from './idb'
import type { SavedPageEntry } from './messages'
import { editPages, findSamePage, listPages, normalizePage } from './pages'
import { MIN_READ, mergeReading, type ReadingEntry, type ReadingFile } from './readingSync'
import { READ_POS_PREFIX, type ReadPos } from './readPos'
import { SHELVES_KEY, type EmptyShelves } from './shelves'
import { LOCAL_HL_PREFIX, TOMBSTONES_KEY, type HighlightRecord, type Tombstones } from './sync'
import { buildZip, readZip, type ZipEntryInput } from './zip'

const dec = new TextDecoder()

export interface BackupStats {
  pages: number
  files: number
  missingFiles: number
  highlights: number
  history: number
}

export interface ImportStats {
  pagesAdded: number
  pagesUpdated: number
  filesRestored: number
  highlightsMerged: number
  historyMerged: number
}

const stripLocalFlags = (p: SavedPageEntry): SavedPageEntry => {
  const { pending: _p, uploadError: _e, fileTrashed: _f, driveFileId: _d, ...rest } = p
  return rest as SavedPageEntry
}

const pageExt = (p: Pick<SavedPageEntry, 'kind' | 'format'>) =>
  p.kind === 'pdf' ? 'pdf' : p.kind === 'ebook' ? (p.format || 'epub') : 'html'

/** Export all MarkRead data into a standard .zip Blob. */
export async function exportBackup(opts: {
  /** Download remote articles not yet cached locally before packing. */
  includeRemote?: boolean
  downloadRemote?: (id: string) => Promise<{ ok: boolean; error?: string }>
  onProgress?: (status: string) => void
} = {}): Promise<{ blob: Blob; filename: string; stats: BackupStats }> {
  opts.onProgress?.('正在读取文章列表…')
  const pages = (await listPages()).filter((p) => !p.deleted)
  let local = await articleIds().catch(() => new Set<string>())

  if (opts.includeRemote) {
    const missing = pages.filter((p) => p.driveFileId && !local.has(p.id))
    const dl = opts.downloadRemote ?? ((id: string) => chrome.runtime.sendMessage({ type: 'PAGE_DOWNLOAD', id }).catch(() => ({ ok: false })) as Promise<{ ok: boolean; error?: string }>)
    for (let i = 0; i < missing.length; i++) {
      opts.onProgress?.(`正在从云端下载未缓存内容 ${i + 1}/${missing.length}…`)
      await dl(missing[i].id).catch(() => {})
    }
    if (missing.length) local = await articleIds().catch(() => new Set<string>())
  }

  const entries: ZipEntryInput[] = []
  let files = 0
  let missingFiles = 0

  for (let i = 0; i < pages.length; i++) {
    const p = pages[i]
    if (i % 10 === 0) opts.onProgress?.(`正在打包文章与文件 ${i + 1}/${pages.length}…`)
    const art = await getArticle(p.id).catch(() => undefined)
    if (!art) { missingFiles++; continue }
    const ext = pageExt(p)
    const path = `pages/${p.id}.${ext}`
    if (art.pdf) {
      entries.push({ name: path, data: new Uint8Array(await art.pdf.arrayBuffer()) })
      files++
    } else if (art.book) {
      entries.push({ name: path, data: new Uint8Array(await art.book.arrayBuffer()) })
      files++
    } else {
      entries.push({ name: path, data: buildCleanHtml(art) })
      files++
    }
  }

  opts.onProgress?.('正在打包高亮、阅读进度与查询记录…')
  const all = await chrome.storage.local.get(null)

  const marks: Record<string, HighlightRecord> = {}
  let highlightCount = 0
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(LOCAL_HL_PREFIX)) continue
    const rec = v as HighlightRecord
    marks[k.slice(LOCAL_HL_PREFIX.length)] = rec
    highlightCount += Object.keys(rec).length
  }
  const tombstones = (all[TOMBSTONES_KEY] as Tombstones | undefined) ?? {}
  const hlFile: HighlightsFile = { version: 1, marks, tombstones }

  const pos: Record<string, ReadingEntry> = {}
  const posPrefix = READ_POS_PREFIX + 'saved:'
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(posPrefix)) continue
    const r = v as ReadPos | undefined
    if (r && Number(r.ratio) > MIN_READ && Number(r.at) > 0) pos[k.slice(posPrefix.length)] = { ratio: Number(r.ratio), at: Number(r.at) }
  }
  const readingFile: ReadingFile = { version: 1, pos }

  const history = (await listHistory().catch(() => [])).filter((h) => !h.deleted)
  const shelves = (all[SHELVES_KEY] as EmptyShelves | undefined) ?? {}

  const exportedAt = new Date().toISOString()
  const stats: BackupStats = { pages: pages.length, files, missingFiles, highlights: highlightCount, history: history.length }
  entries.unshift(
    { name: 'manifest.json', data: JSON.stringify({ version: 1, exportedAt, stats }, null, 2) },
    { name: 'pages.json', data: JSON.stringify({ version: 1, records: pages.map(stripLocalFlags) }) },
    { name: 'highlights.json', data: JSON.stringify(hlFile) },
    { name: 'reading.json', data: JSON.stringify(readingFile) },
    { name: 'history.json', data: JSON.stringify({ version: 1, records: history }) },
    { name: 'shelves.json', data: JSON.stringify(shelves) },
  )

  opts.onProgress?.('正在生成压缩包…')
  const zipBytes = buildZip(entries)
  const blob = new Blob([zipBytes], { type: 'application/zip' })
  const day = exportedAt.slice(0, 10)
  return { blob, filename: `MarkRead-backup-${day}.zip`, stats }
}

function readJson<T>(files: Map<string, Uint8Array>, name: string): T | undefined {
  const bytes = files.get(name)
  if (!bytes) return undefined
  try { return JSON.parse(dec.decode(bytes)) as T } catch { return undefined }
}

/** Import and merge a MarkRead .zip backup into local storage; triggers cloud sync if connected. */
export async function importBackup(input: ArrayBuffer | Uint8Array, opts: {
  onProgress?: (status: string) => void
} = {}): Promise<ImportStats> {
  opts.onProgress?.('正在解析备份文件…')
  const files = await readZip(input)
  const pagesData = readJson<{ records?: unknown[] }>(files, 'pages.json')
  const hlData = readJson<Partial<HighlightsFile>>(files, 'highlights.json')
  const readingData = readJson<Partial<ReadingFile>>(files, 'reading.json')
  const historyData = readJson<{ records?: HistoryRecord[] }>(files, 'history.json')
  const shelvesData = readJson<EmptyShelves>(files, 'shelves.json')

  if (!pagesData && !hlData && !historyData && !readingData) {
    throw new Error('这不是有效的 MarkRead 备份文件（缺少 pages.json 等数据）')
  }

  let pagesAdded = 0
  let pagesUpdated = 0
  let filesRestored = 0
  const now = Date.now()
  const incomingPages = (pagesData?.records ?? []).map(normalizePage).filter((p): p is SavedPageEntry => !!p && !p.deleted)
  const restoredIds = new Set<string>()

  // 1. Restore article / note / PDF / e-book content into IndexedDB
  for (let i = 0; i < incomingPages.length; i++) {
    const p = incomingPages[i]
    if (i % 10 === 0) opts.onProgress?.(`正在导入文章与文件 ${i + 1}/${incomingPages.length}…`)
    const ext = pageExt(p)
    const raw = files.get(`pages/${p.id}.${ext}`)
    if (!raw) continue
    if (p.kind === 'pdf') {
      await putArticle({ id: p.id, title: p.title, url: p.url, siteName: p.siteName, byline: p.byline ?? '', content: '', savedAt: p.savedAt, pdf: new Blob([raw], { type: 'application/pdf' }) })
      restoredIds.add(p.id); filesRestored++
    } else if (p.kind === 'ebook') {
      const fmt = p.format || 'epub'
      await putArticle({ id: p.id, title: p.title, url: p.url, siteName: p.siteName, byline: p.byline ?? '', content: '', savedAt: p.savedAt, book: new Blob([raw], { type: BOOK_MIME[fmt] ?? 'application/octet-stream' }) })
      restoredIds.add(p.id); filesRestored++
    } else {
      const htmlText = dec.decode(raw)
      const parsed = parsePageHtml(htmlText)
      await putArticle({
        id: p.id,
        title: parsed?.title || p.title,
        url: parsed?.url || p.url,
        siteName: parsed?.siteName ?? p.siteName,
        byline: parsed?.byline ?? p.byline ?? '',
        content: parsed ? parsed.content : htmlText,
        savedAt: parsed?.savedAt || p.savedAt,
      })
      restoredIds.add(p.id); filesRestored++
    }
  }

  // 2. Merge page records (mark restored pages pending so they upload to the currently connected cloud)
  if (incomingPages.length) {
    await editPages((current) => {
      const byId = new Map(current.map((p) => [p.id, p]))
      for (const inc of incomingPages) {
        const clean = stripLocalFlags(inc)
        const existing = byId.get(inc.id) ?? (!isFileEntry(inc) && inc.url ? findSamePage([...byId.values()], inc.url) : undefined)
        const hasFile = restoredIds.has(inc.id)
        if (!existing || existing.deleted) {
          byId.set(inc.id, { ...clean, ...(hasFile ? { pending: true } : {}), updatedAt: Math.max(now, inc.updatedAt || 0) })
          pagesAdded++
        } else if ((inc.updatedAt || 0) > (existing.updatedAt || 0) || (hasFile && !existing.driveFileId)) {
          // If matched by URL under a different id, copy restored article under existing.id? Keep existing id when same id; otherwise replace with incoming id if deleted.
          const merged: SavedPageEntry = {
            ...existing,
            ...clean,
            id: existing.id,
            driveFileId: existing.driveFileId,
            ...(hasFile && existing.id === inc.id ? { pending: true } : {}),
            updatedAt: Math.max(now, inc.updatedAt || 0, existing.updatedAt || 0),
          }
          byId.set(existing.id, merged)
          pagesUpdated++
        }
      }
      return [...byId.values()].sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
    })
  }

  // 3. Merge highlights & tombstones
  let highlightsMerged = 0
  if (hlData?.marks || hlData?.tombstones) {
    opts.onProgress?.('正在合并高亮与笔记…')
    const all = await chrome.storage.local.get(null)
    const localMarks: Record<string, HighlightRecord> = {}
    for (const [k, v] of Object.entries(all)) if (k.startsWith(LOCAL_HL_PREFIX)) localMarks[k.slice(LOCAL_HL_PREFIX.length)] = v as HighlightRecord
    const localFull: HighlightsFile = { version: 1, marks: localMarks, tombstones: (all[TOMBSTONES_KEY] as Tombstones | undefined) ?? {} }
    const remoteFull: HighlightsFile = { version: 1, marks: hlData.marks ?? {}, tombstones: hlData.tombstones ?? {} }
    const merged = mergeHighlights(localFull, remoteFull)
    const writes: Record<string, unknown> = { [TOMBSTONES_KEY]: merged.tombstones }
    for (const [url, rec] of Object.entries(merged.marks)) {
      writes[LOCAL_HL_PREFIX + url] = rec
      highlightsMerged += Object.keys(rec).length
    }
    await chrome.storage.local.set(writes)
  }

  // 4. Merge reading positions
  if (readingData?.pos) {
    const posPrefix = READ_POS_PREFIX + 'saved:'
    const all = await chrome.storage.local.get(null)
    const localPos: Record<string, ReadingEntry> = {}
    for (const [k, v] of Object.entries(all)) {
      if (!k.startsWith(posPrefix)) continue
      const r = v as ReadPos | undefined
      if (r && Number(r.ratio) > MIN_READ && Number(r.at) > 0) localPos[k.slice(posPrefix.length)] = { ratio: Number(r.ratio), at: Number(r.at) }
    }
    const mergedPos = mergeReading(localPos, readingData.pos)
    const writes: Record<string, ReadPos> = {}
    for (const [id, e] of Object.entries(mergedPos)) {
      if (e.ratio > MIN_READ) writes[posPrefix + id] = { ratio: e.ratio, at: e.at }
    }
    if (Object.keys(writes).length) await chrome.storage.local.set(writes)
  }

  // 5. Merge lookup history
  let historyMerged = 0
  if (historyData?.records?.length) {
    opts.onProgress?.('正在合并查询记录…')
    const merged = mergeHistory(await listHistory().catch(() => []), historyData.records)
    await putHistory(merged)
    historyMerged = historyData.records.length
  }

  // 6. Merge empty shelves
  if (shelvesData && (shelvesData.star?.length || shelvesData.archive?.length)) {
    const cur = ((await chrome.storage.local.get(SHELVES_KEY))[SHELVES_KEY] ?? {}) as EmptyShelves
    const next: EmptyShelves = {
      star: [...new Set([...(cur.star ?? []), ...(shelvesData.star ?? [])])],
      archive: [...new Set([...(cur.archive ?? []), ...(shelvesData.archive ?? [])])],
    }
    await chrome.storage.local.set({ [SHELVES_KEY]: next })
  }

  void chrome.runtime?.sendMessage?.({ type: 'DRIVE_SYNC_NOW' })?.catch?.(() => {})
  return { pagesAdded, pagesUpdated, filesRestored, highlightsMerged, historyMerged }
}
