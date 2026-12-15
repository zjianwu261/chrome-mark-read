/**
 * Google sign-in (OAuth implicit flow by full-page redirect: works inside an iOS home-screen app,
 * where pop-ups don't) and read-only access to the extension's Drive folder.
 *
 * Drive layout (written by the extension, see src/background/drive.ts):
 *   My Drive/MarkRead/            folder with appProperties instaexplain=root
 *     pages.json                  {version:1, records:[SavedPageEntry]}
 *     pages/<day>_<title>.html    one per article (record.driveFileId), .pdf for imported PDFs
 */
import { GOOGLE_CLIENT_ID } from './config'
import type { SavedPageEntry } from '../shared/messages'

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

async function api(path: string): Promise<Response> {
  const t = readToken()
  if (!t) throw new NeedAuth('登录已过期')
  const res = await fetch('https://www.googleapis.com' + path, { headers: { Authorization: `Bearer ${t.access}` } })
  if (res.status === 401) { localStorage.removeItem(TOKEN_KEY); throw new NeedAuth('登录已过期') }
  if (!res.ok) throw new Error(`Drive 请求失败（${res.status}）`)
  return res
}

async function list(q: string): Promise<{ id: string; name: string }[]> {
  const res = await api(`/drive/v3/files?spaces=drive&fields=${encodeURIComponent('files(id,name)')}&q=${encodeURIComponent(q)}`)
  return (await res.json()).files ?? []
}

/** The list of saved pages, as the extension last synced it (deleted ones dropped, newest first). */
export async function fetchPages(): Promise<SavedPageEntry[]> {
  const [root] = await list(`mimeType='${FOLDER_MIME}' and trashed=false and appProperties has { key='instaexplain' and value='root' }`)
  if (!root) throw new Error('Google Drive 里还没有 MarkRead 的数据。请先在电脑上的插件里连接 Google Drive 并同步一次；如果已经同步过，检查手机版的 Client ID 是否和插件在同一个 Google Cloud 项目里。')
  const [file] = (await list(`'${root.id}' in parents and trashed=false and name='pages.json'`))
  if (!file) return []
  const data = await (await api(`/drive/v3/files/${file.id}?alt=media`)).json() as { records?: SavedPageEntry[] }
  return (data.records ?? [])
    .filter((p) => p && p.id && !p.deleted && p.driveFileId)
    .sort((a, b) => (b.savedAt ?? '').localeCompare(a.savedAt ?? ''))
}

export const fetchText = async (fileId: string) => (await api(`/drive/v3/files/${fileId}?alt=media`)).text()
export const fetchBlob = async (fileId: string) => (await api(`/drive/v3/files/${fileId}?alt=media`)).blob()
