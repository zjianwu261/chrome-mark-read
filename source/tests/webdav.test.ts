import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { beforeEach, test } from 'node:test'
import { WEBDAV_CONFIG_KEY, connectWebDav, disconnect, downloadPage, syncNow } from '../src/background/drive'
import type { SavedPageEntry } from '../src/shared/messages'
import { WebDavClient, isDavFile, parsePropfind } from '../src/shared/webdav'
import { fakeChrome } from './fakes'
import { deleteArticle, getArticle, putArticle, resetIdb } from './fakeIdb'

/** Minimal in-memory WebDAV server (behaves like 坚果云: MKCOL, PROPFIND Depth:1, GET, PUT, DELETE, HEAD). */
class FakeWebDav {
  dirs = new Set<string>([''])
  files = new Map<string, { body: string; etag: string }>()
  log: string[] = []
  lastTargetHeader?: string
  readonly base = 'https://dav.jianguoyun.com/dav/'

  fetch = async (input: string, init: RequestInit = {}): Promise<Response> => {
    const headers = new Headers(init.headers)
    const target = headers.get('X-WebDAV-Target')
    this.lastTargetHeader = target ?? undefined
    const u = new URL(target ?? input)
    const method = (init.method ?? 'GET').toUpperCase()
    const basePath = new URL(this.base).pathname.replace(/\/+$/, '')
    const rel = decodeURIComponent(u.pathname).replace(/\/+$/, '').slice(basePath.length).replace(/^\/+/, '')
    this.log.push(`${method} ${rel}`)
    const auth = headers.get('Authorization')
    if (!auth?.startsWith('Basic ')) return new Response('Unauthorized', { status: 401 })

    if (method === 'MKCOL') {
      if (this.dirs.has(rel)) return new Response('', { status: 405 })
      this.dirs.add(rel)
      return new Response('', { status: 201 })
    }
    if (method === 'PROPFIND') {
      if (!this.dirs.has(rel)) return new Response('', { status: 404 })
      const prefix = rel ? rel + '/' : ''
      const children: string[] = []
      children.push(`<d:response><d:href>${basePath}/${rel ? rel.split('/').map(encodeURIComponent).join('/') + '/' : ''}</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>`)
      for (const [p, f] of this.files) {
        if (!p.startsWith(prefix)) continue
        const rest = p.slice(prefix.length)
        if (rest.includes('/')) continue
        const href = `${basePath}/${p.split('/').map(encodeURIComponent).join('/')}`
        children.push(`<d:response><d:href>${href}</d:href><d:propstat><d:prop><d:resourcetype/><d:getetag>"${f.etag}"</d:getetag></d:prop></d:propstat></d:response>`)
      }
      return new Response(`<?xml version="1.0" encoding="utf-8"?><d:multistatus xmlns:d="DAV:">${children.join('')}</d:multistatus>`, { status: 207 })
    }
    if (method === 'PUT') {
      const body = init.body instanceof Blob ? await init.body.text() : String(init.body ?? '')
      const etag = createHash('md5').update(body).digest('hex')
      this.files.set(rel, { body, etag })
      return new Response('', { status: 201, headers: { ETag: `"${etag}"` } })
    }
    if (method === 'GET') {
      const f = this.files.get(rel)
      if (!f) return new Response('', { status: 404 })
      return new Response(f.body, { status: 200, headers: { ETag: `"${f.etag}"` } })
    }
    if (method === 'HEAD') {
      const f = this.files.get(rel)
      if (!f) return new Response('', { status: 404 })
      return new Response(null, { status: 200, headers: { ETag: `"${f.etag}"` } })
    }
    if (method === 'DELETE') {
      if (!this.files.has(rel)) return new Response('', { status: 404 })
      this.files.delete(rel)
      return new Response('', { status: 204 })
    }
    return new Response('', { status: 405 })
  }
}

beforeEach(() => { resetIdb() })

test('parsePropfind decodes Jianguoyun XML entries and skips the directory itself', () => {
  const xml = `<?xml version="1.0" encoding="utf-8"?>
  <d:multistatus xmlns:d="DAV:">
    <d:response><d:href>/dav/MarkRead/</d:href><d:propstat><d:prop><d:resourcetype><d:collection/></d:resourcetype></d:prop></d:propstat></d:response>
    <d:response><d:href>/dav/MarkRead/pages.json</d:href><d:propstat><d:prop><d:resourcetype/><d:getetag>"abc123"</d:getetag></d:prop></d:propstat></d:response>
    <d:response><d:href>/dav/MarkRead/%E7%AC%94%E8%AE%B0.html</d:href><d:propstat><d:prop><d:resourcetype/><d:getetag>W/"xyz"</d:getetag></d:prop></d:propstat></d:response>
  </d:multistatus>`
  const items = parsePropfind(xml, 'https://dav.jianguoyun.com/dav/', 'MarkRead')
  assert.deepEqual(items.map((x) => [x.name, x.path, x.etag]), [
    ['pages.json', 'MarkRead/pages.json', 'abc123'],
    ['笔记.html', 'MarkRead/笔记.html', 'xyz'],
  ])
})

test('WebDavClient forwards via X-WebDAV-Target when proxyUrl is configured', async () => {
  const dav = new FakeWebDav()
  const seenUrls: string[] = []
  globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
    seenUrls.push(input)
    return dav.fetch(input, init)
  }) as typeof fetch
  const client = new WebDavClient({ url: dav.base, username: 'alice@163.com', password: 'secret', proxyUrl: 'https://proxy.example.com/api/webdav' })
  await client.ensureDir('MarkRead')
  await client.put('MarkRead/test.json', '{"ok":1}', 'application/json')
  assert.equal(seenUrls[0], 'https://proxy.example.com/api/webdav')
  assert.equal(dav.lastTargetHeader, 'https://dav.jianguoyun.com/dav/MarkRead/test.json')
  assert.equal(await client.getText('MarkRead/test.json'), '{"ok":1}')
})

test('connectWebDav syncs articles, notes, highlights, reading progress, downloads back, and deletes cleanly', async () => {
  const dav = new FakeWebDav()
  globalThis.fetch = dav.fetch as typeof fetch
  const existing: SavedPageEntry = {
    id: 'p1', title: '测试文章', url: 'https://ex.com/1', siteName: 'ex',
    savedAt: '2026-12-28T00:00:00Z', size: 10, driveFileId: 'old-google-id', updatedAt: 100,
  }
  const c = fakeChrome({
    svMigrated: true,
    savedPages: [existing],
    'web-highlights:https://ex.com/1': { m1: { start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 2 }, text: '测试', updatedAt: 100 } },
    'readPos:saved:p1': { ratio: 0.42, at: 500 },
  })
  await putArticle({ id: 'p1', title: '测试文章', url: 'https://ex.com/1', siteName: 'ex', byline: '', content: '<p>正文内容</p>', savedAt: '2026-12-28T00:00:00Z' })

  // Connecting Jianguoyun re-queues local pages previously linked to Google Drive and uploads them to WebDAV
  const st = await connectWebDav({ url: dav.base, username: 'alice@163.com', password: 'app-password' })
  assert.equal(st.connected, true)
  assert.equal(st.provider, 'webdav')
  assert.equal(st.email, 'alice@163.com')

  const [synced] = c.storage.local.data.savedPages as SavedPageEntry[]
  assert.ok(isDavFile(synced.driveFileId), 'page got a dav: file id')
  assert.ok(!synced.pending)
  assert.ok(dav.files.has('MarkRead/pages.json'))
  assert.ok(dav.files.has('MarkRead/highlights.json'))
  assert.ok(dav.files.has('MarkRead/reading.json'))

  // Drop local copy and download it back from Jianguoyun
  await deleteArticle('p1')
  const dl = await downloadPage('p1')
  assert.equal(dl.ok, true)
  assert.match((await getArticle('p1'))!.content, /<p>正文内容<\/p>/)

  // Soft-deleting removes the remote file from Jianguoyun on next sync
  const remotePath = synced.driveFileId!.slice(4)
  assert.ok(dav.files.has(remotePath))
  ;(c.storage.local.data.savedPages as SavedPageEntry[])[0] = { ...synced, deleted: true, updatedAt: Date.now() + 10 }
  await syncNow()
  assert.equal(dav.files.has(remotePath), false)

  // Disconnecting clears the saved password while preserving URL and username
  const off = await disconnect()
  assert.equal(off.connected, false)
  const savedCfg = c.storage.local.data[WEBDAV_CONFIG_KEY] as { url: string; username: string; password: string }
  assert.equal(savedCfg.username, 'alice@163.com')
  assert.equal(savedCfg.password, '')
})
