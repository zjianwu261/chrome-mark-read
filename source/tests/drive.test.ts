import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { FakeDrive, fakeChrome } from './fakes'
import { getArticle, putArticle, putRecords, resetIdb } from './fakeIdb'
import { downloadPage, scheduleSync, syncNow } from '../src/background/drive'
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
