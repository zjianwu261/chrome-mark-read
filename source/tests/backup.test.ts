import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { clearLocalAccountData } from '../src/background/drive'
import { exportBackup, importBackup } from '../src/shared/backup'
import { listHistory, putHistory } from '../src/shared/history'
import type { SavedPageEntry } from '../src/shared/messages'
import { buildZip, readZip } from '../src/shared/zip'
import { fakeChrome } from './fakes'
import { getArticle, putArticle, resetIdb } from './fakeIdb'

beforeEach(() => { resetIdb() })

test('buildZip and readZip round-trip UTF-8 filenames and binary payloads', async () => {
  const bin = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x00, 0xff, 0x7f])
  const zip = buildZip([
    { name: 'manifest.json', data: '{"ok":true}' },
    { name: 'pages/中文笔记.html', data: '<p>你好世界</p>' },
    { name: 'pages/doc.pdf', data: bin },
  ])
  const files = await readZip(zip)
  assert.equal(new TextDecoder().decode(files.get('manifest.json')), '{"ok":true}')
  assert.equal(new TextDecoder().decode(files.get('pages/中文笔记.html')), '<p>你好世界</p>')
  assert.deepEqual(files.get('pages/doc.pdf'), bin)
})

test('exportBackup and importBackup losslessly migrate articles, image notes, PDFs, highlights, reading pos & history across accounts', async () => {
  const noteImg = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='
  const pdfBytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])
  const pages: SavedPageEntry[] = [
    { id: 'n1', title: '我的贴图笔记', url: 'markread://note/n1', siteName: '笔记', savedAt: '2026-12-28T01:00:00Z', size: 100, tags: ['读书'], edited: true, driveFileId: 'google-n1', updatedAt: 200 },
    { id: 'pdf1', title: '论文.pdf', url: 'markread://pdf/pdf1', siteName: '本地 PDF', kind: 'pdf', savedAt: '2026-12-28T00:00:00Z', size: 8, driveFileId: 'google-pdf1', updatedAt: 150 },
    { id: 'remote1', title: '另一台电脑的文章', url: 'https://ex.com/r1', siteName: 'ex', savedAt: '2026-12-27T00:00:00Z', size: 50, driveFileId: 'google-r1', updatedAt: 120 },
  ]
  const c = fakeChrome({
    savedPages: pages,
    'web-highlights:markread://note/n1': { h1: { start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 2 }, text: '要点', note: '复习', updatedAt: 210 } },
    'readPos:saved:n1': { ratio: 0.65, at: 500 },
    emptyShelves: { star: ['精华'], archive: [] },
  })
  await putArticle({ id: 'n1', title: '我的贴图笔记', url: 'markread://note/n1', siteName: '笔记', byline: '', content: `<p>要点内容</p><p><img src="${noteImg}"></p>`, savedAt: '2026-12-28T01:00:00Z' })
  await putArticle({ id: 'pdf1', title: '论文.pdf', url: 'markread://pdf/pdf1', siteName: '本地 PDF', byline: '', content: '', savedAt: '2026-12-28T00:00:00Z', pdf: new Blob([pdfBytes], { type: 'application/pdf' }) })
  await putHistory([{ id: 'hist1', kind: 'ai', action: '解释', text: 'Raft', answer: '共识算法', url: 'https://ex.com/r1', title: 't', at: '2026-12-28T00:00:00Z', device: 'd1', updatedAt: 300 }])

  // Export with includeRemote downloads the uncached remote1 article first
  const { blob, stats } = await exportBackup({
    includeRemote: true,
    downloadRemote: async (id) => {
      if (id === 'remote1') {
        await putArticle({ id: 'remote1', title: '另一台电脑的文章', url: 'https://ex.com/r1', siteName: 'ex', byline: '', content: '<p>来自云端</p>', savedAt: '2026-12-27T00:00:00Z' })
        return { ok: true }
      }
      return { ok: false }
    },
  })
  assert.deepEqual(stats, { pages: 3, files: 3, missingFiles: 0, highlights: 1, history: 1 })

  // Wipe local account data (as happens when switching to a brand-new account)
  await clearLocalAccountData()
  assert.equal(c.storage.local.data.savedPages, undefined)
  assert.equal(await getArticle('n1'), undefined)

  // Import the backup into the clean account
  const res = await importBackup(await blob.arrayBuffer())
  assert.equal(res.pagesAdded, 3)
  assert.equal(res.filesRestored, 3)
  assert.equal(res.highlightsMerged, 1)
  assert.equal(res.historyMerged, 1)

  // Verify every piece came back intact and queued for upload to the new cloud
  const restoredPages = c.storage.local.data.savedPages as SavedPageEntry[]
  assert.equal(restoredPages.length, 3)
  for (const p of restoredPages) {
    assert.equal(p.driveFileId, undefined, 'old cloud file id stripped')
    assert.equal(p.pending, true, 'queued to upload to new cloud')
  }
  const restoredNote = await getArticle('n1') as { content: string }
  assert.ok(restoredNote.content.includes(noteImg))
  const restoredPdf = await getArticle('pdf1') as { pdf?: Blob }
  assert.deepEqual(new Uint8Array(await restoredPdf.pdf!.arrayBuffer()), pdfBytes)
  const restoredRemote = await getArticle('remote1') as { content: string }
  assert.equal(restoredRemote.content, '<p>来自云端</p>')
  assert.equal((c.storage.local.data['web-highlights:markread://note/n1'] as Record<string, { note?: string }>).h1.note, '复习')
  assert.equal((c.storage.local.data['readPos:saved:n1'] as { ratio: number }).ratio, 0.65)
  assert.deepEqual((await listHistory()).map((h) => h.id), ['hist1'])
})
