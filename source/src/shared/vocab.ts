/**
 * One-click key vocabulary annotation for English articles.
 *
 * Pure helpers (language detection, chunking, prompt construction, resilient JSON parsing,
 * word-boundary DOM positioning, and highlight-record merging) shared by the desktop extension
 * reader and the mobile PWA reader.
 *
 * Auto-generated vocabulary marks live in the standard highlights store with
 * `ExplainEntry.action === VOCAB_ACTION` so they get the exact same yellow highlight +
 * dotted underline + click-to-explain + pronunciation + cloud sync experience, while still
 * being cleanly countable, regeneratable, and clearable without touching manual highlights.
 */
import { squash } from './findText'
import { dropExplain, pushExplain, type ExplainEntry, type HighlightMark, type HighlightRecord } from './sync'
import type { ChatMessage } from './types'

export const VOCAB_ACTION = '重点词汇'
const LEVEL_KEY = 'mr-vocab-level'

export type VocabLevel = 'easy' | 'standard' | 'hard'

export interface VocabLevelInfo {
  id: VocabLevel
  label: string
  short: string
  desc: string
  targetPerChunk: string
  criteria: string
}

export const VOCAB_LEVELS: Record<VocabLevel, VocabLevelInfo> = {
  easy: {
    id: 'easy',
    label: '轻松阅读',
    short: '轻松',
    desc: '四级以上常用生词与短语（约 25–40 词）',
    targetPerChunk: '25 到 38',
    criteria: '覆盖大学英语四级（CET-4）及以上难度的生词、熟词僻义、地道短语和实用搭配；只跳过初高中最基础的高频词（如 important、however、because 等）。',
  },
  standard: {
    id: 'standard',
    label: '进阶阅读',
    short: '进阶',
    desc: '六级 / 雅思托福 / 地道短语（约 15–30 词）',
    targetPerChunk: '15 到 28',
    criteria: '跳过初高中及大学英语四级常见基础词，重点挑出六级（CET-6）、雅思/托福、书面高阶词、熟词僻义、地道习语/动词短语，以及影响理解的领域关键词。',
  },
  hard: {
    id: 'hard',
    label: '精简高阶',
    short: '高阶',
    desc: '仅生僻词、GRE 词汇与专业术语（约 10–15 词）',
    targetPerChunk: '10 到 16',
    criteria: '只挑出真正高阶生僻词（GRE / 专八 / 报刊高阶书面语）、少见隐喻表达、关键专业术语或极易误解的熟词僻义，跳过常见六级与一般新闻高频词。',
  },
}

export const VOCAB_LEVEL_ORDER: VocabLevel[] = ['easy', 'standard', 'hard']

export function loadVocabLevel(): VocabLevel {
  try {
    const v = localStorage.getItem(LEVEL_KEY)
    if (v === 'easy' || v === 'standard' || v === 'hard') return v
  } catch { /* ignore */ }
  return 'standard'
}

export function saveVocabLevel(level: VocabLevel): void {
  try { localStorage.setItem(LEVEL_KEY, level) } catch { /* ignore */ }
}

/**
 * Returns true when the article is predominantly English (enough English words and very little CJK).
 * Chinese articles sprinkled with English tech terms (React, TypeScript, API...) return false.
 */
export function isEnglishArticle(text: string): boolean {
  const cleaned = text.replace(/https?:\/\/\S+/g, ' ')
  const latinWords = cleaned.match(/[A-Za-z]{2,}/g)?.length ?? 0
  if (latinWords < 15) return false
  const cjkChars = cleaned.match(/[\u4e00-\u9fff\u3040-\u30ff\uac00-\ud7af]/g)?.length ?? 0
  return latinWords / (latinWords + cjkChars) >= 0.75
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA'])
const BLOCK_TAGS = new Set([
  'ADDRESS', 'ARTICLE', 'ASIDE', 'BLOCKQUOTE', 'DD', 'DIV', 'DL', 'DT',
  'FIGCAPTION', 'FIGURE', 'FOOTER', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6',
  'HEADER', 'HR', 'LI', 'MAIN', 'NAV', 'OL', 'P', 'PRE', 'SECTION', 'TABLE', 'TD', 'TH', 'TR', 'UL',
])

function closestBlock(node: Node, root: Node): Element | null {
  let el = node.nodeType === 1 ? (node as Element) : node.parentElement
  while (el && el !== root) {
    if (BLOCK_TAGS.has(el.tagName)) return el
    el = el.parentElement
  }
  return null
}

/**
 * Extract the article's text from a DOM root using the exact same text-node traversal as `TextIndex`,
 * inserting a single `\n` between distinct block elements so adjacent paragraphs never glue words
 * together. Because `squash('\n') === ''`, squashed character offsets remain 100% identical to `TextIndex`.
 */
export function extractRootText(root: Node): string {
  const doc = root.ownerDocument ?? (root as Document)
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => SKIP_TAGS.has(n.parentElement?.tagName ?? '') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  let out = ''
  let prevBlock: Element | null | undefined
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const blk = closestBlock(n, root)
    if (prevBlock !== undefined && blk !== prevBlock && out && !/\s$/.test(out) && !/^\s/.test(n.data)) {
      out += '\n'
    }
    out += n.data
    prevBlock = blk
  }
  return out
}

/** Split a long article into paragraph-aligned chunks so every call stays within a crisp prompt budget. */
export function splitArticleChunks(text: string, maxChars = 11000, maxChunks = 5): string[] {
  const normalized = text.replace(/\r\n/g, '\n').trim()
  if (!normalized) return []
  if (normalized.length <= maxChars) return [normalized]

  const paras = normalized.split(/\n+/).map((p) => p.trim()).filter(Boolean)
  const chunks: string[] = []
  let current = ''

  for (const p of paras) {
    const piece = p.length > maxChars ? p.slice(0, maxChars) : p
    if (current && current.length + 2 + piece.length > maxChars) {
      chunks.push(current)
      if (chunks.length >= maxChunks) return chunks
      current = piece
    } else {
      current = current ? `${current}\n\n${piece}` : piece
    }
  }
  if (current && chunks.length < maxChunks) chunks.push(current)
  return chunks
}

export interface VocabItem {
  word: string
  quote?: string
  phonetic?: string
  pos?: string
  meaning: string
  contextMeaning?: string
  usage?: string
  etymology?: string
}

export function buildVocabMessages(chunk: string, opts: {
  level: VocabLevel
  title?: string
  alreadyPicked?: string[]
  chunkIndex?: number
  chunkCount?: number
}): ChatMessage[] {
  const info = VOCAB_LEVELS[opts.level]
  const totalChunks = opts.chunkCount ?? 1
  const perChunk = totalChunks > 1
    ? (opts.level === 'easy' ? '15 到 22' : opts.level === 'hard' ? '6 到 10' : '10 到 16')
    : info.targetPerChunk
  const skipNote = opts.alreadyPicked?.length
    ? `\n已解释过、请勿重复挑选的词汇：${opts.alreadyPicked.slice(-80).join(', ')}`
    : ''
  const partNote = totalChunks > 1
    ? `（这是全文的第 ${(opts.chunkIndex ?? 0) + 1}/${totalChunks} 部分）`
    : ''

  const system = `你是擅长英文精读的词汇助教。请阅读给定的英文文章，按指定难度挑出最值得中文读者理解的重点词汇和地道短语，并严格输出一个 JSON 数组（不要任何开场白、结束语或多余文字）。

筛选标准（${info.label}）：
- ${info.criteria}
- 数量控制在 ${perChunk} 个左右（短文按实际有价值的词数酌情减少，宁缺毋滥）。
- 每个词只挑文章中首次或最具代表性的一次出现，不要重复同一词。

输出格式：严格合法的 JSON 数组，每项包含以下字段：
- "word": 必须逐字照抄原文中出现的准确拼写与词形（保留原文大小写、时态或复数，例如原文是 "undermined" 就写 "undermined"，不要改写成原型；短语也必须与原文连续文字完全一致）
- "quote": 原文中包含该词的 5~10 个连续英文词片段（逐字照抄，用于精确定位）
- "phonetic": 英文音标（如 "/juːˈbɪk.wɪ.təs/"；短语可留空字符串）
- "pos": 词性缩写（如 "n."、"v."、"adj."、"adv."、"phr."）
- "meaning": 简明准确的中文核心释义（15 字以内）
- "contextMeaning": 1~2 句清晰的中文，说明该词在这篇文章当前语境中的具体含义或作用
- "usage": 可选，简短补充一个常见搭配或近义区分（没有必要则省略或留空）
- "etymology": 可选，仅对值得记忆的单个英文词用 1~2 句给出词根词缀或同根词助记（不确定不要编造，短语留空）`

  const user = `${opts.title ? `文章标题：${opts.title}\n` : ''}${partNote}${skipNote}

【正文】
${chunk}`

  return [
    { role: 'system', content: system },
    { role: 'user', content: user.trim() },
  ]
}

/** Count how many `"word"` entries have streamed in so far (for live UI progress). */
export function countStreamedVocab(partial: string): number {
  return partial.match(/"word"\s*:\s*"/g)?.length ?? 0
}

function normalizeItem(raw: unknown): VocabItem | undefined {
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const str = (k: string) => (typeof o[k] === 'string' ? o[k].replace(/\s+/g, ' ').trim() : '')
  const word = str('word')
  const meaning = str('meaning') || str('contextMeaning')
  if (!word || !meaning || word.length > 80) return undefined
  // Must contain at least one Latin letter so stray punctuation/numbers are ignored.
  if (!/[A-Za-z]/.test(word)) return undefined
  return {
    word,
    quote: str('quote') || undefined,
    phonetic: str('phonetic') || undefined,
    pos: str('pos') || undefined,
    meaning,
    contextMeaning: str('contextMeaning') || undefined,
    usage: str('usage') || undefined,
    etymology: str('etymology') || undefined,
  }
}

/** Extract complete top-level `{ ... }` objects from a potentially truncated JSON array string. */
function salvageObjects(text: string): unknown[] {
  const out: unknown[] = []
  let depth = 0
  let inString = false
  let escaped = false
  let start = -1

  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (inString) {
      if (escaped) escaped = false
      else if (ch === '\\') escaped = true
      else if (ch === '"') inString = false
      continue
    }
    if (ch === '"') { inString = true; continue }
    if (ch === '{') {
      if (depth === 0) start = i
      depth++
    } else if (ch === '}') {
      if (depth > 0) depth--
      if (depth === 0 && start >= 0) {
        try { out.push(JSON.parse(text.slice(start, i + 1))) } catch { /* skip malformed object */ }
        start = -1
      }
    }
  }
  return out
}

/** Resiliently parse the AI response into a deduplicated list of vocabulary items. */
export function parseVocabResponse(raw: string): VocabItem[] {
  let text = raw.trim()
  // Strip ```json ... ``` fences if present.
  const fenced = text.match(/```(?:json)?\s*([\s\S]*?)```/i)
  if (fenced) text = fenced[1].trim()

  const firstBracket = text.indexOf('[')
  const lastBracket = text.lastIndexOf(']')
  let parsed: unknown[] | undefined

  if (firstBracket >= 0 && lastBracket > firstBracket) {
    const slice = text.slice(firstBracket, lastBracket + 1)
    try {
      const v = JSON.parse(slice)
      if (Array.isArray(v)) parsed = v
    } catch {
      // Try removing trailing commas before ] or }.
      try {
        const v = JSON.parse(slice.replace(/,\s*([}\]])/g, '$1'))
        if (Array.isArray(v)) parsed = v
      } catch { /* fall through to salvage */ }
    }
  }

  if (!parsed) {
    const scope = firstBracket >= 0 ? text.slice(firstBracket) : text
    parsed = salvageObjects(scope)
  }

  const seen = new Set<string>()
  const out: VocabItem[] = []
  for (const entry of parsed) {
    const item = normalizeItem(entry)
    if (!item) continue
    const key = item.word.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
}

/** Format a vocabulary item as clean Markdown matching MarkRead's explanation cards. */
export function formatVocabExplanation(item: VocabItem): string {
  const headParts: string[] = []
  if (item.pos) headParts.push(`**${item.pos}**`)
  if (item.phonetic) headParts.push(`\`${item.phonetic}\``)
  const lead = headParts.length ? `${headParts.join(' ')} — **${item.meaning}**` : `**${item.meaning}**`

  const lines: string[] = [lead]
  if (item.contextMeaning && item.contextMeaning !== item.meaning) {
    lines.push('', item.contextMeaning)
  }
  const bullets: string[] = []
  if (item.usage) bullets.push(`- **用法搭配**：${item.usage}`)
  if (item.etymology) bullets.push(`- **词源助记**：${item.etymology}`)
  if (bullets.length) lines.push('', ...bullets)
  return lines.join('\n')
}

const isWordChar = (ch: string | undefined) => !!ch && /[A-Za-z0-9]/.test(ch)

/** Check that `[start, end)` sits on true Latin word boundaries in `text` (never mid-word). */
function hasWordBoundaries(text: string, start: number, end: number): boolean {
  const first = text[start]
  const last = text[end - 1]
  if (isWordChar(first) && isWordChar(text[start - 1])) return false
  if (isWordChar(last) && isWordChar(text[end])) return false
  return true
}

/** Escape a string for RegExp, allowing flexible whitespace runs between words in phrases. */
function phrasePattern(phrase: string): string {
  const escaped = phrase.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  return escaped.replace(/\s+/g, '\\s+')
}

/** Find a match of `needle` inside `haystack[from..to)` obeying word boundaries. */
function findBoundaryMatch(haystack: string, needle: string, from: number, to: number, ignoreCase: boolean): { start: number; end: number } | null {
  const pat = phrasePattern(needle)
  if (!pat) return null
  const slice = haystack.slice(from, to)
  const re = new RegExp(pat, ignoreCase ? 'gi' : 'g')
  for (let m = re.exec(slice); m; m = re.exec(slice)) {
    const start = from + m.index
    const end = start + m[0].length
    if (hasWordBoundaries(haystack, start, end)) return { start, end }
  }
  return null
}

/** Safe inflection fallback when the model returned a base lemma for an inflected single word. */
function findInflectionMatch(haystack: string, word: string, from: number, to: number): { start: number; end: number } | null {
  if (!/^[A-Za-z]{4,}$/.test(word)) return null
  const base = word.toLowerCase()
  const stem = base.endsWith('e') ? base.slice(0, -1)
    : base.endsWith('y') ? `${base.slice(0, -1)}(?:y|ie)` : base
  const re = new RegExp(`${stem}(?:e?s|e?d|ing|er|est|ly)?`, 'gi')
  const slice = haystack.slice(from, to)
  for (let m = re.exec(slice); m; m = re.exec(slice)) {
    const start = from + m.index
    const end = start + m[0].length
    if (hasWordBoundaries(haystack, start, end)) return { start, end }
  }
  return null
}

/** Locate the exact `[from, to)` span of `quote` inside `articleText` to disambiguate occurrences. */
function findQuoteWindow(articleText: string, quote?: string): { from: number; to: number } | null {
  if (!quote || quote.trim().length < 4) return null
  const pat = phrasePattern(quote)
  const m = new RegExp(pat, 'i').exec(articleText)
  if (!m) return null
  return { from: m.index, to: m.index + m[0].length }
}

export interface LocatedVocab {
  id: string
  mark: HighlightMark
  item: VocabItem
  explanation: string
}

/**
 * Locate each extracted vocabulary word inside `articleText` (from `extractRootText`) and build
 * text-anchored `HighlightMark` objects whose `start`/`end` offsets and `prefix` match `TextIndex`
 * identically. Non-overlapping and deduplicated by exact span.
 */
export function locateVocabInText(articleText: string, items: VocabItem[]): LocatedVocab[] {
  if (!articleText || !items.length) return []

  // Precompute cumulative squashed lengths so converting any raw char index -> TextIndex offset is O(1).
  const squashedAt = new Int32Array(articleText.length + 1)
  let sq = 0
  for (let i = 0; i < articleText.length; i++) {
    if (!/\s/.test(articleText[i])) sq++
    squashedAt[i + 1] = sq
  }

  const occupied: Array<[number, number]> = []
  const overlaps = (s: number, e: number) => occupied.some(([a, b]) => s < b && e > a)
  const out: LocatedVocab[] = []

  for (const item of items) {
    const win = findQuoteWindow(articleText, item.quote)
    let hit: { start: number; end: number } | null = null

    if (win) {
      hit = findBoundaryMatch(articleText, item.word, win.from, win.to, false)
        ?? findBoundaryMatch(articleText, item.word, win.from, win.to, true)
        ?? findInflectionMatch(articleText, item.word, win.from, win.to)
    }
    if (!hit) {
      hit = findBoundaryMatch(articleText, item.word, 0, articleText.length, false)
        ?? findBoundaryMatch(articleText, item.word, 0, articleText.length, true)
        ?? findInflectionMatch(articleText, item.word, 0, articleText.length)
    }
    if (!hit || overlaps(hit.start, hit.end)) continue

    const matchedText = articleText.slice(hit.start, hit.end)
    if (!squash(matchedText)) continue

    occupied.push([hit.start, hit.end])
    const startOffset = squashedAt[hit.start]
    const endOffset = squashedAt[hit.end]
    const start = { path: [-1], offset: startOffset }
    const end = { path: [-1], offset: endOffset }
    const id = JSON.stringify([start, end])
    const prefix = articleText.slice(Math.max(0, hit.start - 80), hit.start)

    out.push({
      id,
      item,
      explanation: formatVocabExplanation(item),
      mark: { start, end, text: matchedText, prefix },
    })
  }

  return out
}

/** Whether a highlight carries an auto-generated vocabulary explanation. */
export const hasVocabExplain = (m: { explain?: ExplainEntry[] }): boolean =>
  !!m.explain?.some((e) => e.action === VOCAB_ACTION)

/** Count marks on this page that have a `重点词汇` explanation. */
export function countVocabMarks(marks: Iterable<{ explain?: ExplainEntry[] }>): number {
  let n = 0
  for (const m of marks) if (hasVocabExplain(m)) n++
  return n
}

/**
 * Remove all auto-generated `重点词汇` explanations in `saved`.
 * Marks that also carry a user note or another explanation are preserved intact; marks created
 * solely for `重点词汇` are deleted cleanly. Returns the number of vocabulary annotations removed.
 */
export function clearVocabMarks(saved: HighlightRecord): number {
  let removed = 0
  for (const [id, m] of Object.entries(saved)) {
    if (!hasVocabExplain(m)) continue
    removed++
    const kept = (m.explain ?? []).filter((e) => e.action !== VOCAB_ACTION)
    if (kept.length) m.explain = kept
    else delete m.explain
    if (!m.note && !m.explain?.length) delete saved[id]
  }
  return removed
}

/**
 * Merge located vocabulary items into a page's `HighlightRecord` in place.
 * Preserves existing manual highlights, notes, and explanations; when `replaceExisting` is true,
 * old auto-generated vocabulary entries are cleared first.
 */
export function applyVocabMarks(
  saved: HighlightRecord,
  located: LocatedVocab[],
  opts?: { replaceExisting?: boolean; nowIso?: string },
): { added: number; updated: number } {
  if (opts?.replaceExisting) clearVocabMarks(saved)
  const at = opts?.nowIso ?? new Date().toISOString()
  let added = 0
  let updated = 0

  for (const loc of located) {
    const existing = saved[loc.id]
    const entry: ExplainEntry = { action: VOCAB_ACTION, text: loc.explanation, at }
    if (existing) {
      // Replace any previous 重点词汇 entry on the same mark while keeping user's note and other explanations.
      const prevIdx = existing.explain?.findIndex((e) => e.action === VOCAB_ACTION) ?? -1
      if (prevIdx >= 0) existing.explain = dropExplain(existing.explain, prevIdx)
      existing.explain = pushExplain(existing.explain, entry)
      updated++
    } else {
      saved[loc.id] = { ...loc.mark, explain: [entry] }
      added++
    }
  }
  return { added, updated }
}
