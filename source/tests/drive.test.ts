import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { FakeDrive, fakeChrome } from './fakes'
import { getArticle, putArticle, putRecords, resetIdb } from './fakeIdb'
import { CUSTOM_CLIENT_ID_KEY, connect, disconnect, downloadPage, scheduleSync, syncNow } from '../src/background/drive'
import { buildCleanHtml } from '../src/background/pageHtml'

const page = (id: string, extra: object = {}) => ({ id, title: id, url: `https://ex.com/${id}`, siteName: '', savedAt: '2026-01-01T00:00:00Z', size: 1, driveFileId: 'file-' + id, updatedAt: 100, ...extra })
const mark = (text: string, updatedAt = 100, extra: object = {}) => ({ start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 1 }, text, updatedAt, ...extra })
let drive: FakeDrive
const start = (local: Record<string, unknown> = {}) =>
  fakeChrome({ driveState: { connected: true, status: '' }, __driveTest: { base: 'https://drive.test', token: 't', debounceMs: 5 }, svMigrated: true, ...local })
const recs = () => drive.json<{ records: Record<string, unknown>[] }>('pages.json').records

beforeEach(() => { resetIdb(); drive = new FakeDrive(); globalThis.fetch = drive.fetch as typeof fetch })

for (const [what, status] of [['server error', 500], ['no network', 0]] as const) {
  test(`a failed download (${what}) never overwrites Drive with the local copy`, async () => {
    start({ savedPages: [page('a')], 'web-highlights:https://ex.com/a': { m1: mark('local') } })
    drive.put('pages.json', { version: 1, records: [page('a'), page('phone')] })
    drive.put('highlights.json', { version: 1, marks: { 'https://ex.com/z': { z: mark('from phone') } }, tombstones: {} })
    const ids = [...drive.byName('pages.json'), ...drive.byName('highlights.json')].map((f) => f.id)
    drive.fail = (m, p) => m === 'GET' && ids.some((id) => p.endsWith('/' + id)) ? status : undefined
    const state = await syncNow()
    assert.ok(state.lastError)
    assert.deepEqual(recs().map((r) => r.id), ['a', 'phone'])
    assert.ok(drive.json<{ marks: object }>('highlights.json').marks['https://ex.com/z' as never])
    drive.fail = undefined
    assert.equal((await syncNow()).lastError, undefined)
    assert.ok(drive.json<{ marks: object }>('highlights.json').marks['https://ex.com/a' as never])
  })
}

test('a field cleared on the phone (rating, folder, archived) is cleared here too', async () => {
  const c = start({ savedPages: [page('a', { rating: 5, folder: 'F', archived: true })] })
  drive.put('pages.json', { version: 1, records: [page('a', { updatedAt: 200 })] })
  await syncNow()
  const [p] = c.storage.local.data.savedPages as Record<string, unknown>[]
  assert.equal(p.rating, undefined); assert.equal(p.folder, undefined); assert.equal(p.archived, undefined)
})

test('a text edited on the phone replaces the copy on this computer', async () => {
  const c = start({ savedPages: [page('a', { contentAt: 50 })] })
  const art = { id: 'a', title: 'a', url: 'https://ex.com/a', siteName: '', byline: '', savedAt: '2026-01-01T00:00:00Z' }
  await putArticle({ ...art, content: '<p>old</p>' } as never)
  drive.add({ id: 'file-a', name: 'a.html', parent: 'pages', body: buildCleanHtml({ ...art, title: 'New', content: '<p>new</p>' }) })
  drive.put('pages.json', { version: 1, records: [page('a', { title: 'New', edited: true, contentAt: 200, updatedAt: 200 })] })
  await syncNow()
  const [p] = c.storage.local.data.savedPages as Record<string, unknown>[]
  assert.deepEqual([p.title, p.edited, await getArticle('a')], ['New', true, undefined])
  assert.equal((await downloadPage('a')).ok, true)
  assert.match((await getArticle('a') as unknown as { content: string }).content, /<p>new<\/p>/)
})

test('a highlight made while the sync is running is kept, and goes up soon after', async () => {
  const url = 'https://ex.com/a', key = 'web-highlights:' + url
  const c = start({ [key]: { m1: mark('one') } })
  c.storage.onChanged.addListener((ch, area) => { if (area === 'local' && Object.keys(ch).some((k) => k.startsWith('web-highlights:'))) void scheduleSync() })
  drive.put('highlights.json', { version: 1, marks: { [url]: { r: mark('remote') } }, tombstones: {} })
  const id = drive.byName('highlights.json')[0].id
  let downloaded = false
  drive.before = (m, p) => { if (m === 'GET' && p.endsWith(id)) downloaded = true }
  // The sync takes its copy of the local marks right after that download: add one just behind its back.
  const get = c.storage.local.get.bind(c.storage.local)
  let snapped = false
  c.storage.local.get = async (k) => {
    const r = await get(k)
    if (k === null && !snapped && downloaded) { snapped = true; queueMicrotask(() => { (c.storage.local.data[key] as Record<string, unknown>).m2 = mark('made meanwhile', 300) }) }
    return r
  }
  await syncNow()
  assert.ok(snapped)
  assert.deepEqual(Object.keys(c.storage.local.data[key] as object).sort(), ['m1', 'm2', 'r'])
})

test('a change during a sync triggers another one', async () => {
  const c = start({ savedPages: [page('a')] })
  drive.put('pages.json', { version: 1, records: [page('a')] })
  let once = false
  drive.before = () => { if (!once) { once = true; void scheduleSync() } }
  await syncNow()
  const n = drive.log.length
  await new Promise((r) => setTimeout(r, 60))
  assert.ok(drive.log.length > n)
  const after = drive.log.length
  await new Promise((r) => setTimeout(r, 60))
  assert.equal(drive.log.length, after, 'and then it settles')
  void c
})

test('an upload that fails for a moment does not leave a second copy on Drive', async () => {
  start({ savedPages: [page('a', { pending: true, driveFileId: 'old' })] })
  await putArticle({ id: 'a', title: 'a', url: 'https://ex.com/a', siteName: '', byline: '', content: '<p>x</p>', savedAt: '2026-01-01T00:00:00Z' } as never)
  drive.add({ id: 'old', name: 'a.html', parent: 'pages', body: 'old' })
  drive.fail = (m, p) => m === 'PATCH' && p.endsWith('/old') ? 503 : undefined
  await syncNow()
  assert.equal([...drive.files.values()].filter((f) => f.parent === 'pages').length, 1)
  drive.fail = undefined
  await syncNow()
  assert.match(drive.files.get('old')!.body, /<p>x<\/p>/)
  // Really gone from Drive: a new file is made.
  const c = start({ savedPages: [page('a', { pending: true, driveFileId: 'missing' })] })
  await syncNow()
  assert.notEqual((c.storage.local.data.savedPages as { driveFileId: string }[])[0].driveFileId, 'missing')
})

test('an unchanged sync writes nothing and skips history files it already has', async () => {
  const c = start({ savedPages: [page('a')], 'web-highlights:u': { m: mark('x') }, 'readPos:saved:a': { ratio: 0.5, at: 5 } })
  await putRecords('history', [{ id: 'h', at: '2026-01-02T00:00:00Z', updatedAt: 1, text: 't', answer: 'a', action: '', kind: 'ai', url: '', title: '' } as never])
  await syncNow(); await syncNow()
  const rev = c.storage.local.data.pagesRev
  drive.log = []
  await syncNow()
  assert.equal(drive.count(/^(POST|PATCH)/), 0)
  assert.equal(c.storage.local.data.pagesRev, rev)
  const h = drive.byName('history-2026-01.json')[0].id
  assert.equal(drive.count(new RegExp(h)), 0)
})

test('web OAuth (other Google account / custom Client ID / Edge fallback) connects, stores email, and disconnects cleanly', async () => {
  const seenAuthUrls: string[] = []
  const revoked: string[] = []
  const c = fakeChrome({ svMigrated: true }) as unknown as Record<string, unknown>
  let getAuthErr: string | undefined
  c.identity = {
    getRedirectURL: () => 'https://ext.chromiumapp.org/',
    async getAuthToken() { throw new Error(getAuthErr ?? 'OAuth2 not supported') },
    async removeCachedAuthToken() {},
    async launchWebAuthFlow({ url }: { url: string; interactive: boolean }) {
      seenAuthUrls.push(url)
      const q = new URL(url).searchParams
      return `${q.get('redirect_uri')}#access_token=web-tok-1&expires_in=3600&state=${q.get('state')}`
    },
  }
  globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
    const u = new URL(input)
    if (u.hostname === 'oauth2.googleapis.com' && u.pathname === '/revoke') {
      revoked.push(u.searchParams.get('token') ?? '')
      return new Response('', { status: 200 })
    }
    if (u.pathname === '/drive/v3/about') return Response.json({ user: { emailAddress: 'other@gmail.com' } })
    return drive.fetch('https://drive.test' + u.pathname + u.search, init)
  }) as typeof fetch

  // 1. Default connect on Edge/Brave (getAuthToken unsupported) falls back to launchWebAuthFlow
  const st1 = await connect()
  assert.equal(st1.connected, true)
  assert.equal(st1.authMode, 'web')
  assert.equal(st1.email, 'other@gmail.com')
  assert.equal(new URL(seenAuthUrls[0]).searchParams.get('prompt'), 'select_account')

  // Disconnect revokes web token and clears state
  const stOff = await disconnect()
  assert.equal(stOff.connected, false)
  assert.deepEqual(revoked, ['web-tok-1'])

  // 2. Explicit user cancel in Chrome does NOT fall back to web flow
  seenAuthUrls.length = 0
  getAuthErr = 'The user did not approve access'
  const stCancel = await connect()
  assert.equal(stCancel.connected, false)
  assert.equal(seenAuthUrls.length, 0)

  // 3. Custom Client ID always uses launchWebAuthFlow with that Client ID
  await (c.storage as { local: { set: (o: object) => Promise<void> } }).local.set({ [CUSTOM_CLIENT_ID_KEY]: 'my-custom.apps.googleusercontent.com' })
  const stCustom = await connect()
  assert.equal(stCustom.connected, true)
  assert.equal(stCustom.authMode, 'web')
  assert.equal(new URL(seenAuthUrls[0]).searchParams.get('client_id'), 'my-custom.apps.googleusercontent.com')
})

test('switching to a different Google account wipes previous local cache while keeping device prefs', async () => {
  const c = fakeChrome({
    svMigrated: true,
    lastCloudAccount: 'google:alice@gmail.com',
    readerPrefs: { theme: 'dark', size: 19 },
    savedPages: [{ id: 'alice-p1', title: 'Alice Page', url: 'https://alice.test/1', siteName: 'Alice', savedAt: '2026-12-28T00:00:00Z', size: 10, updatedAt: 100 }],
    'web-highlights:https://alice.test/1': { h1: { start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 5 }, text: 'Alice', updatedAt: 100 } },
    'readPos:saved:alice-p1': { ratio: 0.5, at: 100 },
  }) as unknown as Record<string, unknown>
  c.identity = {
    getRedirectURL: () => 'https://ext.chromiumapp.org/',
    async getAuthToken() { return { token: 'bob-tok' } },
    async removeCachedAuthToken() {},
  }
  await putArticle({ id: 'alice-p1', title: 'Alice Page', url: 'https://alice.test/1', siteName: 'Alice', byline: '', content: '<p>Alice secret</p>', savedAt: '2026-12-28T00:00:00Z' })

  const bobDrive = new FakeDrive()
  bobDrive.put('pages.json', { version: 1, records: [{ id: 'bob-p1', title: 'Bob Page', url: 'https://bob.test/1', siteName: 'Bob', savedAt: '2026-12-28T01:00:00Z', size: 20, driveFileId: 'bob-f1', updatedAt: 200 }] })
  globalThis.fetch = (async (input: string, init: RequestInit = {}) => {
    const u = new URL(input)
    if (u.pathname === '/drive/v3/about') return Response.json({ user: { emailAddress: 'bob@gmail.com' } })
    return bobDrive.fetch('https://drive.test' + u.pathname + u.search, init)
  }) as typeof fetch

  const st = await connect()
  assert.equal(st.connected, true)
  assert.equal(st.email, 'bob@gmail.com')

  const data = (c.storage as { local: { data: Record<string, unknown> } }).local.data
  assert.deepEqual(data.readerPrefs, { theme: 'dark', size: 19 })
  assert.equal(data['web-highlights:https://alice.test/1'], undefined)
  assert.equal(data['readPos:saved:alice-p1'], undefined)
  assert.equal(await getArticle('alice-p1'), undefined)
  const pages = data.savedPages as { id: string }[]
  assert.deepEqual(pages.map((p) => p.id), ['bob-p1'])
})
