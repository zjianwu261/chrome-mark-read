import assert from 'node:assert/strict'
import { test } from 'node:test'
import { setArchived, setDone, setStarred, toInbox } from '../src/shared/pageEdits'
import { byPlace, type View } from '../src/shared/places'
import type { SavedPageEntry } from '../src/shared/messages'
import { fakeChrome } from './fakes'

test('a starred or archived page is not in Inbox; dragging it back there takes both off', async () => {
  const page = (id: string) => ({ id, title: id, url: 'https://ex.com/' + id, siteName: '', savedAt: '2026-01-01T00:00:00Z', size: 1, updatedAt: 1 })
  const c = fakeChrome({ savedPages: ['new', 'read', 'star', 'arch'].map(page) })
  const where = () => {
    const places = byPlace(c.storage.local.data.savedPages as SavedPageEntry[], (p) => !!p.done)
    return (['inbox', 'done', 'star', 'archive'] as View[]).map((v) => places[v].map((p) => p.id).join(' '))
  }
  await setDone(['read'], true); await setStarred('star', true); await setArchived(['arch'], true)
  assert.deepEqual(where(), ['new', 'read', 'star', 'arch'])
  await setStarred('arch', true)
  assert.deepEqual(where(), ['new', 'read', 'star arch', 'arch'], 'an archived page can have a star too')
  await setStarred('star', false)
  assert.deepEqual(where(), ['new star', 'read', 'arch', 'arch'], 'star off: back in Inbox')
  await toInbox('arch'); await toInbox('read')
  assert.deepEqual(where(), ['new read star arch', '', '', ''])
})
