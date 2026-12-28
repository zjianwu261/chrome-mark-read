import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { downloadPage, syncNow } from '../src/background/drive'
import { tagPages } from '../src/shared/autoTag'
import type { SavedPageEntry } from '../src/shared/messages'
import { NOTE_SITE_NAME, NOTE_URL_PREFIX, createNote, deriveNoteTitle, isNoteEntry } from '../src/shared/notes'
import { byPlace } from '../src/shared/places'
import type { TagQueue } from '../src/shared/tagQueue'
import { FakeDrive, fakeChrome } from './fakes'
import { deleteArticle, getArticle, putArticle, resetIdb } from './fakeIdb'

beforeEach(() => { resetIdb() })

test('deriveNoteTitle: explicit title, first line of text, image-only and empty fallbacks', () => {
  assert.equal(deriveNoteTitle('  我的  读书笔记  ', '<p>正文</p>', '2026-12-28T10:00:00Z'), '我的 读书笔记')
  assert.equal(deriveNoteTitle('', '<p><img src="data:image/png;base64,AAA"></p><p>第一行 &amp; 要点</p><p>第二行</p>', '2026-12-28T10:00:00Z'), '第一行 & 要点')
  assert.equal(deriveNoteTitle('', '<p>' + '字'.repeat(80) + '</p>', '2026-12-28T10:00:00Z').length, 50)
  assert.equal(deriveNoteTitle('', '<p><img src="data:image/webp;base64,AAA"></p>', '2026-12-28T10:00:00Z'), '图片笔记 2026-12-28')
  assert.equal(deriveNoteTitle('', '', '2026-12-28T10:00:00Z'), '未命名笔记 2026-12-28')
})

test('createNote saves to IndexedDB & Inbox, queues AI tags, and round-trips embedded images through Drive', async () => {
  const drive = new FakeDrive()
  const c = fakeChrome({ savedPages: [], driveState: { connected: true, status: '已连接' }, __driveTest: { base: 'https://drive.test', token: 't', debounceMs: 5 } }, { settings: { provider: 'deepseek', apiKey: 'k' } })
  const origFetch = globalThis.fetch
  globalThis.fetch = drive.fetch.bind(drive) as typeof fetch
  try {
    const imgData = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
    const content = `<p>这是一段笔记</p><p><img src="${imgData}"></p>`
    const entry = await createNote({ title: '', content, tags: ['读书', 'PDF·书'] })

    assert.equal(isNoteEntry(entry), true)
    assert.ok(entry.url.startsWith(NOTE_URL_PREFIX))
    assert.equal(entry.siteName, NOTE_SITE_NAME)
    assert.equal(entry.title, '这是一段笔记')
    assert.equal(entry.edited, true)
    assert.equal(entry.pending, true)
    assert.deepEqual(entry.tags, ['读书'])

    // Listed in Inbox
    const pages = c.storage.local.data.savedPages as SavedPageEntry[]
    const places = byPlace(pages, (p) => !!p.done)
    assert.deepEqual(places.inbox.map((p) => p.id), [entry.id])

    // Queued for AI auto-tag (additive because it already has a tag)
    const queue = c.storage.local.data.tagQueue as TagQueue
    assert.deepEqual(queue.items, [{ id: entry.id, add: true }])

    // Local IndexedDB article has the text & image
    const stored = await getArticle(entry.id)
    assert.equal(stored?.content, content)
    assert.equal(stored?.siteName, NOTE_SITE_NAME)

    // Sync to Drive uploads the HTML with the embedded image intact, and another device can download it back
    await syncNow()
    const synced = (c.storage.local.data.savedPages as SavedPageEntry[]).find((p) => p.id === entry.id)!
    assert.ok(synced.driveFileId)
    assert.ok(!synced.pending)

    await deleteArticle(entry.id)
    assert.equal(await getArticle(entry.id), undefined)
    const dl = await downloadPage(entry.id)
    assert.equal(dl.ok, true)
    const restored = await getArticle(entry.id)
    assert.equal(restored?.title, '这是一段笔记')
    assert.equal(restored?.content, content)
    assert.equal(restored?.url, entry.url)
  } finally {
    globalThis.fetch = origFetch
  }
})

test('autoTag extracts text excerpt even when a note starts with a large embedded image', async () => {
  const prompts: string[] = []
  fakeChrome({ savedPages: [{ id: 'n1', title: '架构笔记', url: 'markread://note/n1', siteName: '笔记', savedAt: '2026-12-28T00:00:00Z', size: 1, updatedAt: 1 }] },
    { settings: { provider: 'deepseek', apiKey: 'k' } })
  const hugeImg = `<img src="data:image/webp;base64,${'A'.repeat(350_000)}">`
  await putArticle({ id: 'n1', title: '架构笔记', url: 'markread://note/n1', siteName: '笔记', byline: '', content: `<p>${hugeImg}</p><p>分布式系统的一致性协议 Raft 笔记</p>`, savedAt: '2026-12-28T00:00:00Z' })
  const origFetch = globalThis.fetch
  globalThis.fetch = (async (_u: string, init: RequestInit) => {
    prompts.push(JSON.parse(String(init.body)).messages[0].content)
    return Response.json({ choices: [{ message: { content: '{"1":["技术"]}' } }] })
  }) as typeof fetch
  try {
    const res = await tagPages(['n1'])
    assert.deepEqual(res, { n1: ['技术'] })
    assert.match(prompts[0], /分布式系统的一致性协议 Raft 笔记/)
  } finally {
    globalThis.fetch = origFetch
  }
})
