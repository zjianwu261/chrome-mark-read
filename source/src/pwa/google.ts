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
import { GOOGLE_CLIENT_ID } from './config'
import type { SavedPageEntry } from '../shared/messages'
import { mergeHighlights, stable, type HighlightsFile } from '../shared/highlightsMerge'
import { buildCleanHtml, type PageMeta } from '../background/pageHtml'
import { INBOX_FILE, mergeInbox, type InboxFile, type InboxItem } from '../shared/inbox'

const SCOPE = 'https://www.googleapis.com/auth/drive.file'
const TOKEN_KEY = 'mr-token'
const STATE_KEY = 'mr-oauth-state'
/** Set once the user has signed in on this device: later renewals can be silent. */
const SIGNED_KEY = 'mr-signed-in'
const FOLDER_MIME = 'application/vnd.google-apps.folder'

export class NeedAuth extends Error {}

interface Token { access: string; exp: number }

export const configured = () => !!GOOGLE_CLIENT_ID
export const everSignedIn = () => localStorage.getItem(SIGNED_KEY) === '1'

function readToken(): Token | undefined {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN_KEY) ?? 'null') as Token | null
    return t && t.exp > Date.now() + 60_000 ? t : undefined
  } catch { return undefined }
}
export const hasToken = () => !!readToken()

/** Where Google sends the user back: this page, without query or hash. */
const redirectUri = () => location.origin + location.pathname

/** Leaves for Google's sign-in page. `silent` renews without any screen when already approved. */
export function signIn(silent = false) {
  const state = crypto.randomUUID()
  sessionStorage.setItem(STATE_KEY, state)
  const q = new URLSearchParams({
    client_id: GOOGLE_CLIENT_ID, redirect_uri: redirectUri(), response_type: 'token',
    scope: SCOPE, include_granted_scopes: 'true', state,
    ...(silent ? { prompt: 'none' } : {}),
  })
  location.assign(`https://accounts.google.com/o/oauth2/v2/auth?${q}`)
}

export function signOut() {
  const t = readToken()
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(SIGNED_KEY)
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
    return error === 'access_denied' ? '没有完成授权。' : `登录失败：${error}`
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

let rootId: string | undefined
async function root(): Promise<string> {
  if (rootId) return rootId
  const [found] = await list(`mimeType='${FOLDER_MIME}' and trashed=false and appProperties has { key='instaexplain' and value='root' }`)
  if (!found) throw new Error('Google Drive 里还没有 MarkRead 的数据。请先在电脑上的插件里连接 Google Drive 并同步一次；如果已经同步过，检查手机版的 Client ID 是否和插件在同一个 Google Cloud 项目里。')
  return rootId = found.id
}
const fileIn = async (name: string) => (await list(`'${await root()}' in parents and trashed=false and name='${name}'`))[0]

const visible = (records: SavedPageEntry[]) => records
  .filter((p) => p && p.id && !p.deleted && p.driveFileId)
  .sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))

/** The list of saved pages, as the extension last synced it (deleted ones dropped, newest first). */
export async function fetchPages(): Promise<SavedPageEntry[]> {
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
  if (!rec) throw new Error('Drive 上找不到这篇文章，可能已经删除了。')
  if (!overwrite && rec.contentAt && rec.contentAt !== from) throw new ChangedElsewhere()
  const html = buildCleanHtml(art)
  await api(`/upload/drive/v3/files/${rec.driveFileId}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'text/html; charset=UTF-8' }, body: html })
  return updatePage(art.id, { title: art.title, edited: true, contentAt: Math.max(Date.now(), (rec.contentAt ?? 0) + 1), size: new Blob([html]).size })
}

/** Read, change and write back pages.json; `change` edits records in place and returns the ones it touched. */
async function editRecords(change: (records: SavedPageEntry[]) => SavedPageEntry[]): Promise<SavedPageEntry[]> {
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
  const file = await fileIn('highlights.json')
  if (!file) return { data: emptyHighlights() }
  const raw = await (await api(`/drive/v3/files/${file.id}?alt=media`)).json() as Partial<HighlightsFile>
  return { id: file.id, data: { version: 1, marks: raw.marks ?? {}, tombstones: raw.tombstones ?? {} } }
}

/**
 * Two-way highlight sync: merges this device's copy with Drive's, uploads the result when it
 * differs from what Drive has, and returns it (the new local copy).
 */
export async function syncHighlights(mine: HighlightsFile): Promise<HighlightsFile> {
  const remote = await remoteHighlights()
  const merged = mergeHighlights(mine, remote.data)
  if (stable(merged) === stable(remote.data)) return merged
  await putJson('highlights.json', remote.id, merged)
  return merged
}

async function putJson(name: string, id: string | undefined, data: unknown) {
  const body = JSON.stringify(data)
  if (id) {
    await api(`/upload/drive/v3/files/${id}?uploadType=media`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body })
    return
  }
  const boundary = 'mr' + crypto.randomUUID()
  const meta = JSON.stringify({ name, mimeType: 'application/json', parents: [await root()] })
  await api('/upload/drive/v3/files?uploadType=multipart', {
    method: 'POST', headers: { 'Content-Type': `multipart/related; boundary=${boundary}` },
    body: `--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: application/json\r\n\r\n${body}\r\n--${boundary}--`,
  })
}

async function remoteInbox(): Promise<{ id?: string; items: InboxItem[] }> {
  const file = await fileIn(INBOX_FILE)
  if (!file) return { items: [] }
  const raw = await (await api(`/drive/v3/files/${file.id}?alt=media`)).json() as Partial<InboxFile>
  return { id: file.id, items: raw.items ?? [] }
}
/** Links waiting to be saved by the computer (and recent outcomes). */
export const fetchInbox = async () => (await remoteInbox()).items
/** Change the queue: `change` gets Drive's items and returns the ones to merge in (with a fresh updatedAt). */
export async function editInbox(change: (items: InboxItem[]) => InboxItem[]): Promise<InboxItem[]> {
  const remote = await remoteInbox()
  const merged = mergeInbox(remote.items, change(remote.items))
  await putJson(INBOX_FILE, remote.id, { version: 1, items: merged } satisfies InboxFile)
  return merged
}

export const fetchText = async (fileId: string) => (await api(`/drive/v3/files/${fileId}?alt=media`)).text()
export const fetchBlob = async (fileId: string) => (await api(`/drive/v3/files/${fileId}?alt=media`)).blob()

/** Two-way reading-progress sync (reading.json): merges, uploads when Drive is behind, returns the merged positions. */
export async function syncReading(mine: Record<string, ReadingEntry>): Promise<Record<string, ReadingEntry>> {
  const file = await fileIn(READING_FILE)
  const remote = file ? ((await (await api(`/drive/v3/files/${file.id}?alt=media`)).json()) as Partial<ReadingFile>).pos ?? {} : {}
  const merged = mergeReading(mine, remote)
  if (Object.keys(merged).length && !sameReading(merged, remote)) await putJson(READING_FILE, file?.id, { version: 1, pos: merged } satisfies ReadingFile)
  return merged
}
