/**
 * Google sign-in (OAuth implicit flow by full-page redirect: works inside an iOS home-screen app,
 * where pop-ups don't) and access to the extension's Drive folder: pages are read only, highlights
 * are read and written (merged with the extension's copy the same way the extension merges).
 *
 * Drive layout (written by the extension, see src/background/drive.ts):
 *   My Drive/MarkRead/            folder with appProperties instaexplain=root
 *     pages.json                  {version:1, records:[SavedPageEntry]}
 *     pages/<day>_<title>.html    one per article (record.driveFileId), .pdf for imported PDFs
 *     highlights.json             HighlightsFile: url -> markId -> mark, plus deletion tombstones
 */
import { READING_FILE, mergeReading, sameReading, type ReadingEntry, type ReadingFile } from '../shared/readingSync'
import { GOOGLE_CLIENT_ID, WEBDAV_PROXY_URL } from './config'
import type { SavedPageEntry } from '../shared/messages'
import { mergeHighlights, stable, type HighlightsFile } from '../shared/highlightsMerge'
import { buildCleanHtml, type PageMeta } from '../background/pageHtml'
import { INBOX_FILE, mergeInbox, type InboxFile, type InboxItem } from '../shared/inbox'
import { JIANGUOYUN_URL, WebDavAuthError, WebDavClient, davPathOf, normalizeDavBase, type WebDavConfig } from '../shared/webdav'

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const TOKEN_KEY = 'mr-token'
const STATE_KEY = 'mr-oauth-state'
/** Set once the user has signed in on this device: later renewals can be silent. */
const SIGNED_KEY = 'mr-signed-in'
const EMAIL_KEY = 'mr-email'
const LAST_EMAIL_KEY = 'mr-last-email'
const CUSTOM_CLIENT_KEY = 'mr-client-id'
const WEBDAV_KEY = 'mr-webdav'
const FOLDER_MIME = 'application/vnd.google-apps.folder'

export type CloudProvider = 'google' | 'webdav'
export class NeedAuth extends Error {}

interface Token { access: string; exp: number }

export const getCustomClientId = () => (localStorage.getItem(CUSTOM_CLIENT_KEY) ?? '').trim()
export const setCustomClientId = (id: string) => {
  const v = id.trim()
  if (v) localStorage.setItem(CUSTOM_CLIENT_KEY, v)
  else localStorage.removeItem(CUSTOM_CLIENT_KEY)
  rootId = undefined
}
export const activeClientId = () => getCustomClientId() || GOOGLE_CLIENT_ID
export const configured = () => !!activeClientId() || !!getWebDavConfig()
export const everSignedIn = () => localStorage.getItem(SIGNED_KEY) === '1'
export const currentEmail = () => localStorage.getItem(EMAIL_KEY) || undefined

export function getWebDavConfig(): WebDavConfig | undefined {
  try {
    const raw = JSON.parse(localStorage.getItem(WEBDAV_KEY) ?? 'null') as Partial<WebDavConfig> | null
    if (!raw?.url || !raw?.username || !raw?.password) return undefined
    return { url: normalizeDavBase(raw.url), username: raw.username.trim(), password: raw.password, folder: raw.folder || 'MarkRead', proxyUrl: raw.proxyUrl?.trim() || WEBDAV_PROXY_URL || undefined }
  } catch { return undefined }
}
export const activeProvider = (): CloudProvider => getWebDavConfig() ? 'webdav' : 'google'
export const activeProviderLabel = () => activeProvider() === 'webdav' ? '坚果云' : 'Google Drive'

function davClient(): WebDavClient {
  const cfg = getWebDavConfig()
  if (!cfg) throw new NeedAuth('尚未登录坚果云')
  return new WebDavClient(cfg)
}
async function davRun<T>(fn: (c: WebDavClient) => Promise<T>): Promise<T> {
  try { return await fn(davClient()) } catch (e) {
    if (e instanceof WebDavAuthError) throw new NeedAuth(e.message)
    if (e instanceof TypeError) {
      const hasProxy = !!(getWebDavConfig()?.proxyUrl)
      throw new Error(hasProxy ? '无法连接 WebDAV 代理服务器，请检查代理地址和网络。'
        : '浏览器拦截了跨域请求：坚果云在手机网页版需要填写跨域代理地址（见 README / proxy 目录）。')
    }
    throw e
  }
}

/** Sign in with 坚果云 / WebDAV on the PWA: checks credentials, saves config, reports account switch. */
export async function connectWebDav(input: WebDavConfig): Promise<{ email: string; switched: boolean }> {
  const cfg: WebDavConfig = {
    url: normalizeDavBase(input.url || JIANGUOYUN_URL),
    username: input.username.trim(),
    password: input.password.trim(),
    folder: input.folder?.trim() || 'MarkRead',
    proxyUrl: input.proxyUrl?.trim() || WEBDAV_PROXY_URL || undefined,
  }
  if (!cfg.username || !cfg.password) throw new Error('请填写坚果云 / WebDAV 账号和应用密码。')
  const client = new WebDavClient(cfg)
  try {
    await client.ensureDir(cfg.folder!)
  } catch (e) {
    if (e instanceof WebDavAuthError) throw e
    if (e instanceof TypeError) {
      throw new Error(cfg.proxyUrl ? '无法连接 WebDAV 代理服务器，请检查代理地址是否正确且已开启 HTTPS。'
        : '浏览器阻止了跨域请求：手机网页版连接坚果云需要填写「跨域代理地址」（可用项目 proxy/ 目录里的免费 EdgeOne / Cloudflare 代理脚本）。')
    }
    throw e
  }
  const accountKey = `webdav:${cfg.username.toLowerCase()}`
  const prev = localStorage.getItem(LAST_EMAIL_KEY)
  const switched = !!prev && prev.toLowerCase() !== accountKey
  localStorage.setItem(WEBDAV_KEY, JSON.stringify(cfg))
  localStorage.removeItem(TOKEN_KEY)
  localStorage.setItem(SIGNED_KEY, '1')
  localStorage.setItem(EMAIL_KEY, cfg.username)
  localStorage.setItem(LAST_EMAIL_KEY, accountKey)
  rootId = undefined
  return { email: cfg.username, switched }
}

function readToken(): Token | undefined {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as Token | null
    return t && t.exp > Date.now() + 60_000 ? t : undefined
  } catch { return undefined }
}
export const hasToken = () => activeProvider() === 'webdav' ? !!getWebDavConfig() : !!readToken()

/** Where Google sends the user back: this page, without query or hash. */
export const redirectUri = () => location.origin + location.pathname

/** Leaves for Google's sign-in page. `silent` renews without any screen when already approved. */
export function signIn(silent = false) {
  localStorage.removeItem(WEBDAV_KEY)
  const state = crypto.randomUUID()
  sessionStorage.setItem(STATE_KEY, state)
  const hint = currentEmail()
  const q = new URLSearchParams({
    client_id: activeClientId(), redirect_uri: redirectUri(), response_type: 'token',
    scope: SCOPE, include_granted_scopes: 'true', state,
    ...(silent ? { prompt: 'none', ...(hint ? { login_hint: hint } : {}) } : { prompt: 'select_account' }),
  })
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`)
}

export function signOut() {
  const t = readToken()
  rootId = undefined
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(WEBDAV_KEY)
  localStorage.removeItem(SIGNED_KEY)
  localStorage.removeItem(EMAIL_KEY)
  if (t) void fetch(`https://oauth2.googleapis.com/revoke?token=${encodeURIComponent(t.access)}`, { method: 'POST' }).catch(() => {})
}

/**
 * Called once on start: picks up the token Google put in the URL hash (and removes it from the URL).
 * Returns an error message when sign-in failed; a failed *silent* renewal falls back to the normal page.
 */
export function takeRedirect(): string | undefined {
  if (!/(^|&)(access_token|error)=/.test(location.hash.slice(1))) return
  const p = new URLSearchParams(location.hash.slice(1))
  const expected = sessionStorage.getItem(STATE_KEY)
  sessionStorage.removeItem(STATE_KEY)
  history.replaceState(null, '', redirectUri())
  if (!expected || p.get('state') !== expected) return '登录返回的数据不匹配，请重新登录。'
  const error = p.get('error')
  if (error) {
    if (/interaction_required|login_required|consent_required/.test(error)) { signIn(false); return }
    return error === 'access_denied' ? '没有完成授权（如提示应用正在测试或未通过验证，需开发者在 Google Cloud 发布应用或将你的邮箱加入测试用户；也可在下方填入自己的 Client ID，或改用坚果云登录）。' : `登录失败：${error}`
  }
  const access = p.get('access_token')
  if (!access) return '登录失败：没有拿到授权。'
  const exp = Date.now() + Number(p.get('expires_in') ?? 3600) * 1000
  localStorage.setItem(TOKEN_KEY, JSON.stringify({ access, exp } satisfies Token))
  localStorage.setItem(SIGNED_KEY, '1')
}

async function api(path: string, init: RequestInit = {}): Promise<Response> {
  const t = readToken()
  if (!t) throw new NeedAuth('登录已过期')
  const res = await fetch('https://www.googleapis.com' + path, { ...init, headers: { ...init.headers, Authorization: `Bearer ${t.access}` } })
  if (res.status === 401) { localStorage.removeItem(TOKEN_KEY); throw new NeedAuth('登录已过期') }
  if (!res.ok) throw new Error(`Drive 请求失败（${res.status}）`)
  return res
}

async function list(q: string): Promise<{ id: string; name: string }[]> {
  const res = await api(`/drive/v3/files?spaces=drive&fields=${encodeURIComponent('files(id,name)')}&q=${encodeURIComponent(q)}`)
  return (await res.json()).files ?? []
}

/** Identify the signed-in account and report whether it switched from a different account on this device. */
export async function fetchAccountEmail(): Promise<{ email?: string; switched: boolean }> {
  if (activeProvider() === 'webdav') {
    const cfg = getWebDavConfig()
    return { email: cfg?.username, switched: false }
  }
  try {
    const res = await api('/drive/v3/about?fields=user(emailAddress)')
    const email = ((await res.json()) as { user?: { emailAddress?: string } })?.user?.emailAddress
    if (typeof email !== 'string' || !email) return { switched: false }
    const key = `google:${email.toLowerCase()}`
    const prev = localStorage.getItem(LAST_EMAIL_KEY)
    const switched = !!prev && prev.toLowerCase() !== key && prev.toLowerCase() !== email.toLowerCase()
    if (switched) rootId = undefined
    localStorage.setItem(EMAIL_KEY, email)
    localStorage.setItem(LAST_EMAIL_KEY, key)
    return { email, switched }
  } catch (e) {
    if (e instanceof NeedAuth) throw e
    return { email: currentEmail(), switched: false }
  }
}

let rootId: string | undefined
async function findRoot(): Promise<string | undefined> {
  if (rootId) return rootId
  const [found] = await list(`mimeType='${FOLDER_MIME}' and trashed=false and appProperties has { key='instaexplain' and value='root' }`)
  return found ? (rootId = found.id) : undefined
}
async function ensureRoot(): Promise<string> {
  const found = await findRoot()
  if (found) return found
  const res = await api('/drive/v3/files', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name: 'MarkRead', mimeType: FOLDER_MIME, appProperties: { instaexplain: 'root' } }),
  })
  return rootId = (await res.json()).id
}
const fileIn = async (name: string) => {
  const r = await findRoot()
  return r ? (await list(`'${r}' in parents and trashed=false and name='${name}'`))[0] : undefined
}

const visible = (records: SavedPageEntry[]) => records
  .filter((p) => p && p.id && !p.deleted && p.driveFileId)
  .sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))

/** The list of saved pages, as the extension last synced it (deleted ones dropped, newest first). */
export async function fetchPages(): Promise<SavedPageEntry[]> {
  if (activeProvider() === 'webdav') {
    return davRun(async (c) => {
      const txt = await c.getText(`${c.folder}/pages.json`)
      if (!txt?.trim()) return []
      return visible((JSON.parse(txt) as { records?: SavedPageEntry[] }).records ?? [])
    })
  }
  const file = await fileIn('pages.json')
  if (!file) return []
  const data = await (await api(`/drive/v3/files/${file.id}?alt=media`)).json() as { records?: SavedPageEntry[] }
  return visible(data.records ?? [])
}

/**
 * Archive / unarchive / delete from the phone: edits the record in pages.json with a fresh updatedAt,
 * which the extension merges like an edit made on another computer (a deleted record also gets its
 * Drive file trashed there). Returns the new list.
 */
export const updatePage = (id: string, patch: Pick<SavedPageEntry, 'archived' | 'deleted' | 'rating' | 'done' | 'shelf' | 'tags' | 'folder'> & Partial<Pick<SavedPageEntry, 'title' | 'edited' | 'contentAt' | 'size'>>): Promise<SavedPageEntry[]> =>
  editRecords((records) => {
    const rec = records.find((r) => r.id === id)
    if (!rec) throw new Error('Drive 上找不到这篇文章，刷新一下列表。')
    for (const [k, v] of Object.entries(patch)) {
      if (v || k === 'done') (rec as unknown as Record<string, unknown>)[k] = v
      else delete (rec as unknown as Record<string, unknown>)[k]
    }
    return [rec]
  })

/** The text on Drive isn't the one that was edited: another device changed or fetched it since. */
export class ChangedElsewhere extends Error {}

/**
 * An article edited on the phone: its file on Drive is overwritten and the record gets a new `contentAt`, so the
 * computers drop their copy and download this one. Returns the new list.
 */
export async function saveArticle(art: PageMeta & { content: string }, from: number | undefined, overwrite: boolean): Promise<SavedPageEntry[]> {
  const rec = (await fetchPages()).find((p) => p.id === art.id)
  if (!rec) throw new Error('云端上找不到这篇文章，可能已经删除了。')
  if (!overwrite && rec.contentAt && rec.contentAt !== from) throw new ChangedElsewhere()
  const html = buildCleanHtml(art)
  if (activeProvider() === 'webdav') {
    await davRun((c) => c.put(davPathOf(rec.driveFileId!), html, 'text/html; charset=UTF-8'))
  } else {
    await api(`/upload/drive/v3/files/${rec.driveFileId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'text/html; charset=UTF-8' }, body: html })
  }
  return updatePage(art.id, { title: art.title, edited: true, contentAt: Math.max(Date.now(), (rec.contentAt ?? 0) + 1), size: new Blob([html]).size })
}

/** Read, change and write back pages.json; `change` edits records in place and returns the ones it touched. */
async function editRecords(change: (records: SavedPageEntry[]) => SavedPageEntry[]): Promise<SavedPageEntry[]> {
  if (activeProvider() === 'webdav') {
    return davRun(async (c) => {
      const txt = await c.getText(`${c.folder}/pages.json`)
      if (!txt?.trim()) throw new Error('坚果云上没有文章列表。')
      const data = JSON.parse(txt) as { version?: number; records?: SavedPageEntry[] }
      const records = data.records ?? []
      for (const rec of change(records)) rec.updatedAt = Math.max(Date.now(), (rec.updatedAt ?? 0) + 1)
      await c.ensureDir(c.folder)
      await c.put(`${c.folder}/pages.json`, JSON.stringify({ ...data, version: 1, records }), 'application/json')
      return visible(records)
    })
  }
  const file = await fileIn('pages.json')
  if (!file) throw new Error('Drive 上没有文章列表。')
  const data = await (await api(`/drive/v3/files/${file.id}?alt=media`)).json() as { version?: number; records?: SavedPageEntry[] }
  const records = data.records ?? []
  for (const rec of change(records)) rec.updatedAt = Math.max(Date.now(), (rec.updatedAt ?? 0) + 1)
  await putJson('pages.json', file.id, { ...data, version: 1, records })
  return visible(records)
}

export const emptyHighlights = (): HighlightsFile => ({ version: 1, marks: {}, tombstones: {} })

async function remoteHighlights(): Promise<{ id?: string; data: HighlightsFile }> {
  if (activeProvider() === 'webdav') {
    return davRun(async (c) => {
      const txt = await c.getText(`${c.folder}/highlights.json`)
      if (!txt?.trim()) return { data: emptyHighlights() }
      const raw = JSON.parse(txt) as Partial<HighlightsFile>
      return { id: `${c.folder}/highlights.json`, data: { version: 1, marks: raw.marks ?? {}, tombstones: raw.tombstones ?? {} } }
    })
  }
  const file = await fileIn('highlights.json')
  if (!file) return { data: emptyHighlights() }
  const raw = await (await api(`/drive/v3/files/${file.id}?alt=media`)).json() as Partial<HighlightsFile>
  return { id: file.id, data: { version: 1, marks: raw.marks ?? {}, tombstones: raw.tombstones ?? {} } }
}

/**
 * Two-way highlight sync: merges this device's copy with cloud's, uploads the result when it
 * differs from what cloud has, and returns it (the new local copy).
 */
export async function syncHighlights(mine: HighlightsFile): Promise<HighlightsFile> {
  const remote = await remoteHighlights()
  const merged = mergeHighlights(mine, remote.data)
  if (stable(merged) === stable(remote.data)) return merged
  if (activeProvider() === 'webdav') {
    await davRun(async (c) => { await c.ensureDir(c.folder); await c.put(`${c.folder}/highlights.json`, JSON.stringify(merged), 'application/json') })
  } else {
    await putJson('highlights.json', remote.id, merged)
  }
  return merged
}

async function putJson(name: string, id: string | undefined, data: unknown) {
  const body = JSON.stringify(data)
  if (id) {
    await api(`/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })
    return
  }
  const boundary = 'mr' + crypto.randomUUID()
  const meta = JSON.stringify({ name, mimeType: 'application/json', parents: [await ensureRoot()] })
  await api('/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`,
  })
}

async function remoteInbox(): Promise<{ id?: string; items: InboxItem[] }> {
  if (activeProvider() === 'webdav') {
    return davRun(async (c) => {
      const txt = await c.getText(`${c.folder}/${INBOX_FILE}`)
      if (!txt?.trim()) return { items: [] }
      return { id: `${c.folder}/${INBOX_FILE}`, items: (JSON.parse(txt) as Partial<InboxFile>).items ?? [] }
    })
  }
  const file = await fileIn(INBOX_FILE)
  if (!file) return { items: [] }
  const raw = await (await api(`/drive/v3/files/${file.id}?alt=media`)).json() as Partial<InboxFile>
  return { id: file.id, items: raw.items ?? [] }
}
/** Links waiting to be saved by the computer (and recent outcomes). */
export const fetchInbox = async () => (await remoteInbox()).items
/** Change the queue: `change` gets cloud's items and returns the ones to merge in (with a fresh updatedAt). */
export async function editInbox(change: (items: InboxItem[]) => InboxItem[]): Promise<InboxItem[]> {
  const remote = await remoteInbox()
  const merged = mergeInbox(remote.items, change(remote.items))
  if (activeProvider() === 'webdav') {
    await davRun(async (c) => { await c.ensureDir(c.folder); await c.put(`${c.folder}/${INBOX_FILE}`, JSON.stringify({ version: 1, items: merged } satisfies InboxFile), 'application/json') })
  } else {
    await putJson(INBOX_FILE, remote.id, { version: 1, items: merged } satisfies InboxFile)
  }
  return merged
}

export const fetchText = async (fileId: string) => {
  if (activeProvider() === 'webdav') {
    const txt = await davRun((c) => c.getText(davPathOf(fileId)))
    if (txt == null) throw new Error('坚果云上找不到这篇文章的文件。')
    return txt
  }
  return (await api(`/drive/v3/files/${fileId}?alt=media`)).text()
}
export const fetchBlob = async (fileId: string) => {
  if (activeProvider() === 'webdav') return davRun((c) => c.getBlob(davPathOf(fileId)))
  return (await api(`/drive/v3/files/${fileId}?alt=media`)).blob()
}

/** Two-way reading-progress sync (reading.json): merges, uploads when cloud is behind, returns the merged positions. */
export async function syncReading(mine: Record<string, ReadingEntry>): Promise<Record<string, ReadingEntry>> {
  if (activeProvider() === 'webdav') {
    return davRun(async (c) => {
      const txt = await c.getText(`${c.folder}/${READING_FILE}`)
      const remote = txt?.trim() ? ((JSON.parse(txt) as Partial<ReadingFile>).pos ?? {}) : {}
      const merged = mergeReading(mine, remote)
      if (Object.keys(merged).length && !sameReading(merged, remote)) {
        await c.ensureDir(c.folder)
        await c.put(`${c.folder}/${READING_FILE}`, JSON.stringify({ version: 1, pos: merged } satisfies ReadingFile), 'application/json')
      }
      return merged
    })
  }
  const file = await fileIn(READING_FILE)
  const remote = file ? ((await (await api(`/drive/v3/files/${file.id}?alt=media`)).json()) as Partial<ReadingFile>).pos ?? {} : {}
  const merged = mergeReading(mine, remote)
  if (Object.keys(merged).length && !sameReading(merged, remote)) await putJson(READING_FILE, file?.id, { version: 1, pos: merged } satisfies ReadingFile)
  return merged
}
