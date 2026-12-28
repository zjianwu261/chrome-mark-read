/**
 * Lightweight WebDAV client (works in both Chrome extension service worker and browser PWA, no DOMParser needed).
 * Designed for 坚果云 (Jianguoyun: https://dav.jianguoyun.com/dav/) and any standard WebDAV server (NAS / Alist / Nextcloud).
 *
 * When `proxyUrl` is provided (for browser PWA talking to servers without CORS like 坚果云), requests are sent to
 * `proxyUrl` with header `X-WebDAV-Target: <full target URL>` so a stateless edge proxy can add CORS headers.
 */
export const JIANGUOYUN_URL = 'https://dav.jianguoyun.com/dav/'
export const DAV_FILE_PREFIX = 'dav:'

export interface WebDavConfig {
  /** Base WebDAV URL, e.g. https://dav.jianguoyun.com/dav/ */
  url: string
  username: string
  password: string
  /** Subfolder under the WebDAV root (default 'MarkRead'). */
  folder?: string
  /** Optional CORS proxy endpoint for PWA (EdgeOne / Cloudflare Worker). */
  proxyUrl?: string
}

export interface WebDavEntry {
  name: string
  /** Path relative to the WebDAV base URL, e.g. MarkRead/pages.json */
  path: string
  isDir: boolean
  etag?: string
  lastModified?: string
}

export class WebDavAuthError extends Error {}
export class WebDavHttpError extends Error {
  constructor(readonly status: number, message?: string) {
    super(message ?? (status === 429 || status === 503
      ? '坚果云 / WebDAV 请求过于频繁，请稍后再试'
      : status === 507 ? 'WebDAV 空间或本月流量已用完' : `WebDAV 请求失败（${status}）`))
  }
}

export const isDavFile = (id?: string) => !!id && id.startsWith(DAV_FILE_PREFIX)
export const isGoogleDriveFile = (id?: string) => !!id && !id.startsWith(DAV_FILE_PREFIX)
export const davPathOf = (id: string) => id.startsWith(DAV_FILE_PREFIX) ? id.slice(DAV_FILE_PREFIX.length) : id
export const davIdOf = (path: string) => DAV_FILE_PREFIX + path.replace(/^\/+/, '')

function base64Utf8(s: string): string {
  const bytes = new TextEncoder().encode(s)
  let bin = ''
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(bin)
}

/** Normalize base URL so it always ends with a single '/'. */
export function normalizeDavBase(raw: string): string {
  const s = raw.trim()
  if (!s) return JIANGUOYUN_URL
  const withProto = /^https?:\/\//i.test(s) ? s : 'https://' + s
  return withProto.replace(/\/+$/, '') + '/'
}

/** Encode a relative path segment-by-segment while keeping '/' separators. */
export function encodeDavPath(rel: string): string {
  return rel.replace(/^\/+/, '').split('/').filter(Boolean).map((seg) => encodeURIComponent(seg)).join('/')
}

/** Decode XML entities in href/etag text. */
const decodeXml = (s: string) =>
  s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")

/** Parse a PROPFIND Depth:1 XML multistatus body without DOMParser (service-worker safe). */
export function parsePropfind(xml: string, baseUrl: string, dirPath: string): WebDavEntry[] {
  const basePath = new URL(baseUrl).pathname.replace(/\/+$/, '')
  const normDir = dirPath.replace(/^\/+|\/+$/g, '')
  const out: WebDavEntry[] = []
  const responses = xml.match(/<(?:[\w-]+:)?response\b[\s\S]*?<\/(?:[\w-]+:)?response>/gi) ?? []
  for (const block of responses) {
    const hrefRaw = /<(?:[\w-]+:)?href\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?href>/i.exec(block)?.[1]?.trim()
    if (!hrefRaw) continue
    let pathname = decodeXml(hrefRaw)
    try {
      if (/^https?:\/\//i.test(pathname)) pathname = new URL(pathname).pathname
    } catch { /* keep as path */ }
    try { pathname = decodeURIComponent(pathname) } catch { /* leave undecodable sequences */ }
    const clean = pathname.replace(/\/+$/, '')
    let rel = clean.startsWith(basePath + '/') ? clean.slice(basePath.length + 1)
      : clean === basePath ? '' : clean.replace(/^\/+/, '')
    // Skip the directory itself
    if (!rel || rel === normDir) continue
    const parts = rel.split('/').filter(Boolean)
    const name = parts[parts.length - 1]
    if (!name) continue
    const isDir = /<(?:[\w-]+:)?collection\b/i.test(block)
    const etagRaw = /<(?:[\w-]+:)?getetag\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?getetag>/i.exec(block)?.[1]?.trim()
    const etag = etagRaw ? decodeXml(etagRaw).replace(/^W\//, '').replace(/^"|"$/g, '') : undefined
    const modRaw = /<(?:[\w-]+:)?getlastmodified\b[^>]*>([\s\S]*?)<\/(?:[\w-]+:)?getlastmodified>/i.exec(block)?.[1]?.trim()
    const lastModified = modRaw ? decodeXml(modRaw) : undefined
    out.push({ name, path: rel, isDir, etag, lastModified })
  }
  return out
}

const PROPFIND_BODY = '<?xml version="1.0" encoding="utf-8"?><d:propfind xmlns:d="DAV:"><d:prop><d:resourcetype/><d:getetag/><d:getlastmodified/></d:prop></d:propfind>'

export class WebDavClient {
  readonly base: string
  readonly folder: string
  private readonly auth: string
  private readonly proxyUrl?: string
  private readonly ensured = new Set<string>()

  constructor(cfg: WebDavConfig) {
    this.base = normalizeDavBase(cfg.url)
    this.folder = (cfg.folder ?? 'MarkRead').replace(/^\/+|\/+$/g, '') || 'MarkRead'
    this.auth = 'Basic ' + base64Utf8(`${cfg.username}:${cfg.password}`)
    this.proxyUrl = cfg.proxyUrl?.trim() || undefined
  }

  private targetUrl(relPath: string, trailingSlash = false): string {
    const encoded = encodeDavPath(relPath)
    return this.base + encoded + (encoded && trailingSlash ? '/' : '')
  }

  private async request(method: string, relPath: string, opts: {
    body?: string | Blob
    headers?: Record<string, string>
    trailingSlash?: boolean
    allowStatuses?: number[]
  } = {}): Promise<Response> {
    const target = this.targetUrl(relPath, opts.trailingSlash)
    const headers: Record<string, string> = { Authorization: this.auth, ...opts.headers }
    let url = target
    if (this.proxyUrl) {
      url = this.proxyUrl
      headers['X-WebDAV-Target'] = target
    }
    const res = await fetch(url, { method, headers, body: opts.body })
    if (res.status === 401 || res.status === 403) {
      throw new WebDavAuthError('WebDAV 账号或应用密码无效（坚果云请在网页版「安全选项 → 第三方应用管理」生成应用密码）')
    }
    if (!res.ok && !opts.allowStatuses?.includes(res.status)) {
      throw new WebDavHttpError(res.status)
    }
    return res
  }

  /** Create a folder if it doesn't exist yet (cached per client instance). */
  async ensureDir(relPath: string): Promise<string> {
    const norm = relPath.replace(/^\/+|\/+$/g, '')
    if (!norm || this.ensured.has(norm)) return norm
    const segments = norm.split('/')
    let cur = ''
    for (const seg of segments) {
      cur = cur ? `${cur}/${seg}` : seg
      if (this.ensured.has(cur)) continue
      // 201 = created, 405/200/204/301 = already exists, 409 = parent conflict/exists on some servers
      await this.request('MKCOL', cur, { trailingSlash: true, allowStatuses: [200, 201, 204, 301, 405] })
      this.ensured.add(cur)
    }
    return norm
  }

  /** List direct children of a folder (returns [] if folder does not exist yet). */
  async list(relPath: string): Promise<WebDavEntry[]> {
    const res = await this.request('PROPFIND', relPath, {
      trailingSlash: true,
      headers: { Depth: '1', 'Content-Type': 'application/xml; charset=utf-8' },
      body: PROPFIND_BODY,
      allowStatuses: [207, 404],
    })
    if (res.status === 404) return []
    const xml = await res.text()
    return parsePropfind(xml, this.base, relPath)
  }

  async getText(relPath: string): Promise<string | undefined> {
    const res = await this.request('GET', relPath, { allowStatuses: [404] })
    if (res.status === 404) return undefined
    return res.text()
  }

  async getBlob(relPath: string): Promise<Blob> {
    const res = await this.request('GET', relPath)
    return res.blob()
  }

  async put(relPath: string, body: string | Blob, mime = 'application/octet-stream'): Promise<void> {
    await this.request('PUT', relPath, {
      headers: { 'Content-Type': mime },
      body,
      allowStatuses: [200, 201, 204],
    })
  }

  async remove(relPath: string): Promise<void> {
    await this.request('DELETE', relPath, { allowStatuses: [200, 204, 404] })
  }

  /** Cheap check of a file's ETag / Last-Modified (for inbox polling without downloading). */
  async headStamp(relPath: string): Promise<string | undefined> {
    const res = await this.request('HEAD', relPath, { allowStatuses: [404] })
    if (res.status === 404) return undefined
    return res.headers.get('etag') || res.headers.get('last-modified') || undefined
  }
}
