import assert from 'node:assert/strict'
import { test } from 'node:test'
import { fakeChrome } from './fakes'
import { getArticle } from './fakeIdb'

/** Loads the real service worker with everything it doesn't need here stubbed out; returns a way to message it. */
async function worker() {
  const c = fakeChrome({ driveState: { connected: false, status: '同步中…', syncing: true } })
  const listeners: ((m: unknown, s: unknown, r: (x: unknown) => void) => unknown)[] = []
  const anything = (): unknown => new Proxy(function () {}, { get: (_t, k) => k === 'then' ? undefined : anything(), apply: () => Promise.resolve(undefined) })
  const real = { ...c, runtime: { ...c.runtime, onMessage: { addListener: (l: typeof listeners[number]) => listeners.push(l) }, onStartup: anything(), onInstalled: anything(), onConnect: anything() } }
  ;(globalThis as unknown as { chrome: unknown }).chrome = new Proxy(real, { get: (t, k) => (t as Record<string | symbol, unknown>)[k] ?? anything() })
  await import('../src/background/service-worker')
  const send = (m: unknown) => new Promise<unknown>((res) => { if (listeners[0](m, {}, res) !== true) res('no answer') })
  return { c, send }
}

test('service worker answers its messages', async () => {
  const { c, send } = await worker()
  await new Promise((r) => setTimeout(r, 10))
  assert.deepEqual(c.storage.local.data.driveState, { connected: false, status: '未连接', syncing: false }, 'a sync cut off earlier is not shown as running')
  for (const m of [{ type: 'NOPE' }, { type: 'toString' }, undefined]) assert.equal(await send(m), 'no answer')
  assert.equal((await send({ type: 'DRIVE_STATE' }) as { connected: boolean }).connected, false)
  assert.deepEqual(await send({ type: 'HISTORY_ADD', input: { kind: 'ai', action: '解释', text: 't', answer: 'a', url: '', title: '' } }), { ok: true })
  assert.equal((await send({ type: 'PAGE_DOWNLOAD', id: 'x' }) as { ok: boolean }).ok, false)
  assert.equal((await send({ type: 'PAGE_REFETCH', id: 'x' }) as { ok: boolean }).ok, false)
  const saved = await send({ type: 'SAVE_PAGE', article: { title: 'T', content: '<p>hi</p>', url: 'https://ex.com/1', byline: '', siteName: 'ex' } }) as { ok: boolean; status: string }
  assert.equal(saved.ok, true)
  assert.equal(saved.status, 'offline')
  assert.equal((c.storage.local.data.savedPages as unknown[]).length, 1)
  const id = (c.storage.local.data.savedPages as { id: string }[])[0].id
  assert.ok(await getArticle(id))
  assert.equal((await send({ type: 'RL_IMPORT', items: [{ url: 'https://ex.com/1', title: '' }] }) as { skipped: number }).skipped, 1)
  assert.deepEqual(await send({ type: 'PAGE_DELETE', id }), { ok: true })
  assert.equal((c.storage.local.data.savedPages as { deleted?: boolean }[])[0].deleted, true)
  assert.equal(await getArticle(id), undefined)
})
