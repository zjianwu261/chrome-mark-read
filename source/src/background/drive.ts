/**
 * Google Drive sync (drive.file scope: only files this extension created).
 *
 * My Drive/MarkRead/
 *   history-YYYY-MM.json   {version:1, records:[HistoryRecord]}   (monthly, by record time)
 *   highlights.json        {version:1, marks:{url:{id:mark}}, tombstones:{url:{id:deletedAt}}}
 *
 * Every file is synced the same way: download -> merge with local -> write local ->
 * upload only if the merge differs from what Drive had. Merging is per record / per mark
 * (newest updatedAt wins; a newer deletion wins), so concurrent edits converge on the
 * next sync even though the file itself is last-writer-wins.
 */
import { BOOK_MIME } from '../shared/books'
import { listHistory, mergeHistory, mergeRecords, putHistory, sameHistoryRecord, type HistoryRecord } from '../shared/history'
import { getArticle, deleteArticle, putArticle } from '../shared/idb'
import type { SavedPageEntry } from '../shared/messages'
import { editPages, listPages, migratePages, normalizeUrl, savedUrlSet } from '../shared/pages'
import { INBOX_FILE, mergeInbox, type InboxFile, type InboxItem } from '../shared/inbox'
import { RL_IMPORT_KEY, type ImportJob } from '../shared/importJobs'
import { enqueueImport, enqueueRefetch } from './readingListImport'
import { buildCleanHtml, parsePageHtml, sanitizeFilename } from './pageHtml'
import { LOCAL_HL_PREFIX, TOMBSTONES_KEY, type HighlightRecord, type Tombstones } from '../shared/sync'
import { mergeHighlights, stable, type HighlightsFile } from '../shared/highlightsMerge'
import { MIN_READ, READING_FILE, mergeReading, sameReading, type ReadingEntry, type ReadingFile } from '../shared/readingSync'
import { READ_POS_PREFIX, type ReadPos } from '../shared/readPos'
export { mergeHighlights, mergeMark, type HighlightsFile } from '../shared/highlightsMerge'

const FOLDER = 'MarkRead'
const STATE_KEY = 'driveState'
const TEST_KEY = '__driveTest'
const FOLDER_MIME = 'application/vnd.google-apps.folder'

export interface DriveState {
  connected: boolean
  /** Human-readable Chinese status line. */
  status: string
  syncing?: boolean
  lastSync?: string
  lastError?: string
}

/** Tests: storage.local `__driveTest` = {base, token, debounceMs?} points the sync at a fake Drive. */
interface DriveTest { base: string; token: string; debounceMs?: number; resumableAt?: number }

class NeedAuth extends Error {}

const getTest = async () => (await chrome.storage.local.get(TEST_KEY))[TEST_KEY] as DriveTest | undefined

export async function getDriveState(): Promise<DriveState> {
  const s = (await chrome.storage.local.get(STATE_KEY))[STATE_KEY] as DriveState | undefined
  return s ?? { connected: false, status: '未连接' }
}

async function setState(patch: Partial<DriveState>) {
  await chrome.storage.local.set({ [STATE_KEY]: { ...(await getDriveState()), ...patch } })
}

async function token(interactive: boolean): Promise<string> {
  const test = await getTest()
  if (test) return test.token
  const res = await chrome.identity.getAuthToken({ interactive }) as unknown as string | { token?: string } | undefined
  const t = typeof res === 'string' ? res : res?.token
  if (!t) throw new NeedAuth('没有可用的 Google 授权')
  return t
}

/** Authorised fetch against the Drive API; one silent retry with a fresh token on 401. */
async function api(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const test = await getTest()
  const base = test?.base ?? 'https://www.googleapis.com'
  const t = await token(false)
  const res = await fetch(base + path, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${t}` } })
  if (res.status === 401) {
    if (test || !retry) throw new NeedAuth('授权已失效')
    await chrome.identity.removeCachedAuthToken({ token: t })
    return api(path, init, false)
  }
  if (!res.ok) throw new Error(`Drive 请求失败（${res.status}）`)
  return res
}

interface DriveFile { id: string; name: string }


async function list(q: string): Promise<DriveFile[]> {
  const res = await api(`/drive/v3/files?spaces=drive&fields=${encodeURIComponent('files(id,name)')}&q=${encodeURIComponent(q)}`)
  return ((await res.json()).files ?? []) as DriveFile[]
}

/** Folder by name + appProperties marker (drive.file only sees folders this extension made); created when missing. */
async function ensureFolder(name: string, marker: string, parent?: string): Promise<string> {
  const inParent = parent ? ` and '${parent}' in parents` : ''
  const found = await list(`mimeType='${FOLDER_MIME}' and trashed=false${inParent} and appProperties has { key='instaexplain' and value='${marker}' }`)
  if (found[0]) return found[0].id
  const res = await api('/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name, mimeType: FOLDER_MIME, appProperties: { instaexplain: marker }, ...(parent ? { parents: [parent] } : {}) }),
  })
  return (await res.json()).id
}

async function download<T>(id: string): Promise<T | undefined> {
  try { return JSON.parse(await downloadText(id)) as T } catch { return undefined }
}

const downloadText = async (id: string) => (await api(`/drive/v3/files/${id}?alt=media`)).text()

/**
 * Create or update a file. New files use a multipart upload, or a resumable one when the
 * content is large (> 5 MB); updates are media uploads. Returns the file id.
 */
async function upload(parent: string, existing: DriveFile | undefined, name: string, content: unknown, mime = 'application/json'): Promise<string> {
  const body: string | Blob = content instanceof Blob || typeof content === 'string' ? content : JSON.stringify(content)
  const bodySize = typeof body === 'string' ? new TextEncoder().encode(body).length : body.size
  if (existing) {
    await api(`/upload/drive/v3/files/${existing.id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': mime }, body })
    return existing.id
  }
  const meta = JSON.stringify({ name, parents: [parent], mimeType: mime })
  const limit = (await getTest())?.resumableAt ?? 5 * 1024 * 1024
  if (bodySize > limit) {
    const start = await api('/upload/drive/v3/files?uploadType=resumable', { method: 'POST', headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': mime }, body: meta })
    const location = start.headers.get('Location')
    if (!location) throw new Error('Drive 没有返回上传地址')
    const t = await token(false)
    const res = await fetch(location, { method: 'PUT', headers: { 'Content-Type': mime, Authorization: `Bearer ${t}` }, body })
    if (!res.ok) throw new Error(`Drive 上传失败（${res.status}）`)
    return (await res.json()).id
  }
  const boundary = 'ie' + crypto.randomUUID().replace(/-/g, '')
  const res = await api('/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST',
    headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: new Blob([`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${mime}\r\n\r\n`, body, `\r\n--${boundary}--`]),
  })
  return (await res.json()).id
}

async function trashFile(id: string) {
  try {
    await api(`/drive/v3/files/${id}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) })
  } catch (e) {
    if (!(e instanceof Error && /\(404\)/.test(e.message))) throw e
  }
}

// ---- merging ----------------------------------------------------------------

async function readLocalHighlights(): Promise<HighlightsFile> {
  const all = await chrome.storage.local.get(null)
  const marks: Record<string, HighlightRecord> = {}
  for (const [k, v] of Object.entries(all)) if (k.startsWith(LOCAL_HL_PREFIX)) marks[k.slice(LOCAL_HL_PREFIX.length)] = v as HighlightRecord
  return { version: 1, marks, tombstones: (all[TOMBSTONES_KEY] as Tombstones | undefined) ?? {} }
}

async function writeLocalHighlights(local: HighlightsFile, merged: HighlightsFile) {
  for (const url of new Set([...Object.keys(local.marks), ...Object.keys(merged.marks)])) {
    if (stable(local.marks[url] ?? {}) === stable(merged.marks[url] ?? {})) continue
    const key = LOCAL_HL_PREFIX + url
    if (merged.marks[url]) await chrome.storage.local.set({ [key]: merged.marks[url] })
    else await chrome.storage.local.remove(key)
  }
  if (stable(local.tombstones) !== stable(merged.tombstones)) await chrome.storage.local.set({ [TOMBSTONES_KEY]: merged.tombstones })
}

// ---- one sync run -----------------------------------------------------------

const monthOf = (r: HistoryRecord) => r.at.slice(0, 7)
const HISTORY_FILE = /^history-(\d{4}-\d{2})\.json$/

/** Fields of a page record that are shared between devices (pending / error flags stay local). */
const shared = (p: SavedPageEntry): SavedPageEntry => {
  const { pending: _p, uploadError: _e, fileTrashed: _f, ...rest } = p
  return rest as SavedPageEntry
}

/** Upload pages waiting for Drive, then merge the page index (pages.json) with the other devices. Returns the first upload error. */
async function syncPages(root: string, files: DriveFile[]): Promise<string | undefined> {
  await migratePages()
  const pagesFolder = await ensureFolder('pages', 'pages', root)
  let firstError: string | undefined

  for (const rec of await listPages()) {
    if (!rec.pending || rec.deleted) continue
    try {
      const art = await getArticle(rec.id)
      if (!art) { await editPages((l) => l.map((p) => p.id === rec.id ? { ...p, pending: false } : p)); continue }
      const day = art.savedAt.slice(0, 10)
      let fileId: string
      let size: number
      // Saved again: overwrite its Drive file (a new one if that file is gone).
      const put = async (name: string, body: string | Blob, mime: string) => {
        if (rec.driveFileId) {
          try { return await upload(pagesFolder, { id: rec.driveFileId } as DriveFile, name, body, mime) } catch (e) { if (e instanceof NeedAuth) throw e }
        }
        return upload(pagesFolder, undefined, name, body, mime)
      }
      if (art.pdf) {
        fileId = await put(`${day}_${sanitizeFilename(art.title)}.pdf`, art.pdf, 'application/pdf')
        size = art.pdf.size
      } else if (art.book) {
        const format = rec.format ?? 'epub'
        fileId = await put(`${day}_${sanitizeFilename(art.title)}.${format}`, art.book, BOOK_MIME[format] ?? 'application/octet-stream')
        size = art.book.size
      } else {
        const html = buildCleanHtml(art)
        fileId = await put(`${day}_${sanitizeFilename(art.title)}.html`, html, 'text/html')
        size = new TextEncoder().encode(html).length
      }
      await editPages((l) => l.map((p) => p.id === rec.id ? { ...p, driveFileId: fileId, pending: false, uploadError: undefined, size, updatedAt: Date.now() } : p))
    } catch (e) {
      if (e instanceof NeedAuth) throw e
      const msg = e instanceof Error ? e.message : String(e)
      firstError ??= msg
      await editPages((l) => l.map((p) => p.id === rec.id ? { ...p, uploadError: msg } : p))
    }
  }

  const file = files.find((f) => f.name === 'pages.json')
  const remote = file ? (await download<{ records?: SavedPageEntry[] }>(file.id))?.records ?? [] : []
  const local = await listPages()
  // records still waiting for upload are not shared yet
  let merged = mergeRecords(local.filter((p) => !p.pending), remote)
  // a url-only stub (from the old synced links) is superseded by a real record of the same page
  const real = new Set(merged.filter((p) => !p.id.startsWith('sv:') && !p.deleted).map((p) => p.url))
  merged = merged.map((p) => p.id.startsWith('sv:') && !p.deleted && !p.driveFileId && real.has(p.url) ? { ...p, deleted: true, updatedAt: Date.now() } : p)

  for (const rec of merged) {
    if (!rec.deleted) continue
    const mine = local.find((p) => p.id === rec.id)
    if (rec.driveFileId && !mine?.fileTrashed) {
      try { await trashFile(rec.driveFileId); rec.fileTrashed = true } catch (e) { if (e instanceof NeedAuth) throw e; firstError ??= e instanceof Error ? e.message : String(e) }
    } else if (mine?.fileTrashed) rec.fileTrashed = true
    await deleteArticle(rec.id).catch(() => {})
  }

  const remoteById = new Map(remote.map((r) => [r.id, r]))
  const sameAsRemote = (r: SavedPageEntry) => { const x = remoteById.get(r.id); return !!x && x.updatedAt === r.updatedAt && !!x.deleted === !!r.deleted && x.driveFileId === r.driveFileId }
  if (merged.some((r) => !sameAsRemote(r))) {
    await upload(root, file, 'pages.json', { version: 1, records: merged.map(shared) })
  }
  await editPages((list) => {
    const byId = new Map(list.map((p) => [p.id, p]))
    for (const r of merged) {
      const cur = byId.get(r.id)
      if (!cur) byId.set(r.id, r)
      else if (!cur.pending && r.updatedAt >= cur.updatedAt) byId.set(r.id, { ...cur, ...r, folder: r.folder, archived: r.archived }) // never overwrite a newer local edit; folder: absent in JSON = 未分类
    }
    return [...byId.values()].sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  })
  return firstError
}

/**
 * Links queued on the phone (inbox.json): save them through the Reading List import queue and
 * report each one's outcome back (the phone shows 等待中 / 已保存 / 失败).
 */
async function syncInbox(root: string, file: DriveFile | undefined) {
  if (!file) return
  const remote = (await download<Partial<InboxFile>>(file.id))?.items ?? []
  const saved = await savedUrlSet()
  const jobsRaw = (await chrome.storage.local.get(RL_IMPORT_KEY))[RL_IMPORT_KEY]
  const jobs: ImportJob[] = Array.isArray(jobsRaw) ? jobsRaw : []
  const now = Date.now()
  const queue: { url: string; title: string }[] = []
  const refetch: { url: string; title: string; pageId: string }[] = []
  const records = await listPages()
  const mine = remote.map((it): InboxItem => {
    if (it.removed || it.state === 'done') return it
    if (it.refetch) {
      const rec = records.find((p) => p.id === it.refetch)
      if (!rec || rec.deleted) return { ...it, state: 'failed', error: '电脑上找不到这篇文章', updatedAt: now }
      const job = jobs.find((j) => j.refetch === it.refetch)
      if (it.state === 'saving') {
        if (job?.state === 'failed') return { ...it, state: 'failed', error: job.error, updatedAt: now }
        // Done: the record was rewritten after we started (the finished job may already be gone from the queue).
        if (job?.state === 'done' || (!job && rec.updatedAt > it.updatedAt && !rec.pending)) return { ...it, state: 'done', error: undefined, updatedAt: now }
        if (job) return it
      }
      if (it.state === 'failed') return it
      refetch.push({ url: rec.url, title: rec.title, pageId: rec.id })
      return { ...it, state: 'saving', error: undefined, updatedAt: now }
    }
    const key = normalizeUrl(it.url)
    if (saved.has(key)) return { ...it, state: 'done', error: undefined, updatedAt: now }
    const job = jobs.find((j) => normalizeUrl(j.url) === key)
    if (it.state === 'saving' && job?.state === 'failed') return { ...it, state: 'failed', error: job.error, updatedAt: now }
    if (it.state === 'failed') return it // the phone retries by setting it back to waiting
    if (it.state === 'saving' && (job?.state === 'waiting' || job?.state === 'working')) return it
    queue.push({ url: it.url, title: it.title ?? '' })
    return { ...it, state: 'saving', error: undefined, updatedAt: now }
  })
  if (queue.length) await enqueueImport(queue)
  if (refetch.length) await enqueueRefetch(refetch)
  if (stable(mine) === stable(remote)) return
  // Re-read right before writing so an item added on the phone meanwhile isn't lost.
  const fresh = (await download<Partial<InboxFile>>(file.id))?.items ?? []
  await upload(root, file, INBOX_FILE, { version: 1, items: mergeInbox(mine, fresh) } satisfies InboxFile)
}

async function runSync() {
  const root = await ensureFolder(FOLDER, 'root')
  const files = await list(`'${root}' in parents and trashed=false`)
  const byName = new Map(files.map((f) => [f.name, f]))
  const pageError = await syncPages(root, files)
  const folder = root
  await syncInbox(root, byName.get(INBOX_FILE))

  // history: one file per month
  const local = await listHistory()
  const months = new Set(local.map(monthOf))
  for (const f of files) { const m = HISTORY_FILE.exec(f.name)?.[1]; if (m) months.add(m) }
  for (const month of months) {
    const name = `history-${month}.json`
    const file = byName.get(name)
    const remote = file ? (await download<{ records?: HistoryRecord[] }>(file.id))?.records ?? [] : []
    const mine = local.filter((r) => monthOf(r) === month)
    const merged = mergeHistory(mine, remote)
    const mineById = new Map(mine.map((r) => [r.id, r]))
    const remoteById = new Map(remote.map((r) => [r.id, r]))
    const newer = merged.filter((r) => !sameHistoryRecord(r, mineById.get(r.id)))
    if (newer.length) await putHistory(newer)
    if (merged.some((r) => !sameHistoryRecord(r, remoteById.get(r.id)))) await upload(folder, file, name, { version: 1, records: merged })
  }

  // highlights: one file
  const hlFile = byName.get('highlights.json')
  const remoteHl = hlFile ? await download<Partial<HighlightsFile>>(hlFile.id) : undefined
  const mineHl = await readLocalHighlights()
  const remoteFull: HighlightsFile = { version: 1, marks: remoteHl?.marks ?? {}, tombstones: remoteHl?.tombstones ?? {} }
  const mergedHl = mergeHighlights(mineHl, remoteFull)
  await writeLocalHighlights(mineHl, mergedHl)
  const hasAny = Object.keys(mergedHl.marks).length || Object.keys(mergedHl.tombstones).length
  if (hasAny && stable(mergedHl) !== stable(remoteFull)) await upload(folder, hlFile, 'highlights.json', mergedHl)
  await syncReading(folder, byName.get(READING_FILE))
  if (pageError) throw new Error(`有正文上传失败：${pageError}`)
}

/** Reading progress of saved articles (readPos:saved:<id>) <-> reading.json, shared with the phone. */
async function syncReading(root: string, file: DriveFile | undefined) {
  const prefix = READ_POS_PREFIX + 'saved:'
  const all = await chrome.storage.local.get(null)
  const mine: Record<string, ReadingEntry> = {}
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(prefix)) continue
    const p = v as ReadPos | undefined
    if (p && Number(p.ratio) > MIN_READ && Number(p.at) > 0) mine[k.slice(prefix.length)] = { ratio: Number(p.ratio), at: Number(p.at) }
  }
  const remote = file ? (await download<Partial<ReadingFile>>(file.id))?.pos ?? {} : {}
  const merged = mergeReading(mine, remote)
  const newer: Record<string, ReadPos> = {}
  for (const [id, e] of Object.entries(merged)) {
    const cur = all[prefix + id] as ReadPos | undefined
    if (!cur || !(Number(cur.ratio) > MIN_READ) || (Number(cur.at) || 0) < e.at) newer[prefix + id] = { ratio: e.ratio, at: e.at }
  }
  if (Object.keys(newer).length) await chrome.storage.local.set(newer)
  if (Object.keys(merged).length && !sameReading(merged, remote)) await upload(root, file, READING_FILE, { version: 1, pos: merged } satisfies ReadingFile)
}

/**
 * Cheap check (one small request) whether the phone queued a link since we last looked; if so, sync now
 * instead of waiting for the 15-minute sync.
 */
export async function pollInbox(): Promise<void> {
  if (running || !(await getDriveState()).connected) return
  try {
    const res = await api(`/drive/v3/files?spaces=drive&fields=${encodeURIComponent('files(modifiedTime)')}&q=${encodeURIComponent(`name='${INBOX_FILE}' and trashed=false`)}`)
    const stamp = (((await res.json()).files ?? []) as { modifiedTime?: string }[]).map((f) => f.modifiedTime).join()
    const key = 'inboxSeen'
    if (!stamp || (await chrome.storage.local.get(key))[key] === stamp) return
    await chrome.storage.local.set({ [key]: stamp })
    void syncNow()
  } catch { /* offline / signed out: the regular sync reports problems */ }
}

let running: Promise<DriveState> | undefined
let timer: ReturnType<typeof setTimeout> | undefined

/** Sync now. Never throws: problems end up in the status line. Does nothing unless connected. */
export function syncNow(): Promise<DriveState> {
  running ??= (async () => {
    try {
      const state = await getDriveState()
      if (!state.connected) return state
      await setState({ syncing: true, status: '同步中…' })
      await runSync()
      await setState({ syncing: false, status: '已连接', lastSync: new Date().toISOString(), lastError: undefined })
    } catch (e) {
      if (e instanceof NeedAuth) await setState({ syncing: false, status: '需要重新连接', lastError: '授权已失效或被撤销，请在设置里重新连接。' })
      else await setState({ syncing: false, status: '同步出错', lastError: e instanceof Error ? e.message : String(e) })
    }
    return getDriveState()
  })().finally(() => { running = undefined })
  return running
}

/** Local data changed: sync soon (debounced), but only if connected. */
export async function scheduleSync() {
  if (running || !(await getDriveState()).connected) return
  clearTimeout(timer)
  timer = setTimeout(() => void syncNow(), (await getTest())?.debounceMs ?? 20_000)
}

/** User action (settings page). Shows Google's consent window the first time. */
export async function connect(): Promise<DriveState> {
  try {
    await token(true)
    await setState({ connected: true, status: '已连接', lastError: undefined })
  } catch (e) {
    await setState({ connected: false, status: '未连接', lastError: e instanceof NeedAuth || (e instanceof Error && /cancel|did not approve|not signed/i.test(e.message)) ? '没有完成授权。' : `连接失败：${e instanceof Error ? e.message : String(e)}` })
    return getDriveState()
  }
  return syncNow()
}

export async function disconnect(): Promise<DriveState> {
  try {
    if (!(await getTest())) {
      const res = await chrome.identity.getAuthToken({ interactive: false }) as unknown as string | { token?: string } | undefined
      const t = typeof res === 'string' ? res : res?.token
      if (t) {
        await chrome.identity.removeCachedAuthToken({ token: t })
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t)}`, { method: 'POST' }).catch(() => {})
      }
    }
  } catch { /* nothing cached */ }
  await chrome.storage.local.set({ [STATE_KEY]: { connected: false, status: '未连接' } satisfies DriveState })
  return getDriveState()
}

/** Reader: get a saved page that exists only on Drive (saved on another device) into the local cache. */
export async function downloadPage(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const rec = (await listPages()).find((p) => p.id === id)
    if (!rec?.driveFileId) return { ok: false, error: 'Drive 上没有这篇的文件' }
    if (!(await getDriveState()).connected) return { ok: false, error: '未连接 Google Drive' }
    if (rec.kind === 'pdf') {
      const pdf = await (await api(`/drive/v3/files/${rec.driveFileId}?alt=media`)).blob()
      await putArticle({ id, title: rec.title, url: rec.url, siteName: rec.siteName, byline: '', content: '', savedAt: rec.savedAt, pdf: new Blob([pdf], { type: 'application/pdf' }) })
      return { ok: true }
    }
    if (rec.kind === 'ebook') {
      const book = await (await api(`/drive/v3/files/${rec.driveFileId}?alt=media`)).blob()
      await putArticle({ id, title: rec.title, url: rec.url, siteName: rec.siteName, byline: '', content: '', savedAt: rec.savedAt, book })
      return { ok: true }
    }
    const parsed = parsePageHtml(await downloadText(rec.driveFileId))
    if (!parsed) return { ok: false, error: '无法解析 Drive 上的文件' }
    await putArticle({ id, title: parsed.title, url: parsed.url, siteName: parsed.siteName, byline: parsed.byline, content: parsed.content, savedAt: parsed.savedAt })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
