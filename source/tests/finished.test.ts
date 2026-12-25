import assert from 'node:assert/strict'
import { test } from 'node:test'
import { markFinished, onReadPosChanged } from '../src/background/finished'
import { setDone, toInbox } from '../src/shared/pageEdits'
import { isDone } from '../src/shared/readPos'
import { fakeChrome } from './fakes'

const page = (id: string, extra: object = {}) => ({ id, title: id, url: 'https://ex.com/' + id, siteName: '', savedAt: '2026-01-01T00:00:00Z', size: 1, updatedAt: 1, ...extra })
const pos = (id: string) => 'readPos:saved:' + id

test('reading to the end marks a page once; scrolling back or reading again does not undo it', async () => {
  const c = fakeChrome({ savedPages: [page('a'), page('b'), page('old')], [pos('old')]: { ratio: 1, at: 1 } })
  const rec = (id: string) => (c.storage.local.data.savedPages as { id: string; done?: boolean; archived?: boolean; updatedAt: number }[]).find((p) => p.id === id)!
  let last: Promise<void> | undefined
  c.storage.onChanged.addListener((ch, area) => { if (area === 'local') last = onReadPosChanged(ch) })
  const read = async (id: string, ratio: number) => { await c.storage.local.set({ [pos(id)]: { ratio, at: Date.now() } }); await last }
  await markFinished()
  assert.equal(rec('old').done, true, 'finished before this existed')
  await read('a', 0.5); assert.equal(rec('a').done, undefined)
  await read('a', 0.99); assert.equal(rec('a').done, true)
  await read('a', 0.1); assert.equal(rec('a').done, true)
  assert.equal(rec('b').updatedAt, 1)

  await toInbox('a'); assert.equal(rec('a').done, false)
  await read('old', 1); await setDone(['old'], false); await read('old', 0.995); await markFinished()
  assert.equal(rec('old').done, false, 'still near the end: stays where it was put')
  await read('old', 0.3); await read('old', 0.98); assert.equal(rec('old').done, true, 'really read to the end again')

  assert.deepEqual([isDone({}, 0.99), isDone({}, 0.5), isDone({ done: false }, 1), isDone({ done: true }, 0)], [true, false, false, true])
})
