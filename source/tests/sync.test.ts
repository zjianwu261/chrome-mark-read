import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeChrome } from './fakes'
import { editHighlights, reconcileHighlights, startHighlightSync, urlKey, type HighlightMark } from '../src/shared/sync'

const wait = () => new Promise((r) => setTimeout(r, 20))
const cfiMark = (cfi: string): HighlightMark => ({ start: { path: [-1], offset: 0 }, end: { path: [-1], offset: 0 }, text: cfi, cfi })
const id = (n: number) => JSON.stringify([{ path: [-1], offset: n }, { path: [-1], offset: n + 1 }])
const mark = (n: number, updatedAt: number, note?: string): HighlightMark => ({ start: { path: [-1], offset: n }, end: { path: [-1], offset: n + 1 }, text: 't' + n, updatedAt, note })

test('e-book highlights keep their own ids through chrome.storage.sync', async () => {
  const c = fakeChrome()
  startHighlightSync()
  await editHighlights('book:b', (s) => { s['epubcfi(/6/2!/4)'] = cfiMark('epubcfi(/6/2!/4)'); s['epubcfi(/6/2!/6)'] = cfiMark('epubcfi(/6/2!/6)') })
  await wait()
  await reconcileHighlights(); await wait()
  assert.deepEqual(Object.keys(c.storage.local.data['web-highlights:book:b'] as object), ['epubcfi(/6/2!/4)', 'epubcfi(/6/2!/6)'])
  await editHighlights('book:b', (s) => { delete s['epubcfi(/6/2!/4)'] })
  await wait()
  assert.deepEqual(Object.keys(c.storage.local.data['web-highlights:book:b'] as object), ['epubcfi(/6/2!/6)'])
})

test('stray copies the old id bug left behind are removed for good', async () => {
  const stray = JSON.stringify([{ path: [-1], offset: 0 }, { path: [-1], offset: 0 }])
  const c = fakeChrome({ 'web-highlights:book:b': { 'epubcfi(/6/2!/4)': cfiMark('epubcfi(/6/2!/4)'), [stray]: cfiMark('epubcfi(/6/2!/4)') } })
  await reconcileHighlights()
  assert.deepEqual(Object.keys(c.storage.local.data['web-highlights:book:b'] as object), ['epubcfi(/6/2!/4)'])
  assert.ok((c.storage.local.data['hl-tombstones'] as Record<string, object>)['book:b'][stray as never])
})

test('startup: an older synced copy does not undo a newer local note or bring back a deleted mark', async () => {
  const url = 'https://ex.com', key = 'hl:' + await urlKey(url)
  const c = fakeChrome(
    { ['web-highlights:' + url]: { [id(1)]: mark(1, 200, 'new note') }, 'hl-tombstones': { [url]: { [id(2)]: 300 } } },
    { [key]: { u: url, m: [mark(1, 100, 'old note'), mark(2, 100), mark(3, 100)] } })
  await reconcileHighlights()
  const got = c.storage.local.data['web-highlights:' + url] as Record<string, HighlightMark>
  assert.deepEqual(Object.keys(got).sort(), [id(1), id(3)])
  assert.equal(got[id(1)].note, 'new note')
})
