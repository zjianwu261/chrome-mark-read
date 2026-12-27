import assert from 'node:assert/strict'
import { beforeEach, test } from 'node:test'
import { parseAnswer, tagPages } from '../src/shared/autoTag'
import { hasNewJobs, runTagQueue, tagNew, type TagQueue } from '../src/shared/tagQueue'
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

const queue = () => c.storage.local.data.tagQueue as TagQueue | undefined

test('new articles are queued and tagged, unless switched off', async () => {
  start([page('a')]); answers = ['{"1":["AI"]}']
  await tagNew(['a']); assert.deepEqual(queue()!.items, [{ id: 'a' }])
  await runTagQueue(); assert.deepEqual([rec('a').tags, queue()], [['AI'], { items: [] }])
  start([page('a')], { autoTag: false }); prompts.length = 0; await tagNew(['a']); await runTagQueue(); assert.equal(prompts.length, 0); assert.equal(queue(), undefined)
})

test('a failure keeps the article waiting, says why, and is tried again later', async () => {
  start([page('a')], { apiKey: '' }); await tagNew(['a']); await runTagQueue()
  assert.match(queue()!.error!, /API Key/); assert.deepEqual([queue()!.items, queue()!.tries], [[{ id: 'a' }], 1]); assert.ok(queue()!.next! > Date.now())
  c.storage.sync.data.settings = { provider: 'deepseek', apiKey: 'k' }; answers = ['{"1":["AI"]}']
  await runTagQueue(); assert.equal(prompts.length, 0, 'not before its time')
  await runTagQueue(true); assert.deepEqual([rec('a').tags, queue()], [['AI'], { items: [] }])
})

test('imported with a tag: the AI adds to it; deleted ones just leave the queue', async () => {
  start([page('a', { tags: ['周刊'] }), page('b', { tags: ['周刊'] }), page('d', { deleted: true })]); answers = ['{"1":["投资","周刊"]}']
  await tagNew(['b', 'd']); await tagNew(['a'], { add: true }); await runTagQueue()
  assert.deepEqual([rec('a').tags, rec('b').tags, rec('d').tags, queue()], [['周刊', '投资'], ['周刊'], undefined, { items: [] }])
  assert.equal(prompts.length, 1); assert.match(prompts[0], /已经有的标签.*周刊/)
})

test('imported files are judged by their first words', async () => {
  start([page('a', { kind: 'pdf' }), page('b', { kind: 'ebook' })])
  await putArticle({ id: 'a', content: '', pdf: new Blob(['x']), excerpt: '量子计算导论' } as never)
  await putArticle({ id: 'b', content: '', book: new Blob(['x']) } as never)
  answers = ['{"1":["科学"],"2":["历史"]}']
  await tagPages(['a', 'b'], { readFile: async (_a, p) => p.id + ' 罗马帝国' })
  assert.match(prompts[0], /量子计算导论/); assert.match(prompts[0], /b 罗马帝国/); assert.doesNotMatch(prompts[0], /a 罗马帝国/)
})

test('one article DeepSeek refuses does not hold up the others', async () => {
  start([page('a'), page('b')]); await tagNew(['a', 'b'])
  globalThis.fetch = (async (_u: string, init: RequestInit) => {
    const p = JSON.parse(String(init.body)).messages[0].content as string
    return /标题：T-b/.test(p) ? Response.json({ error: { message: 'Content Exists Risk' } }, { status: 400 }) : Response.json({ choices: [{ message: { content: '{"1":["AI"]}' } }] })
  }) as typeof fetch
  await runTagQueue()
  assert.deepEqual([rec('a').tags, rec('b').tags, queue()], [['AI'], undefined, { items: [] }])
})

test('only added articles wake the queue', () => {
  const q = (...ids: string[]) => ({ items: ids.map((id) => ({ id })) })
  assert.deepEqual([hasNewJobs({ newValue: q('a') }), hasNewJobs({ oldValue: q('a'), newValue: { ...q('a'), error: 'x' } }), hasNewJobs({ oldValue: q('a', 'b'), newValue: q('b') })], [true, false, false])
})
