import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { parseAnswer, tagNew, tagPages } from '../src/shared/autoTag'
import { addTags, allTagsOf, countTags, removeTag, renameTag, setTags, tagsOf } from '../src/shared/tags'
import { fakeChrome } from './fakes'
import { putArticle, resetIdb } from './fakeIdb'

const page = (id: string, extra: object = {}) => ({ id, title: 'T-' + id, url: 'https://ex.com/' + id, siteName: 'ex', savedAt: '2026-01-01T00:00:00Z', size: 1, updatedAt: 1, ...extra })
type Rec = { id: string; tags?: string[]; folder?: string; updatedAt: number }
let c: ReturnType<typeof fakeChrome>
const start = (pages: object[], settings: object = {}) => { c = fakeChrome({ savedPages: pages }, { settings: { provider: 'deepseek', apiKey: 'k', ...settings } }) }
const rec = (id: string) => (c.storage.local.data.savedPages as Rec[]).find((p) => p.id === id)!
const urls: string[] = [], prompts: string[] = []
let answers: string[] = []
beforeEach(() => {
  resetIdb(); urls.length = prompts.length = 0; answers = []
  globalThis.fetch = (async (u: string, init: RequestInit) => {
    urls.push(u); prompts.push(JSON.parse(String(init.body)).messages[0].content)
    const a = answers.shift()
    return a == null ? new Response('no', { status: 500 }) : Response.json({ choices: [{ message: { content: a } }] })
  }) as typeof fetch
})

test('an old folder counts as a tag and turns into one on the next edit', async () => {
  start([page('a', { folder: '投资', tags: ['AI'] }), page('b', { folder: '投资' }), page('c', { kind: 'pdf' })])
  assert.deepEqual(tagsOf({ folder: '投资', tags: ['AI', '投资'] }), ['投资', 'AI'])
  assert.deepEqual(allTagsOf({ kind: 'pdf', url: '', tags: ['x'] }), ['PDF·书', 'x'])
  await addTags({ a: ['健康'] })
  assert.deepEqual([rec('a').tags, rec('a').folder], [['投资', 'AI', '健康'], undefined])
  assert.equal(rec('b').updatedAt, 1, 'others are left alone')
  assert.equal(await renameTag('投资', '#理财'), '理财')
  assert.deepEqual([rec('a').tags, rec('b').tags], [['理财', 'AI', '健康'], ['理财']])
  await renameTag('理财', 'AI') // onto an existing one: merged
  assert.deepEqual(rec('a').tags, ['AI', '健康'])
  await removeTag('AI')
  assert.deepEqual([rec('a').tags, rec('b').tags], [['健康'], undefined])
  await setTags({ c: ['PDF·书', ' 读书 ', '读书'] })
  assert.deepEqual(rec('c').tags, ['读书'])
  assert.deepEqual(countTags(c.storage.local.data.savedPages as never), [['读书', 1], ['健康', 1], ['PDF·书', 1]].sort((x, y) => String(x[0]).localeCompare(String(y[0]), 'zh')))
})

test('answers: arrays, strings, fences, thinking, junk', () => {
  assert.deepEqual(parseAnswer('好：\n```json\n{"1":["ai","新能源"],"2":"投资、AI","3":[],"4":["a","b","c","d"],"5":[1]}\n```', 6, ['AI', '投资']),
    [['AI', '新能源'], ['投资', 'AI'], [], ['a', 'b', 'c'], [], []])
  assert.deepEqual(parseAnswer('<think>{"1":["x"]}</think>{"1":["AI"]}', 1, []), [['AI']])
  assert.deepEqual(parseAnswer('抱歉', 2, []), [[], []])
})

test('tags what has none, with DeepSeek, known tags and their titles in the prompt', async () => {
  start([page('a'), page('b', { tags: ['AI'], title: '大模型入门' }), page('d', { kind: 'pdf' })])
  await putArticle({ id: 'a', content: '<p>美联储 <b>降息</b></p><img src="data:xx">' } as never)
  answers = ['{"1":["投资"],"2":[]}']
  assert.deepEqual(await tagPages(['a', 'b', 'd']), { a: ['投资'], d: [] })
  assert.match(urls[0], /^https:\/\/api\.deepseek\.com\//)
  assert.match(prompts[0], /AI：《大模型入门》/); assert.match(prompts[0], /美联储 降息/); assert.doesNotMatch(prompts[0], /T-b|PDF·书/)
  assert.deepEqual(rec('a').tags, ['投资'])
})

test('batches: new tags are offered to the next one; a failure keeps what was done', async () => {
  const ids = Array.from({ length: 45 }, (_, i) => 'p' + i)
  start(ids.map((id) => page(id)))
  answers = ['{"1":["育儿"]}', '{"1":["育儿"]}']
  await assert.rejects(tagPages(ids))
  assert.equal(prompts.length, 3); assert.match(prompts[1], /- 育儿：《T-p0》/)
  assert.deepEqual([rec('p0').tags, rec('p20').tags, rec('p40').tags], [['育儿'], ['育儿'], undefined])
})

test('new articles are tagged unless switched off; no key is silent', async () => {
  start([page('a')]); answers = ['{"1":["AI"]}']; await tagNew(['a']); assert.deepEqual(rec('a').tags, ['AI'])
  start([page('a')], { autoTag: false }); prompts.length = 0; await tagNew(['a']); assert.equal(prompts.length, 0)
  start([page('a')], { apiKey: '' }); await tagNew(['a'])
})
