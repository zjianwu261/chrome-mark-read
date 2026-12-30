import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { syncNow } from '../src/background/drive'
import { buildCleanHtml } from '../src/background/pageHtml'
import { HTML_URL_PREFIX, importFiles, parseImportedHtml } from '../src/shared/importFiles'
import type { SavedPageEntry } from '../src/shared/messages'
import { FakeDrive, fakeChrome } from './fakes'
import { getArticle, resetIdb } from './fakeIdb'

beforeEach(() => { resetIdb() })

test('parseImportedHtml parses standalone HTML (e.g. Pandoc LaTeX export) and MarkRead exports', () => {
  const standalone = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <title>Journal Issue 01</title>
  <meta name="author" content="Jane Doe">
  <style>body { color: red; }</style>
</head>
<body>
  <script>alert(1)</script>
  <h2>Introduction</h2>
  <p>Ubiquitous algorithms shape modern research with <math><msup><mi>x</mi><mn>2</mn></msup></math>.</p>
</body>
</html>`
  const p = parseImportedHtml(standalone, 'issue01.html')
  assert.equal(p.title, 'Journal Issue 01')
  assert.equal(p.byline, 'Jane Doe')
  assert.equal(p.siteName, '本地 HTML')
  assert.equal(p.url, '')
  assert.ok(p.content.includes('<h2>Introduction</h2>'))
  assert.ok(p.content.includes('<math>'))
  assert.ok(!p.content.includes('alert(1)'))

  // Re-importing a MarkRead single-file HTML preserves original metadata and URL.
  const mrHtml = buildCleanHtml({
    id: 'orig-1',
    title: 'Saved Essay',
    url: 'https://example.com/essay',
    siteName: 'Example',
    byline: 'Author A',
    savedAt: '2026-12-30T00:00:00.000Z',
    content: '<p>Hello MarkRead</p>',
  })
  const p2 = parseImportedHtml(mrHtml, 'Saved Essay.html')
  assert.equal(p2.title, 'Saved Essay')
  assert.equal(p2.byline, 'Author A')
  assert.equal(p2.siteName, 'Example')
  assert.equal(p2.url, 'https://example.com/essay')
  assert.equal(p2.content, '<p>Hello MarkRead</p>')
})

test('importFiles imports local HTML as native article, deduplicates, and uploads to Drive', async () => {
  const drive = new FakeDrive()
  const c = fakeChrome(
    { savedPages: [], driveState: { connected: true, status: '已连接' }, __driveTest: { base: 'https://drive.test', token: 't', debounceMs: 5 } },
    { settings: { provider: 'deepseek', apiKey: 'k' } },
  )
  const origFetch = globalThis.fetch
  globalThis.fetch = drive.fetch.bind(drive) as typeof fetch
  try {
    const html = `<!DOCTYPE html><html><head><title>English Journal Vol 1</title><meta name="author" content="Maverick"></head><body><h2>Editorial</h2><p>Resilient institutions foster deliberate craftsmanship.</p></body></html>`
    const file = new File([html], 'vol1.html', { type: 'text/html' })

    const r1 = await importFiles([file], ['英文期刊'])
    assert.equal(r1.failed, false)
    assert.ok(r1.lastId)
    assert.ok(r1.message.includes('已导入 1 个文件'))

    const pages = c.storage.local.data.savedPages as SavedPageEntry[]
    assert.equal(pages.length, 1)
    assert.equal(pages[0].title, 'English Journal Vol 1')
    assert.equal(pages[0].byline, 'Maverick')
    assert.equal(pages[0].kind, undefined) // native article, not pdf/ebook
    assert.ok(pages[0].url.startsWith(HTML_URL_PREFIX))
    assert.deepEqual(pages[0].tags, ['英文期刊'])

    const art = await getArticle(pages[0].id)
    assert.ok(art?.content.includes('Resilient institutions'))

    // Importing the same HTML again skips duplicate cleanly.
    const r2 = await importFiles([file])
    assert.equal(r2.failed, false)
    assert.equal(r2.lastId, pages[0].id)
    assert.ok(r2.message.includes('之前已经导入过'))
    assert.equal((c.storage.local.data.savedPages as SavedPageEntry[]).length, 1)

    // Sync uploads it to Drive cleanly as a native MarkRead HTML page.
    await syncNow()
    const synced = (c.storage.local.data.savedPages as SavedPageEntry[])[0]
    assert.ok(synced.driveFileId)
    assert.ok(!synced.pending)
  } finally {
    globalThis.fetch = origFetch
  }
})
