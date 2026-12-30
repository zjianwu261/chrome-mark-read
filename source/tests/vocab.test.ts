import assert from 'node:assert/strict'
import { test } from 'node:test'
import { squash } from '../src/shared/findText'
import type { HighlightRecord } from '../src/shared/sync'
import {
  EXPLAIN_ACTION,
  LEGACY_VOCAB_ACTION,
  applyExplainedVocab,
  buildVocabPickMessages,
  buildWordExplainMessages,
  clearVocabMarks,
  countStreamedVocab,
  countVocabMarks,
  isEnglishArticle,
  locateVocabInText,
  parseVocabPickResponse,
  runWithConcurrency,
  splitArticleChunks,
} from '../src/shared/vocab'

test('isEnglishArticle detects full English articles and rejects Chinese / mixed tech posts', () => {
  assert.equal(isEnglishArticle(
    'Large language models have become ubiquitous across modern software engineering, reshaping how teams prototype, debug, and ship resilient systems.',
  ), true)

  assert.equal(isEnglishArticle(
    'The essay explores how ubiquitous algorithms shape public discourse in cities like 上海 and 北京, examining subtle incentives behind recommendation feeds and cognitive load.',
  ), true)

  assert.equal(isEnglishArticle(
    '在 React 和 TypeScript 项目中，使用 Vite 构建 Chrome Extension 时，经常会遇到 Service Worker 休眠和 IndexedDB 并发写入的问题，我们可以通过 Web Locks API 来优雅解决。',
  ), false)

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

test('parseVocabPickResponse handles fenced JSON, prose wrappers, trailing commas, and truncated streams', () => {
  const fenced = `Here is the list:\n\`\`\`json\n[
    {"word": "ubiquitous", "quote": "become ubiquitous across"},
    {"word": "ubiquitous", "quote": "duplicate should be dropped"},
    {"word": "12345"},
  ]\n\`\`\``
  const parsed = parseVocabPickResponse(fenced)
  assert.equal(parsed.length, 1)
  assert.equal(parsed[0].word, 'ubiquitous')
  assert.equal(parsed[0].quote, 'become ubiquitous across')

  const truncated = `[{"word":"resilient","quote":"ship resilient systems"},{"word":"ephem`
  const salvaged = parseVocabPickResponse(truncated)
  assert.equal(salvaged.length, 1)
  assert.equal(salvaged[0].word, 'resilient')
  assert.equal(countStreamedVocab(truncated), 2)
})

test('locateVocabInText enforces word boundaries, uses quote disambiguation, extracts paragraph context, and sorts in reading order', () => {
  const text = [
    'Character traits matter when leaders act decisively.',
    'The second act of the play undermined old assumptions about resilience.',
  ].join('\n')

  // Intentionally pass out of order to verify reading-order sorting.
  const located = locateVocabInText(text, [
    { word: 'resilience' },
    { word: 'act', quote: 'The second act of the play' },
    { word: 'undermine', quote: 'play undermined old assumptions' },
  ])

  assert.equal(located.length, 3)
  const [actMark, undermineMark, resilienceMark] = located

  assert.equal(actMark.mark.text, 'act')
  assert.ok(actMark.mark.prefix?.endsWith('The second '))
  assert.equal(actMark.context, 'The second act of the play undermined old assumptions about resilience.')

  const flat = squash(text)
  assert.equal(flat.slice(actMark.mark.start.offset, actMark.mark.end.offset), squash(actMark.mark.text))

  assert.equal(undermineMark.mark.text, 'undermined')
  assert.equal(flat.slice(undermineMark.mark.start.offset, undermineMark.mark.end.offset), 'undermined')

  assert.equal(resilienceMark.mark.text, 'resilience')
  assert.equal(flat.slice(resilienceMark.mark.start.offset, resilienceMark.mark.end.offset), 'resilience')
})

test('applyExplainedVocab saves under 「解释」 with autoVocab flag and clearVocabMarks protects manual highlights & user notes', () => {
  const text = 'Ubiquitous tools often undermine deliberate craftsmanship.'
  const located = locateVocabInText(text, [
    { word: 'Ubiquitous' },
    { word: 'undermine' },
    { word: 'craftsmanship' },
  ])
  assert.equal(located.length, 3)

  // Seed:
  // 1) A manual highlight + manual 「解释」 on Ubiquitous (must never be overwritten or cleared)
  // 2) A legacy 0.67.0 重点词汇 mark on "often" (should still be counted & cleared cleanly)
  const saved: HighlightRecord = {
    [located[0].id]: {
      ...located[0].mark,
      note: '我自己记的笔记',
      explain: [{ action: EXPLAIN_ACTION, text: '手动解释内容', at: '2026-12-29T00:00:00Z' }],
    },
    'legacy-1': {
      start: { path: [-1], offset: 15 },
      end: { path: [-1], offset: 20 },
      text: 'often',
      explain: [{ action: LEGACY_VOCAB_ACTION, text: '旧版重点词汇', at: '2026-12-30T00:00:00Z' }],
    },
  }

  const res = applyExplainedVocab(saved, [
    { loc: located[0], explanation: '不应覆盖手动解释' },
    { loc: located[1], explanation: '在文中指逐渐削弱……\n\n**词源**：由 under- + mine 构成……' },
    { loc: located[2], explanation: '在文中指精雕细琢的匠心……' },
  ], { nowIso: '2026-12-30T10:00:00Z' })

  assert.deepEqual(res, { added: 2, updated: 0 })
  // Manual mark untouched
  assert.equal(saved[located[0].id].autoVocab, undefined)
  assert.equal(saved[located[0].id].explain?.[0].text, '手动解释内容')
  // New auto-vocab marks saved under standard 「解释」 action + autoVocab: true
  assert.equal(saved[located[1].id].autoVocab, true)
  assert.equal(saved[located[1].id].explain?.[0].action, EXPLAIN_ACTION)
  assert.equal(countVocabMarks(Object.values(saved)), 3) // 2 new + 1 legacy

  // Suppose user later writes a personal note on an auto-vocab mark ("undermine"): clearing keeps the note!
  saved[located[1].id].note = '这个词很实用'

  const removed = clearVocabMarks(saved)
  assert.equal(removed, 3)
  assert.equal(countVocabMarks(Object.values(saved)), 0)
  assert.equal(saved[located[2].id], undefined)
  assert.equal(saved['legacy-1'], undefined)
  // User note on undermine survived; manual Ubiquitous survived intact.
  assert.equal(saved[located[1].id].note, '这个词很实用')
  assert.equal(saved[located[1].id].autoVocab, undefined)
  assert.equal(saved[located[0].id].explain?.[0].text, '手动解释内容')
})

test('buildVocabPickMessages and buildWordExplainMessages use difficulty & exact 「解释」 template', () => {
  const pickMsgs = buildVocabPickMessages('Some English text.', {
    level: 'hard',
    title: 'Deep Essay',
    alreadyPicked: ['ubiquitous', 'resilient'],
    chunkIndex: 1,
    chunkCount: 3,
  })
  assert.equal(pickMsgs.length, 2)
  assert.ok(pickMsgs[0].content.includes('精简高阶'))
  assert.ok(pickMsgs[1].content.includes('Deep Essay'))
  assert.ok(pickMsgs[1].content.includes('2/3'))
  assert.ok(pickMsgs[1].content.includes('ubiquitous, resilient'))

  const explainMsgs = buildWordExplainMessages('ubiquitous', 'Tools have become ubiquitous today.')
  assert.equal(explainMsgs.length, 1)
  assert.ok(explainMsgs[0].content.includes('ubiquitous'))
  assert.ok(explainMsgs[0].content.includes('Tools have become ubiquitous today.'))
  assert.ok(explainMsgs[0].content.includes('词源'))

  // Custom user prompt without placeholders still receives text + context.
  const customMsgs = buildWordExplainMessages('resilient', 'Build resilient systems.', '用极简中文解释：')
  assert.ok(customMsgs[0].content.includes('resilient'))
  assert.ok(customMsgs[0].content.includes('Build resilient systems.'))
})

test('runWithConcurrency bounds parallelism, skips transient errors, and stops on fatal errors', async () => {
  let active = 0
  let maxActive = 0
  const done: number[] = []

  const r1 = await runWithConcurrency([1, 2, 3, 4, 5, 6], 2, async (n) => {
    active++
    maxActive = Math.max(maxActive, active)
    await new Promise((r) => setTimeout(r, 10))
    active--
    if (n === 3) throw new Error('transient glitch')
    done.push(n)
  })
  assert.equal(maxActive, 2)
  assert.equal(r1.failedCount, 1)
  assert.equal(r1.fatalError, undefined)
  assert.deepEqual(done.sort((a, b) => a - b), [1, 2, 4, 5, 6])

  const r2 = await runWithConcurrency([1, 2, 3, 4], 1, async (n) => {
    if (n === 2) throw new Error('API Key 无效 (401)')
  }, { isFatal: (e) => e instanceof Error && /401/.test(e.message) })
  assert.ok(r2.fatalError instanceof Error)
})
