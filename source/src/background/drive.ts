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
import { GOOGLE_CLIENT_ID } from '../pwa/config'
import { BOOK_MIME } from '../shared/books'
import { listHistory, mergeHistory, mergeRecords, putHistory, sameHistoryRecord, type HistoryRecord } from '../shared/history'
import { ARTICLES, HISTORY, clearStore, getArticle, deleteArticle, putArticle } from '../shared/idb'
import { SAVED_PAGES_KEY, type SavedPageEntry } from '../shared/messages'
import { PAGES_REV_KEY, editPages, listPages, migratePages, normalizeUrl, savedUrlSet } from '../shared/pages'
import { INBOX_FILE, mergeInbox, type InboxFile, type InboxItem } from '../shared/inbox'
import { RL_IMPORT_KEY, type ImportJob } from '../shared/importJobs'
import { enqueueImport, enqueueRefetch } from './linkQueue'
import { buildCleanHtml, parsePageHtml, sanitizeFilename } from './pageHtml'
import { LOCAL_HL_PREFIX, TOMBSTONES_KEY, withHighlightSyncPaused, withMarksLock, type HighlightRecord, type Tombstones } from '../shared/sync'
import { mergeHighlights, stable, type HighlightsFile } from '../shared/highlightsMerge'
import { MIN_READ, READING_FILE, mergeReading, sameReading, type ReadingEntry, type ReadingFile } from '../shared/readingSync'
import { READ_POS_PREFIX, type ReadPos } from '../shared/readPos'
import { SHELVES_KEY } from '../shared/shelves'
import { TAG_QUEUE_KEY } from '../shared/tagQueue'
import { WebDavAuthError, WebDavClient, davIdOf, davPathOf, isDavFile, isGoogleDriveFile, normalizeDavBase, type WebDavConfig } from '../shared/webdav'
export { mergeHighlights, mergeMark, type HighlightsFile } from '../shared/highlightsMerge'

const FOLDER = 'MarkRead'
const STATE_KEY = 'driveState'
const TEST_KEY = '__driveTest'
const WEB_TOKEN_KEY = 'driveWebToken'
export const CUSTOM_CLIENT_ID_KEY = 'driveClientId'
export const WEBDAV_CONFIG_KEY = 'webdavConfig'
export const LAST_ACCOUNT_KEY = 'lastCloudAccount'
const DRIVE_SCOPE = 'https://www.googleapis.com/auth/drive.file'
const FOLDER_MIME = 'application/vnd.google-apps.folder'

export type CloudProvider = 'google' | 'webdav'
export const providerLabel = (p?: CloudProvider) => p === 'webdav' ? '坚果云' : 'Google Drive'

export interface DriveState {
  connected: boolean
  /** Connected cloud provider (defaults to 'google' for older stored state). */
  provider?: CloudProvider
  /** Human-readable Chinese status line. */
  status: string
  syncing?: boolean
  lastSync?: string
  lastError?: string
  /** Connected account (Google email or WebDAV username). */
  email?: string
  /** 'chrome' = chrome.identity.getAuthToken, 'web' = launchWebAuthFlow (Edge/Brave/other Google accounts/custom Client ID). */
  authMode?: 'chrome' | 'web'
}

export const getWebDavConfig = async (): Promise<WebDavConfig | undefined> => {
  const raw = (await chrome.storage.local.get(WEBDAV_CONFIG_KEY))[WEBDAV_CONFIG_KEY] as Partial<WebDavConfig> | undefined
  if (!raw?.url || !raw?.username) return undefined
  return { url: normalizeDavBase(raw.url), username: raw.username.trim(), password: String(raw.password ?? ''), folder: raw.folder?.trim() || FOLDER }
}

/** Tests: storage.local `__driveTest` = {base, token, debounceMs?} points the sync at a fake Drive. */
interface DriveTest { base: string; token: string; debounceMs?: number; resumableAt?: number }
interface WebToken { access: string; exp: number }

class NeedAuth extends Error {}
class HttpError extends Error { constructor(readonly status: number) { super(`Drive 请求失败（${status}）`) } }

const getTest = async () => (await chrome.storage.local.get(TEST_KEY))[TEST_KEY] as DriveTest | undefined
export const getCustomClientId = async () => String((await chrome.storage.local.get(CUSTOM_CLIENT_ID_KEY))[CUSTOM_CLIENT_ID_KEY] ?? '').trim()

export async function getDriveState(): Promise<DriveState> {
  const s = (await chrome.storage.local.get(STATE_KEY))[STATE_KEY] as DriveState | undefined
  return s ?? { connected: false, status: '未连接' }
}

async function setState(patch: Partial<DriveState>) {
  await chrome.storage.local.set({ [STATE_KEY]: { ...(await getDriveState()), ...patch } })
}

async function readWebToken(): Promise<WebToken | undefined> {
  const t = (await chrome.storage.local.get(WEB_TOKEN_KEY))[WEB_TOKEN_KEY] as Partial<WebToken> | undefined
  return t?.access && typeof t.exp === 'number' && t.exp > Date.now() + 60_000 ? { access: t.access, exp: t.exp } : undefined
}

/** OAuth2 implicit flow in a popup (works in Chrome, Edge, Brave, Arc, for any Google account or a custom Client ID). */
async function webAuth(interactive: boolean, opts: { loginHint?: string; selectAccount?: boolean } = {}): Promise<string> {
  const clientId = (await getCustomClientId()) || GOOGLE_CLIENT_ID
  if (!clientId) throw new Error('没有可用的 Google OAuth Client ID')
  const redirectUri = chrome.identity.getRedirectURL()
  const state = crypto.randomUUID()
  const q = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'token',
    scope: DRIVE_SCOPE,
    include_granted_scopes: 'true',
    state,
    ...(interactive
      ? (opts.selectAccount ? { prompt: 'select_account' } : {})
      : { prompt: 'none', ...(opts.loginHint ? { login_hint: opts.loginHint } : {}) }),
  })
  const back = await chrome.identity.launchWebAuthFlow({ url: `https://accounts.google.com/o/oauth2/v2/auth?${q}`, interactive })
  if (!back) throw new NeedAuth('没有完成授权')
  const hash = back.includes('#') ? back.slice(back.indexOf('#') + 1) : ''
  const p = new URLSearchParams(hash)
  if (p.get('state') !== state) throw new Error('登录返回的数据不匹配，请重试')
  const err = p.get('error')
  if (err) {
    if (err === 'access_denied') throw new NeedAuth('Google 拒绝了授权：如果是「此应用未通过验证 / 正在测试」，需开发者在 Google Cloud 发布应用或把你的邮箱加入测试用户；也可在设置「高级」填入自己的 Google Client ID，或改用坚果云同步。')
    if (/cancel|interaction_required|login_required|consent_required/i.test(err)) throw new NeedAuth('没有完成授权')
    throw new Error(`Google 授权失败：${err}`)
  }
  const access = p.get('access_token')
  if (!access) throw new NeedAuth('没有拿到 Google 授权')
  const exp = Date.now() + Number(p.get('expires_in') ?? 3600) * 1000
  await chrome.storage.local.set({ [WEB_TOKEN_KEY]: { access, exp } satisfies WebToken })
  return access
}

async function chromeToken(interactive: boolean): Promise<string> {
  const res = await chrome.identity.getAuthToken({ interactive }) as unknown as string | { token?: string } | undefined
  const t = typeof res === 'string' ? res : res?.token
  if (!t) throw new NeedAuth('没有可用的 Google 授权')
  return t
}

async function effectiveMode(): Promise<'chrome' | 'web'> {
  if (await getCustomClientId()) return 'web'
  return (await getDriveState()).authMode ?? 'chrome'
}

async function token(interactive: boolean, mode?: 'chrome' | 'web'): Promise<{ access: string; mode: 'chrome' | 'web' }> {
  const test = await getTest()
  if (test) return { access: test.token, mode: 'chrome' }
  const use = mode ?? await effectiveMode()
  if (use === 'web') {
    if (!interactive) {
      const cached = await readWebToken()
      if (cached) return { access: cached.access, mode: 'web' }
    }
    const hint = (await getDriveState()).email
    return { access: await webAuth(interactive, { loginHint: hint, selectAccount: interactive }), mode: 'web' }
  }
  return { access: await chromeToken(interactive), mode: 'chrome' }
}

/** Authorised fetch against the Drive API; one silent retry with a fresh token on 401. */
async function api(path: string, init: RequestInit = {}, retry = true): Promise<Response> {
  const test = await getTest()
  const base = test?.base ?? 'https://www.googleapis.com'
  const { access: t, mode } = await token(false)
  const res = await fetch(base + path, { ...init, headers: { ...(init.headers as Record<string, string>), Authorization: `Bearer ${t}` } })
  if (res.status === 401) {
    if (test || !retry) throw new NeedAuth('授权已失效')
    if (mode === 'web') await chrome.storage.local.remove(WEB_TOKEN_KEY)
    else await chrome.identity.removeCachedAuthToken({ token: t })
    return api(path, init, false)
  }
  if (!res.ok) throw new HttpError(res.status)
  return res
}

/** Connected Google account email (best effort; works with drive.file only). */
async function fetchAccountEmail(): Promise<string | undefined> {
  try {
    const res = await api('/drive/v3/about?fields=user(emailAddress)')
    const email = ((await res.json()) as { user?: { emailAddress?: string } })?.user?.emailAddress
    return typeof email === 'string' && email ? email : undefined
  } catch { return undefined }
}

interface DriveFile { id: string; name: string; md5Checksum?: string }

/** Minimal remote file backend implemented by both Google Drive and 坚果云 / WebDAV. */
interface CloudBackend {
  readonly kind: CloudProvider
  ensureRoot(): Promise<string>
  ensurePagesFolder(root: string): Promise<string>
  listRoot(root: string): Promise<DriveFile[]>
  downloadText(id: string): Promise<string>
  downloadBlob(id: string): Promise<Blob>
  upload(parent: string, existing: DriveFile | undefined, name: string, content: unknown, mime?: string, isPage?: boolean): Promise<string>
  trashFile(id: string): Promise<void>
  inboxStamp(): Promise<string | undefined>
  fetchAccountLabel(): Promise<string | undefined>
}

const googleBackend: CloudBackend = {
  kind: 'google',
  ensureRoot: () => ensureFolder(FOLDER, 'root'),
  ensurePagesFolder: (root) => ensureFolder('pages', 'pages', root),
  listRoot: (root) => list(`'${root}' in parents and trashed=false`),
  downloadText: (id) => downloadText(id),
  downloadBlob: async (id) => (await api(`/drive/v3/files/${id}?alt=media`)).blob(),
  upload: async (parent, existing, name, content, mime = 'application/json', isPage = false) => {
    if (isPage && existing && isGoogleDriveFile(existing.id)) {
      try { return await upload(parent, existing, name, content, mime) } catch (e) { if (!(e instanceof HttpError && e.status === 404)) throw e }
      return upload(parent, undefined, name, content, mime)
    }
    return upload(parent, existing, name, content, mime)
  },
  trashFile: async (id) => { if (isGoogleDriveFile(id)) await trashFile(id) },
  inboxStamp: async () => {
    const res = await api(`/drive/v3/files?spaces=drive&fields=${encodeURIComponent('files(modifiedTime)')}&q=${encodeURIComponent(`name='${INBOX_FILE}' and trashed=false`)}`)
    return (((await res.json()).files ?? []) as { modifiedTime?: string }[]).map((f) => f.modifiedTime).join() || undefined
  },
  fetchAccountLabel: () => fetchAccountEmail(),
}

function webdavBackend(cfg: WebDavConfig): CloudBackend {
  const client = new WebDavClient(cfg)
  return {
    kind: 'webdav',
    ensureRoot: () => client.ensureDir(client.folder),
    ensurePagesFolder: (root) => client.ensureDir(`${root}/pages`),
    listRoot: async (root) => (await client.list(root)).filter((e) => !e.isDir)
      .map((e): DriveFile => ({ id: e.path, name: e.name, md5Checksum: e.etag || e.lastModified })),
    downloadText: async (id) => {
      const text = await client.getText(davPathOf(id))
      if (text == null) throw new Error('坚果云 / WebDAV 上找不到这个文件')
      return text
    },
    downloadBlob: (id) => client.getBlob(davPathOf(id)),
    upload: async (parent, existing, name, content, mime = 'application/json', isPage = false) => {
      const body: string | Blob = content instanceof Blob || typeof content === 'string' ? content : JSON.stringify(content)
      if (isPage) {
        const path = existing && isDavFile(existing.id) ? davPathOf(existing.id) : `${parent}/${name}`
        await client.put(path, body, mime)
        return davIdOf(path)
      }
      const path = `${parent}/${name}`
      await client.put(path, body, mime)
      return path
    },
    trashFile: async (id) => { if (isDavFile(id)) await client.remove(davPathOf(id)) },
    inboxStamp: () => client.headStamp(`${client.folder}/${INBOX_FILE}`),
    fetchAccountLabel: async () => cfg.username,
  }
}

async function activeBackend(): Promise<CloudBackend> {
  const state = await getDriveState()
  if (state.provider === 'webdav') {
    const cfg = await getWebDavConfig()
    if (!cfg?.password) throw new WebDavAuthError('坚果云尚未配置应用密码，请在设置里重新连接')
    return webdavBackend(cfg)
  }
  return googleBackend
}

async function list(q: string): Promise<DriveFile[]> {
  const res = await api(`/drive/v3/files?spaces=drive&pageSize=1000&fields=${encodeURIComponent('files(id,name,md5Checksum)')}&q=${encodeURIComponent(q)}`)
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

/**
 * A JSON file's content (undefined when there is no such file yet, or it is empty). Any problem reading it is
 * thrown and ends the sync: treated as "nothing there", the merge would upload just the local copy over
 * whatever the other devices had put in it.
 */
async function download<T>(backend: CloudBackend, file: DriveFile | undefined): Promise<T | undefined> {
  if (!file) return undefined
  const text = await backend.downloadText(file.id)
  if (!text.trim()) return undefined
  try { return JSON.parse(text) as T } catch { throw new Error(`云端上的 ${file.name} 读不出来（内容不完整），这次没有同步`) }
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
    const { access: t } = await token(false)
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
    if (!(e instanceof HttpError && e.status === 404)) throw e
  }
}

// ---- merging ----------------------------------------------------------------

async function readLocalHighlights(): Promise<HighlightsFile> {
  const all = await chrome.storage.local.get(null)
  const marks: Record<string, HighlightRecord> = {}
  for (const [k, v] of Object.entries(all)) if (k.startsWith(LOCAL_HL_PREFIX)) marks[k.slice(LOCAL_HL_PREFIX.length)] = v as HighlightRecord
  return { version: 1, marks, tombstones: (all[TOMBSTONES_KEY] as Tombstones | undefined) ?? {} }
}

/**
 * Store the merge. `local` is what the merge started from: a page whose marks changed since (highlighted while
 * the sync was downloading) is merged once more with what is there now, instead of being overwritten.
 */
async function writeLocalHighlights(local: HighlightsFile, merged: HighlightsFile) {
  const tombsNow = async () => ((await chrome.storage.local.get(TOMBSTONES_KEY))[TOMBSTONES_KEY] ?? {}) as Tombstones
  for (const url of new Set([...Object.keys(local.marks), ...Object.keys(merged.marks)])) {
    if (stable(local.marks[url] ?? {}) === stable(merged.marks[url] ?? {})) continue
    const key = LOCAL_HL_PREFIX + url
    await withMarksLock(url, async () => {
      const cur = ((await chrome.storage.local.get(key))[key] ?? {}) as HighlightRecord
      let next: HighlightRecord | undefined = merged.marks[url]
      if (stable(cur) !== stable(local.marks[url] ?? {})) {
        const one = (marks: HighlightRecord | undefined, tombs: Tombstones): HighlightsFile =>
          ({ version: 1, marks: marks ? { [url]: marks } : {}, tombstones: tombs[url] ? { [url]: tombs[url] } : {} })
        next = mergeHighlights(one(cur, await tombsNow()), one(next, merged.tombstones)).marks[url]
      }
      if (next) await chrome.storage.local.set({ [key]: next })
      else await chrome.storage.local.remove(key)
    })
  }
  if (stable(local.tombstones) !== stable(merged.tombstones)) {
    const { tombstones } = mergeHighlights({ version: 1, marks: {}, tombstones: await tombsNow() }, { ...merged, marks: {} })
    await chrome.storage.local.set({ [TOMBSTONES_KEY]: tombstones })
  }
}

// ---- one sync run -----------------------------------------------------------

const monthOf = (r: HistoryRecord) => r.at.slice(0, 7)
/** Per month: Drive's checksum + our records' fingerprint when both were last equal. */
const HISTORY_SEEN_KEY = 'historySeen'
async function fingerprint(records: HistoryRecord[]): Promise<string> {
  const text = records.map((r) => `${r.id} ${r.updatedAt} ${r.deleted ? 1 : 0}`).sort().join('\n')
  return [...new Uint8Array(await crypto.subtle.digest('SHA-1', new TextEncoder().encode(text)))].map((b) => b.toString(16).padStart(2, '0')).join('')
}
const HISTORY_FILE = /^history-(\d{4}-\d{2})\.json$/

/** Fields of a page record that are shared between devices (pending / error flags stay local). */
const shared = (p: SavedPageEntry): SavedPageEntry => {
  const { pending: _p, uploadError: _e, fileTrashed: _f, ...rest } = p
  return rest as SavedPageEntry
}

/** Upload pages waiting for cloud sync, then merge the page index (pages.json) with the other devices. Returns the first upload error. */
async function syncPages(backend: CloudBackend, root: string, files: DriveFile[]): Promise<string | undefined> {
  await migratePages()
  const pagesFolder = await backend.ensurePagesFolder(root)
  let firstError: string | undefined
  const isMine = (id?: string) => backend.kind === 'webdav' ? isDavFile(id) : isGoogleDriveFile(id)
  const suffix = (id: string) => backend.kind === 'webdav' ? `_${id.slice(0, 8)}` : ''

  for (const rec of await listPages()) {
    if (!rec.pending || rec.deleted) continue
    try {
      const art = await getArticle(rec.id)
      if (!art) { await editPages((l) => l.map((p) => p.id === rec.id ? { ...p, pending: false } : p)); continue }
      const day = art.savedAt.slice(0, 10)
      let fileId: string
      let size: number
      // Saved again: overwrite its remote file (only reuse an id belonging to this backend).
      const put = (name: string, body: string | Blob, mime: string) =>
        backend.upload(pagesFolder, isMine(rec.driveFileId) ? { id: rec.driveFileId!, name } : undefined, name, body, mime, true)
      if (art.pdf) {
        fileId = await put(`${day}_${sanitizeFilename(art.title)}${suffix(rec.id)}.pdf`, art.pdf, 'application/pdf')
        size = art.pdf.size
      } else if (art.book) {
        const format = rec.format ?? 'epub'
        fileId = await put(`${day}_${sanitizeFilename(art.title)}${suffix(rec.id)}.${format}`, art.book, BOOK_MIME[format] ?? 'application/octet-stream')
        size = art.book.size
      } else {
        const html = buildCleanHtml(art)
        fileId = await put(`${day}_${sanitizeFilename(art.title)}${suffix(rec.id)}.html`, html, 'text/html')
        size = new TextEncoder().encode(html).length
      }
      await editPages((l) => l.map((p) => p.id === rec.id ? { ...p, driveFileId: fileId, pending: false, uploadError: undefined, size, contentAt: Date.now(), updatedAt: Date.now() } : p))
    } catch (e) {
      if (e instanceof NeedAuth || e instanceof WebDavAuthError) throw e
      const msg = e instanceof Error ? e.message : String(e)
      firstError ??= msg
      await editPages((l) => l.map((p) => p.id === rec.id ? { ...p, uploadError: msg } : p))
    }
  }

  const file = files.find((f) => f.name === 'pages.json')
  const remote = (await download<{ records?: SavedPageEntry[] }>(backend, file))?.records ?? []
  const local = await listPages()
  // records still waiting for upload are not shared yet
  let merged = mergeRecords(local.filter((p) => !p.pending), remote)
  // a url-only stub (from the old synced links) is superseded by a real record of the same page
  const real = new Set(merged.filter((p) => !p.id.startsWith('sv:') && !p.deleted).map((p) => p.url))
  merged = merged.map((p) => p.id.startsWith('sv:') && !p.deleted && !p.driveFileId && real.has(p.url) ? { ...p, deleted: true, updatedAt: Date.now() } : p)

  for (const rec of merged) {
    if (!rec.deleted) continue
    const mine = local.find((p) => p.id === rec.id)
    if (rec.driveFileId && isMine(rec.driveFileId) && !mine?.fileTrashed) {
      try { await backend.trashFile(rec.driveFileId); rec.fileTrashed = true } catch (e) { if (e instanceof NeedAuth || e instanceof WebDavAuthError) throw e; firstError ??= e instanceof Error ? e.message : String(e) }
    } else if (mine?.fileTrashed) rec.fileTrashed = true
    await deleteArticle(rec.id).catch(() => {})
  }

  const remoteById = new Map(remote.map((r) => [r.id, r]))
  const sameAsRemote = (r: SavedPageEntry) => { const x = remoteById.get(r.id); return !!x && x.updatedAt === r.updatedAt && !!x.deleted === !!r.deleted && x.driveFileId === r.driveFileId }
  if (merged.some((r) => !sameAsRemote(r))) {
    await backend.upload(root, file, 'pages.json', { version: 1, records: merged.map(shared) })
  }
  const stale: string[] = []
  await editPages((list) => {
    const byId = new Map(list.map((p) => [p.id, p]))
    for (const r of merged) {
      const cur = byId.get(r.id)
      if (!cur) byId.set(r.id, r)
      // Never overwrite a newer local edit. Otherwise the merged record replaces ours: a shared field that is
      // absent there (tags, archived, stars) was cleared; only this device's own flags are kept.
      else if (!cur.pending && r.updatedAt >= cur.updatedAt) {
        if (cur.driveFileId && (r.contentAt ?? 0) > (cur.contentAt ?? 0)) stale.push(r.id)
        byId.set(r.id, { ...shared(r), ...(cur.uploadError ? { uploadError: cur.uploadError } : {}), ...(r.fileTrashed || cur.fileTrashed ? { fileTrashed: true } : {}) })
      }
    }
    return [...byId.values()].sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
  })
  // Saved again on another computer: drop the old text kept here, the reader downloads the new one.
  for (const id of stale) await deleteArticle(id).catch(() => {})
  return firstError
}

/**
 * Links queued on the phone (inbox.json): save them through the link queue (linkQueue.ts) and
 * report each one's outcome back (the phone shows 等待中 / 已保存 / 失败).
 */
async function syncInbox(backend: CloudBackend, root: string, file: DriveFile | undefined) {
  if (!file) return
  const remote = (await download<Partial<InboxFile>>(backend, file))?.items ?? []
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
  const fresh = (await download<Partial<InboxFile>>(backend, file))?.items ?? []
  await backend.upload(root, file, INBOX_FILE, { version: 1, items: mergeInbox(mine, fresh) } satisfies InboxFile)
}

async function runSync(backend: CloudBackend) {
  const root = await backend.ensureRoot()
  const files = await backend.listRoot(root)
  const byName = new Map(files.map((f) => [f.name, f]))
  const pageError = await syncPages(backend, root, files)
  await syncInbox(backend, root, byName.get(INBOX_FILE))

  // history: one file per month
  const local = await listHistory()
  const months = new Set(local.map(monthOf))
  for (const f of files) { const m = HISTORY_FILE.exec(f.name)?.[1]; if (m) months.add(m) }
  const seen = ((await chrome.storage.local.get(HISTORY_SEEN_KEY))[HISTORY_SEEN_KEY] ?? {}) as Record<string, string>
  const nowSeen: Record<string, string> = {}
  for (const month of months) {
    const name = `history-${month}.json`
    const file = byName.get(name)
    const mine = local.filter((r) => monthOf(r) === month)
    // Neither side changed since they were last found equal: no need to download the month again.
    const state = file?.md5Checksum && `${file.md5Checksum} ${await fingerprint(mine)}`
    if (state && seen[month] === state) { nowSeen[month] = state; continue }
    const remote = (await download<{ records?: HistoryRecord[] }>(backend, file))?.records ?? []
    const merged = mergeHistory(mine, remote)
    const mineById = new Map(mine.map((r) => [r.id, r]))
    const remoteById = new Map(remote.map((r) => [r.id, r]))
    const newer = merged.filter((r) => !sameHistoryRecord(r, mineById.get(r.id)))
    const behind = merged.some((r) => !sameHistoryRecord(r, remoteById.get(r.id)))
    if (newer.length) await putHistory(newer)
    if (behind) await backend.upload(root, file, name, { version: 1, records: merged })
    if (state && !newer.length && !behind) nowSeen[month] = state
  }
  if (stable(seen) !== stable(nowSeen)) await chrome.storage.local.set({ [HISTORY_SEEN_KEY]: nowSeen })

  // highlights: one file
  const hlFile = byName.get('highlights.json')
  const remoteHl = await download<Partial<HighlightsFile>>(backend, hlFile)
  const mineHl = await readLocalHighlights()
  const remoteFull: HighlightsFile = { version: 1, marks: remoteHl?.marks ?? {}, tombstones: remoteHl?.tombstones ?? {} }
  const mergedHl = mergeHighlights(mineHl, remoteFull)
  await writeLocalHighlights(mineHl, mergedHl)
  const hasAny = Object.keys(mergedHl.marks).length || Object.keys(mergedHl.tombstones).length
  if (hasAny && stable(mergedHl) !== stable(remoteFull)) await backend.upload(root, hlFile, 'highlights.json', mergedHl)
  await syncReading(backend, root, byName.get(READING_FILE))
  if (pageError) throw new Error(`有正文上传失败：${pageError}`)
}

/** Reading progress of saved articles (readPos:saved:<id>) <-> reading.json, shared with the phone. */
async function syncReading(backend: CloudBackend, root: string, file: DriveFile | undefined) {
  const prefix = READ_POS_PREFIX + 'saved:'
  const all = await chrome.storage.local.get(null)
  const mine: Record<string, ReadingEntry> = {}
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(prefix)) continue
    const p = v as ReadPos | undefined
    if (p && Number(p.ratio) > MIN_READ && Number(p.at) > 0) mine[k.slice(prefix.length)] = { ratio: Number(p.ratio), at: Number(p.at) }
  }
  const remote = (await download<Partial<ReadingFile>>(backend, file))?.pos ?? {}
  const merged = mergeReading(mine, remote)
  const newer: Record<string, ReadPos> = {}
  for (const [id, e] of Object.entries(merged)) {
    if (!(e.ratio > MIN_READ)) continue
    const cur = all[prefix + id] as ReadPos | undefined
    if (!cur || !(Number(cur.ratio) > MIN_READ) || (Number(cur.at) || 0) < e.at) newer[prefix + id] = { ratio: e.ratio, at: e.at }
  }
  if (Object.keys(newer).length) await chrome.storage.local.set(newer)
  if (Object.keys(merged).length && !sameReading(merged, remote)) await backend.upload(root, file, READING_FILE, { version: 1, pos: merged } satisfies ReadingFile)
}

let lastWebDavPoll = 0
/**
 * Cheap check (one small request) whether the phone queued a link since we last looked; if so, sync now
 * instead of waiting for the 15-minute sync. On WebDAV (坚果云), throttled to every 10 min to stay well below rate limits.
 */
export async function pollInbox(): Promise<void> {
  const st = await getDriveState()
  if (running || !st.connected) return
  if (st.provider === 'webdav') {
    const now = Date.now()
    if (now - lastWebDavPoll < 10 * 60_000) return
    lastWebDavPoll = now
  }
  try {
    const backend = await activeBackend()
    const stamp = await backend.inboxStamp()
    const key = 'inboxSeen'
    if (!stamp || (await chrome.storage.local.get(key))[key] === stamp) return
    await chrome.storage.local.set({ [key]: stamp })
    void syncNow()
  } catch { /* offline / signed out: the regular sync reports problems */ }
}

let running: Promise<DriveState> | undefined
let timer: ReturnType<typeof setTimeout> | undefined
/** Local data changed while a sync was running (it may have read the old state already). */
let changedMeanwhile = false
/** The running sync was started for such a change. */
let followUp = false

/** Sync now. Never throws: problems end up in the status line. Does nothing unless connected. */
export function syncNow(): Promise<DriveState> {
  running ??= (async () => {
    try {
      const state = await getDriveState()
      if (!state.connected) return state
      await setState({ syncing: true, status: '同步中…' })
      const backend = await activeBackend()
      await runSync(backend)
      const email = (await getDriveState()).email ?? await backend.fetchAccountLabel()
      await setState({ syncing: false, status: '已连接', lastSync: new Date().toISOString(), lastError: undefined, ...(email ? { email } : {}) })
    } catch (e) {
      if (e instanceof NeedAuth || e instanceof WebDavAuthError) await setState({ syncing: false, status: '需要重新连接', lastError: e instanceof WebDavAuthError ? e.message : '授权已失效或被撤销，请在设置里重新连接。' })
      else await setState({ syncing: false, status: '同步出错', lastError: e instanceof Error ? e.message : String(e) })
    }
    return getDriveState()
  })().finally(() => {
    running = undefined
    // One more round for changes made meanwhile. What the sync itself stored counts as a change too, so a
    // follow-up never asks for another one (anything later comes with the next change or the 15-minute sync).
    const again = changedMeanwhile && !followUp
    changedMeanwhile = followUp = false
    if (again) void scheduleSync(true)
  })
  return running
}

/** Local data changed: sync soon (debounced), but only if connected. */
export async function scheduleSync(isFollowUp = false) {
  if (running) { changedMeanwhile = true; return }
  if (!(await getDriveState()).connected) return
  const wait = (await getTest())?.debounceMs ?? 20_000
  clearTimeout(timer)
  timer = setTimeout(() => {
    if (!running) followUp = isFollowUp
    void syncNow()
  }, wait)
}

/** Service worker start: a sync cut off by Chrome stopping the worker would otherwise show 同步中… until the next one. */
export async function clearInterruptedSync() {
  const s = await getDriveState()
  if (s.syncing && !running) await setState({ syncing: false, status: s.connected ? '已连接' : '未连接' })
}

/**
 * Wipe local account-bound reading data (pages, articles, highlights, reading positions, history, shelves)
 * while keeping browser/device settings (AI keys, toolbar actions, reader preferences, OAuth config).
 * Used when switching to a different cloud account or cloud provider so data never leaks across accounts.
 */
export async function clearLocalAccountData(): Promise<void> {
  await withHighlightSyncPaused(async () => {
    const all = await chrome.storage.local.get(null)
    const drop = [
      SAVED_PAGES_KEY, PAGES_REV_KEY, TOMBSTONES_KEY, HISTORY_SEEN_KEY, 'inboxSeen',
      SHELVES_KEY, TAG_QUEUE_KEY, RL_IMPORT_KEY,
      ...Object.keys(all).filter((k) => k.startsWith(LOCAL_HL_PREFIX) || k.startsWith(READ_POS_PREFIX + 'saved:')),
    ]
    await chrome.storage.local.remove(drop)
    await clearStore(ARTICLES).catch(() => {})
    await clearStore(HISTORY).catch(() => {})
  })
}

/**
 * Check whether we switched to a different cloud account/provider than the last one connected on this browser:
 *  - First-ever connection (!prev): keep local offline data so it uploads cleanly.
 *  - Reconnecting the same account (prev === next): keep local cache.
 *  - Switching to a different account or provider: wipe local cache so the new account starts clean from its own cloud.
 */
async function handleAccountChange(nextKey: string): Promise<boolean> {
  const prev = String((await chrome.storage.local.get(LAST_ACCOUNT_KEY))[LAST_ACCOUNT_KEY] ?? '')
  const switched = !!prev && prev !== nextKey
  if (switched) await clearLocalAccountData()
  await chrome.storage.local.set({ [LAST_ACCOUNT_KEY]: nextKey })
  return switched
}

/** User action (settings page): connect Google Drive. `mode: 'web'` lets any Google account (or Edge/Brave/custom Client ID) sign in via launchWebAuthFlow. */
export async function connect(opts?: { mode?: 'chrome' | 'web' }): Promise<DriveState> {
  const custom = await getCustomClientId()
  let used: 'chrome' | 'web' = custom || opts?.mode === 'web' ? 'web' : 'chrome'
  try {
    if (used === 'chrome') {
      try {
        await token(true, 'chrome')
      } catch (e) {
        // User explicitly cancelled Chrome's prompt: stop here. Otherwise (Edge, Brave, Chrome without profile sign-in…): fall back to Web OAuth.
        const msg = e instanceof Error ? e.message : String(e)
        if (/did not approve|cancel|user closed/i.test(msg) || typeof chrome.identity?.launchWebAuthFlow !== 'function') throw e
        used = 'web'
        await token(true, 'web')
      }
    } else {
      await token(true, 'web')
    }
    // Temporarily record authMode so fetchAccountEmail() uses the token we just obtained.
    await setState({ authMode: used, provider: 'google', lastError: undefined })
    const email = await fetchAccountEmail()
    const accountKey = email ? `google:${email.toLowerCase()}` : 'google'
    await handleAccountChange(accountKey)
    await setState({ connected: true, provider: 'google', status: '已连接', authMode: used, email, lastError: undefined })
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e)
    const hint = e instanceof NeedAuth ? (msg.includes('Google 拒绝了授权') ? msg : '没有完成授权。')
      : /cancel|did not approve|not signed|user closed/i.test(msg) ? '没有完成授权。'
      : `连接失败：${msg}`
    await setState({ connected: false, status: '未连接', lastError: hint })
    return getDriveState()
  }
  return syncNow()
}

/** User action (settings page): connect 坚果云 / WebDAV. Validates credentials & creates MarkRead folder, then syncs. */
export async function connectWebDav(input: WebDavConfig): Promise<DriveState> {
  const cfg: WebDavConfig = {
    url: normalizeDavBase(input.url),
    username: input.username.trim(),
    password: input.password.trim(),
    folder: input.folder?.trim() || FOLDER,
  }
  if (!cfg.username || !cfg.password) {
    await setState({ connected: false, status: '未连接', lastError: '请填写坚果云 / WebDAV 账号和应用密码。' })
    return getDriveState()
  }
  try {
    const client = new WebDavClient(cfg)
    const root = await client.ensureDir(client.folder)
    await client.ensureDir(`${root}/pages`)
    await chrome.storage.local.set({ [WEBDAV_CONFIG_KEY]: cfg })
    const accountKey = `webdav:${cfg.url.toLowerCase()}|${cfg.username.toLowerCase()}`
    await handleAccountChange(accountKey)
    await setState({ connected: true, provider: 'webdav', status: '已连接', email: cfg.username, authMode: undefined, lastError: undefined })
  } catch (e) {
    await setState({ connected: false, status: '未连接', lastError: `连接失败：${e instanceof Error ? e.message : String(e)}` })
    return getDriveState()
  }
  return syncNow()
}

export async function disconnect(): Promise<DriveState> {
  try {
    if (!(await getTest())) {
      const web = (await chrome.storage.local.get(WEB_TOKEN_KEY))[WEB_TOKEN_KEY] as Partial<WebToken> | undefined
      if (web?.access) {
        await chrome.storage.local.remove(WEB_TOKEN_KEY)
        await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(web.access)}`, { method: 'POST' }).catch(() => {})
      }
      if (typeof chrome.identity?.getAuthToken === 'function') {
        const res = await chrome.identity.getAuthToken({ interactive: false }) as unknown as string | { token?: string } | undefined
        const t = typeof res === 'string' ? res : res?.token
        if (t) {
          await chrome.identity.removeCachedAuthToken({ token: t })
          await fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t)}`, { method: 'POST' }).catch(() => {})
        }
      }
      // Keep URL & username for convenience, clear stored app password on disconnect.
      const dav = await getWebDavConfig()
      if (dav) await chrome.storage.local.set({ [WEBDAV_CONFIG_KEY]: { ...dav, password: '' } })
    }
  } catch { /* nothing cached */ }
  await chrome.storage.local.set({ [STATE_KEY]: { connected: false, status: '未连接' } satisfies DriveState })
  return getDriveState()
}

/** Reader: get a saved page that exists only in the cloud (saved on another device) into the local cache. */
export async function downloadPage(id: string): Promise<{ ok: boolean; error?: string }> {
  try {
    const rec = (await listPages()).find((p) => p.id === id)
    if (!rec?.driveFileId) return { ok: false, error: '云端上没有这篇的文件' }
    const st = await getDriveState()
    if (!st.connected) return { ok: false, error: '未连接云同步' }
    const backend = await activeBackend()
    if (rec.kind === 'pdf') {
      const pdf = await backend.downloadBlob(rec.driveFileId)
      await putArticle({ id, title: rec.title, url: rec.url, siteName: rec.siteName, byline: '', content: '', savedAt: rec.savedAt, pdf: new Blob([pdf], { type: 'application/pdf' }) })
      return { ok: true }
    }
    if (rec.kind === 'ebook') {
      const book = await backend.downloadBlob(rec.driveFileId)
      await putArticle({ id, title: rec.title, url: rec.url, siteName: rec.siteName, byline: '', content: '', savedAt: rec.savedAt, book })
      return { ok: true }
    }
    const parsed = parsePageHtml(await backend.downloadText(rec.driveFileId))
    if (!parsed) return { ok: false, error: '无法解析云端上的文件' }
    await putArticle({ id, title: parsed.title, url: parsed.url, siteName: parsed.siteName, byline: parsed.byline, content: parsed.content, savedAt: parsed.savedAt })
    return { ok: true }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
