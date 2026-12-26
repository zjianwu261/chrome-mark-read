import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setStarred } from '../src/shared/pageEdits'
import type { SavedPageEntry } from '../src/shared/messages'
import { SHELVES_KEY, addShelf, groupByShelf, matchShelf, removeShelf, renameShelf, setShelf, shelfNames } from '../src/shared/shelves'
import { allTagsOf } from '../src/shared/tags'
import { fakeChrome } from './fakes'

test('folders: put in, rename (merge), remove; tags and the old `folder` field are left alone', async () => {
  const page = (id: string, extra: object = {}) => ({ id, title: id, url: 'https://ex.com/' + id, siteName: '', savedAt: '2026-01-01T00:00:00Z', size: 1, updatedAt: 1, archived: true, ...extra })
  const c = fakeChrome({ savedPages: [page('a', { folder: '旧' }), page('b', { tags: ['投资'] }), page('c'), page('d')] })
  const pages = () => c.storage.local.data.savedPages as SavedPageEntry[]
  const empty = () => (c.storage.local.data[SHELVES_KEY] ?? {}) as { archive?: string[]; star?: string[] }
  const look = () => { const g = groupByShelf(pages(), empty().archive); return [...g.shelves.map(([n, l]) => `${n}:${l.map((p) => p.id).join('')}`), g.loose.map((p) => p.id).join('')].join(' ') }

  await addShelf('archive', '读书')
  assert.equal(look(), '读书: abcd', 'an empty folder is remembered')
  await setShelf('a', '读书'); await setShelf('b', '投资'); await setShelf('c', '投资')
  assert.equal(look(), '读书:a 投资:bc d'.split(' ').slice(0, 2).sort((x, y) => x.localeCompare(y, 'zh')).join(' ') + ' d')
  assert.deepEqual([allTagsOf(pages()[0]), allTagsOf(pages()[1])], [['旧'], ['投资']])
  assert.ok(pages()[0].updatedAt > 1 && pages()[3].updatedAt === 1, 'only what changed is synced')

  await setStarred('b', true); assert.equal(pages()[1].shelf, '投资')
  await renameShelf('读书', '投资'); assert.equal(look(), '投资:abc d'); assert.deepEqual(empty().archive, ['投资'])
  await removeShelf('投资'); assert.equal(look(), 'abcd'); assert.equal(pages().filter((p) => p.deleted).length, 0)
  assert.deepEqual([matchShelf(' ai ', ['AI']), matchShelf('  ', ['AI']), matchShelf('新  的', [])], ['AI', undefined, '新 的'])
  assert.deepEqual(shelfNames([{ shelf: 3 } as unknown as SavedPageEntry]), [])
})
