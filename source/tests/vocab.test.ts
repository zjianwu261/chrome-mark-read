import assert from 'node:assert/strict'
import { test } from 'node:test'
import { squash } from '../src/shared/findText'
import type { HighlightRecord } from '../src/shared/sync'
import {
  VOCAB_ACTION,
  applyVocabMarks,
  buildVocabMessages,
  clearVocabMarks,
  countStreamedVocab,
  countVocabMarks,
  formatVocabExplanation,
  isEnglishArticle,
  locateVocabInText,
  parseVocabResponse,
  splitArticleChunks,
} from '../src/shared/vocab'

test('isEnglishArticle detects full English articles and rejects Chinese / mixed tech posts', () => {
  assert.equal(isEnglishArticle(
    'Large language models have become ubiquitous across modern software engineering, reshaping how teams prototype, debug, and ship resilient systems.',
  ), true)

  // English article with a few Chinese terms still qualifies.
  assert.equal(isEnglishArticle(
    'The essay explores how ubiquitous algorithms shape public discourse in cities like 上海 and 北京, examining subtle incentives behind recommendation feeds and cognitive load.',
  ), true)

  // Chinese tech article sprinkled with English terms must NOT trigger.
  assert.equal(isEnglishArticle(
    '在 React 和 TypeScript 项目中，使用 Vite 构建 Chrome Extension 时，经常会遇到 Service Worker 休眠和 IndexedDB 并发写入的问题，我们可以通过 Web Locks API 来优雅解决。',
  ), false)

  // Too short (< 15 English words).
  assert.equal(isEnglishArticle('Hello world from MarkRead.'), false)
})

test('splitArticleChunks splits long text on paragraph boundaries and caps chunk count', () => {
  assert.deepEqual(splitArticleChunks('Short English paragraph.'), ['Short English paragraph.'])

  const p1 = 'Paragraph one. '.repeat(20).trim()
  const p2 = 'Paragraph two. '.repeat(20).trim()
  const p3 = 'Paragraph three. '.repeat(20).trim()
  const chunks = splitArticleChunks(`${p1}\n\n${p2}\n\n${p3}`, 400, 2)
  assert.equal(chunks.length, 2)
  assert.equal(chunks[0], p1)
  assert.equal(chunks[1], p2)
})

test('parseVocabResponse handles fenced JSON, prose wrappers, trailing commas, and truncated streams', () => {
  const fenced = `Here is the list:\n\`\`\`json\n[
    {"word": "ubiquitous", "quote": "become ubiquitous across", "phonetic": "/juːˈbɪk.wɪ.təs/", "pos": "adj.", "meaning": "无处不在的", "contextMeaning": "在文中指大模型已经随处可见。"},
    {"word": "ubiquitous", "meaning": "重复项会被过滤"},
    {"word": "12345", "meaning": "无字母会被过滤"},
  ]\n\`\`\``
  const parsed = parseVocabResponse(fenced)
  assert.equal(parsed.length, 1)
  assert.equal(parsed[0].word, 'ubiquitous')
  assert.equal(parsed[0].pos, 'adj.')

  // Truncated mid-array: first complete item is salvaged.
  const truncated = `[{"word":"resilient","meaning":"有韧性的","pos":"adj."},{"word":"ephem`
  const salvaged = parseVocabResponse(truncated)
  assert.equal(salvaged.length, 1)
  assert.equal(salvaged[0].word, 'resilient')
  assert.equal(countStreamedVocab(truncated), 2)
})

test('locateVocabInText enforces word boundaries, uses quote disambiguation, and matches TextIndex offsets', () => {
  const text = [
    'Character traits matter when leaders act decisively.',
    'The second act of the play undermined old assumptions about resilience.',
  ].join('\n')

  const located = locateVocabInText(text, [
    // Must NOT match "act" inside "Character", and must pick the SECOND "act" via quote!
    { word: 'act', quote: 'The second act of the play', meaning: '（戏剧的）一幕' },
    // Inflection fallback: model returned lemma "undermine" when article has "undermined".
    { word: 'undermine', quote: 'play undermined old assumptions', meaning: '逐渐削弱；破坏' },
    // Case-insensitive fallback preserving exact article casing.
    { word: 'resilience', meaning: '韧性；恢复力' },
  ])

  assert.equal(located.length, 3)

  const [actMark, undermineMark, resilienceMark] = located
  assert.equal(actMark.mark.text, 'act')
  assert.ok(actMark.mark.prefix?.endsWith('The second '))
  // Verify squashed offset matches TextIndex's flat string exactly.
  const flat = squash(text)
  assert.equal(flat.slice(actMark.mark.start.offset, actMark.mark.end.offset), squash(actMark.mark.text))

  assert.equal(undermineMark.mark.text, 'undermined')
  assert.equal(flat.slice(undermineMark.mark.start.offset, undermineMark.mark.end.offset), 'undermined')

  assert.equal(resilienceMark.mark.text, 'resilience')
  assert.equal(flat.slice(resilienceMark.mark.start.offset, resilienceMark.mark.end.offset), 'resilience')
})

test('applyVocabMarks and clearVocabMarks preserve manual highlights, notes, and manual explanations', () => {
  const text = 'Ubiquitous tools often undermine deliberate craftsmanship.'
  const located = locateVocabInText(text, [
    { word: 'Ubiquitous', pos: 'adj.', phonetic: '/juːˈbɪk.wɪ.təs/', meaning: '无处不在的', contextMeaning: '指随处可见的工具。', etymology: '源自拉丁语 ubique。' },
    { word: 'craftsmanship', pos: 'n.', meaning: '工艺；匠心' },
  ])
  assert.equal(located.length, 2)

  // Format check
  const md = formatVocabExplanation(located[0].item)
  assert.ok(md.includes('**adj.**'))
  assert.ok(md.includes('无处不在的'))
  assert.ok(md.includes('词源助记'))

  // Seed a manual highlight with a user note on the exact same word ("Ubiquitous") and an unrelated manual highlight.
  const saved: HighlightRecord = {
    [located[0].id]: {
      ...located[0].mark,
      note: '我自己记的笔记',
      explain: [{ action: '解释', text: '手动解释内容', at: '2026-12-29T00:00:00Z' }],
    },
    'manual-other': {
      start: { path: [-1], offset: 0 },
      end: { path: [-1], offset: 5 },
      text: 'often',
      note: '单独的手动高亮',
    },
  }

  const res = applyVocabMarks(saved, located, { nowIso: '2026-12-30T10:00:00Z' })
  assert.deepEqual(res, { added: 1, updated: 1 })
  assert.equal(countVocabMarks(Object.values(saved)), 2)
  // User's manual note and manual 解释 on Ubiquitous are still intact.
  assert.equal(saved[located[0].id].note, '我自己记的笔记')
  assert.deepEqual(saved[located[0].id].explain?.map((e) => e.action), ['解释', VOCAB_ACTION])

  // Clearing vocab removes the pure vocab mark ("craftsmanship") and strips ONLY 重点词汇 from "Ubiquitous".
  const removed = clearVocabMarks(saved)
  assert.equal(removed, 2)
  assert.equal(countVocabMarks(Object.values(saved)), 0)
  assert.equal(saved[located[1].id], undefined)
  assert.equal(saved[located[0].id].note, '我自己记的笔记')
  assert.deepEqual(saved[located[0].id].explain?.map((e) => e.action), ['解释'])
  assert.ok(saved['manual-other'])
})

test('buildVocabMessages reflects difficulty level and avoids previously picked words', () => {
  const msgs = buildVocabMessages('Some English text.', {
    level: 'hard',
    title: 'Deep Essay',
    alreadyPicked: ['ubiquitous', 'resilient'],
    chunkIndex: 1,
    chunkCount: 3,
  })
  assert.equal(msgs.length, 2)
  assert.ok(msgs[0].content.includes('精简高阶'))
  assert.ok(msgs[1].content.includes('Deep Essay'))
  assert.ok(msgs[1].content.includes('2/3'))
  assert.ok(msgs[1].content.includes('ubiquitous, resilient'))
})
