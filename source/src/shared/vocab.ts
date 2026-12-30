/**
 * One-click key vocabulary annotation for English articles (two-stage pipeline):
 *
 *   Stage 1 (Pick): Fast AI pass selects key English words/phrases + short verbatim quotes
 *                   according to the chosen difficulty level (轻松 / 进阶 / 高阶).
 *   Stage 2 (Explain): Each located word is explained with MarkRead's exact 「解释」 prompt
 *                   (respecting any custom 「解释」 prompt in settings) and its real surrounding
 *                   paragraph as context, saved under `action: '解释'` so clicking the yellow
 *                   dotted highlight is 100% identical to manually selecting the word → 「解释」.
 *
 * Auto-generated marks carry `autoVocab: true` on `HighlightMark` (with backward-compat for
 * legacy `action === '重点词汇'` entries from 0.67.0) so they can be counted, regenerated, or
 * cleared cleanly without ever touching the user's own manual highlights, notes, or manual 解释.
 */
import { DEFAULT_ACTIONS, PLACEHOLDER_CONTEXT, PLACEHOLDER_TEXT, renderPrompt } from '../prompts'
import { squash } from './findText'
import { dropExplain, pushExplain, type ExplainEntry, type HighlightMark, type HighlightRecord } from './sync'
import type { ChatMessage } from './types'

/** Standard action label shared with manual 「解释」 so toolbar blue-dot & popup match identically. */
export const EXPLAIN_ACTION = '解释'
/** Legacy action label used in 0.67.0 (kept for backward-compatible counting/clearing). */
export const LEGACY_VOCAB_ACTION = '重点词汇'
const LEVEL_KEY = 'mr-vocab-level'

export const DEFAULT_EXPLAIN_PROMPT = DEFAULT_ACTIONS.find((a) => a.id === 'explain')!.prompt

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

/** A key vocabulary word/phrase picked from the article during Stage 1. */
export interface VocabCandidate {
  word: string
  quote?: string
}

/** Stage 1 prompt: fast selection of key English words + short verbatim quotes (no long prose). */
export function buildVocabPickMessages(chunk: string, opts: {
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
    ? `\n已挑过、请勿重复挑选的词汇：${opts.alreadyPicked.slice(-80).join(', ')}`
    : ''
  const partNote = totalChunks > 1
    ? `（这是全文的第 ${(opts.chunkIndex ?? 0) + 1}/${totalChunks} 部分）`
    : ''

  const system = `你是擅长英文精读的词汇助教。请快速阅读给定的英文文章，按指定难度挑出最值得中文读者查词精读的重点词汇和地道短语，并严格只输出一个 JSON 数组（不要解释，不要开场白、结束语或多余文字）。

筛选标准（${info.label}）：
- ${info.criteria}
- 数量控制在 ${perChunk} 个左右（短文按实际有价值的词数酌情减少，宁缺毋滥）。
- 按文章中出现的先后顺序列出；每个词只挑首次或最具代表性的一次出现，不要重复同一词。

输出格式：严格合法的 JSON 数组，每项仅包含两个字段：
- "word": 必须逐字照抄原文中出现的准确拼写与词形（保留原文大小写、时态或复数，例如原文是 "undermined" 就写 "undermined"，不要改写成原型；短语也必须与原文连续文字完全一致）
- "quote": 原文中包含该词的 5~10 个连续英文词片段（逐字照抄，用于精确定位）`

  const user = `${opts.title ? `文章标题：${opts.title}\n` : ''}${partNote}${skipNote}

【正文】
${chunk}`

  return [
    { role: 'system', content: system },
    { role: 'user', content: user.trim() },
  ]
}

/**
 * Stage 2 prompt: builds the exact same message as manually selecting `text` in MarkRead and
 * clicking 「解释」 (using the user's own customized `explainPrompt` when provided).
 */
export function buildWordExplainMessages(text: string, context: string, explainPrompt = DEFAULT_EXPLAIN_PROMPT): ChatMessage[] {
  let template = explainPrompt || DEFAULT_EXPLAIN_PROMPT
  if (!template.includes(PLACEHOLDER_TEXT)) template += '\n\n选中文字\n{{text}}'
  if (!template.includes(PLACEHOLDER_CONTEXT)) template += '\n\n上下文\n{{context}}'
  return [{ role: 'user', content: renderPrompt(template, text, context) }]
}

/** Count how many `"word"` entries have streamed in during Stage 1 (for live UI progress). */
export function countStreamedVocab(partial: string): number {
  return partial.match(/"word"\s*:\s*"/g)?.length ?? 0
}

function normalizeCandidate(raw: unknown): VocabCandidate | undefined {
  if (typeof raw === 'string') {
    const word = raw.replace(/\s+/g, ' ').trim()
    if (!word || word.length > 80 || !/[A-Za-z]/.test(word)) return undefined
    return { word }
  }
  if (!raw || typeof raw !== 'object') return undefined
  const o = raw as Record<string, unknown>
  const str = (k: string) => (typeof o[k] === 'string' ? o[k].replace(/\s+/g, ' ').trim() : '')
  const word = str('word')
  if (!word || word.length > 80 || !/[A-Za-z]/.test(word)) return undefined
  return { word, quote: str('quote') || undefined }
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

/** Resiliently parse Stage 1's AI response into a deduplicated list of vocabulary candidates. */
export function parseVocabPickResponse(raw: string): VocabCandidate[] {
  let text = raw.trim()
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
  const out: VocabCandidate[] = []
  for (const entry of parsed) {
    const item = normalizeCandidate(entry)
    if (!item) continue
    const key = item.word.toLowerCase()
    if (seen.has(key)) continue
    seen.add(key)
    out.push(item)
  }
  return out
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

/** Extract the surrounding paragraph around `[start, end)` in `articleText` (matching manual 「解释」 context). */
function extractParagraphContext(articleText: string, start: number, end: number): string {
  const prevNl = articleText.lastIndexOf('\n', Math.max(0, start - 1))
  const nextNl = articleText.indexOf('\n', end)
  const paraStart = prevNl < 0 ? 0 : prevNl + 1
  const paraEnd = nextNl < 0 ? articleText.length : nextNl
  const raw = articleText.slice(paraStart, paraEnd).replace(/\s+/g, ' ').trim()
  if (raw.length <= 1500) return raw
  // Very long paragraph: keep ~700 chars on each side of the word.
  const relStart = start - paraStart
  const relEnd = end - paraStart
  const lo = Math.max(0, relStart - 700)
  const hi = Math.min(paraEnd - paraStart, relEnd + 700)
  const slice = articleText.slice(paraStart + lo, paraStart + hi).replace(/\s+/g, ' ').trim()
  return `${lo > 0 ? '…' : ''}${slice}${hi < paraEnd - paraStart ? '…' : ''}`
}

export interface LocatedVocab {
  id: string
  mark: HighlightMark
  context: string
  /** Character position in `articleText` so Stage 2 explains words in natural reading order. */
  pos: number
}

/**
 * Locate each picked vocabulary word inside `articleText` (from `extractRootText`) and build
 * text-anchored `HighlightMark` objects + surrounding paragraph `context`.
 * Returned sorted in natural reading order, non-overlapping and deduplicated.
 */
export function locateVocabInText(articleText: string, items: VocabCandidate[]): LocatedVocab[] {
  if (!articleText || !items.length) return []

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
    const context = extractParagraphContext(articleText, hit.start, hit.end)

    out.push({
      id,
      context,
      pos: hit.start,
      mark: { start, end, text: matchedText, prefix },
    })
  }

  return out.sort((a, b) => a.pos - b.pos)
}

/** Whether a highlight was auto-annotated by one-click English vocabulary (including 0.67.0 legacy marks). */
export const isAutoVocabMark = (m: { autoVocab?: boolean; explain?: ExplainEntry[] }): boolean =>
  !!m.autoVocab || !!m.explain?.some((e) => e.action === LEGACY_VOCAB_ACTION)

/** Count marks on this page that were auto-annotated by key vocabulary extraction. */
export function countVocabMarks(marks: Iterable<{ autoVocab?: boolean; explain?: ExplainEntry[] }>): number {
  let n = 0
  for (const m of marks) if (isAutoVocabMark(m)) n++
  return n
}

/**
 * Remove all auto-generated vocabulary annotations in `saved`.
 * - Manual highlights (without `autoVocab` / legacy `重点词汇`) are never touched.
 * - If the user added a personal `note` or another custom explanation on an auto-vocab mark,
 *   the mark and user content are kept intact (only the auto-vocab flag / legacy entry is cleared).
 * - Pure auto-vocab marks are deleted cleanly.
 */
export function clearVocabMarks(saved: HighlightRecord): number {
  let removed = 0
  for (const [id, m] of Object.entries(saved)) {
    if (!isAutoVocabMark(m)) continue
    removed++
    if (m.autoVocab) {
      delete m.autoVocab
      const kept = (m.explain ?? []).filter((e) => e.action !== EXPLAIN_ACTION && e.action !== LEGACY_VOCAB_ACTION)
      if (kept.length) m.explain = kept
      else delete m.explain
      if (!m.note && !m.explain?.length) delete saved[id]
    } else {
      // Legacy 0.67.0 mark without `autoVocab` flag: strip only `重点词汇` entries.
      const kept = (m.explain ?? []).filter((e) => e.action !== LEGACY_VOCAB_ACTION)
      if (kept.length) m.explain = kept
      else delete m.explain
      if (!m.note && !m.explain?.length) delete saved[id]
    }
  }
  return removed
}

/**
 * Write one or more explained vocabulary words into a page's `HighlightRecord` in place.
 * Saves under `action: '解释'` so clicking the word behaves identically to manual 「解释」,
 * while tagging newly created marks with `autoVocab: true` for clean counting & clearing.
 */
export function applyExplainedVocab(
  saved: HighlightRecord,
  entries: Array<{ loc: LocatedVocab; explanation: string }>,
  opts?: { nowIso?: string; actionLabel?: string },
): { added: number; updated: number } {
  const at = opts?.nowIso ?? new Date().toISOString()
  const action = opts?.actionLabel || EXPLAIN_ACTION
  let added = 0
  let updated = 0

  for (const { loc, explanation } of entries) {
    const cleanText = explanation.trim()
    if (!cleanText) continue
    const existing = saved[loc.id]
    const entry: ExplainEntry = { action, text: cleanText, at }
    if (existing) {
      // Never overwrite a manual highlight's existing explanation of the same action; keep manual flag untouched.
      if (!existing.autoVocab && existing.explain?.some((e) => e.action === action)) continue
      const prevIdx = existing.explain?.findIndex((e) => e.action === action) ?? -1
      if (prevIdx >= 0) existing.explain = dropExplain(existing.explain, prevIdx)
      existing.explain = pushExplain(existing.explain, entry)
      updated++
    } else {
      saved[loc.id] = { ...loc.mark, autoVocab: true, explain: [entry] }
      added++
    }
  }
  return { added, updated }
}

/**
 * Run async tasks over `items` with bounded concurrency, preserving resilience:
 * - Fatal errors (e.g. missing/invalid API Key, 401/403/404, abort) stop the pool immediately.
 * - Transient single-word errors do not abort the rest of the batch.
 */
export async function runWithConcurrency<T>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<void>,
  opts?: { isAborted?: () => boolean; isFatal?: (err: unknown) => boolean },
): Promise<{ fatalError?: unknown; failedCount: number }> {
  let cursor = 0
  let fatalError: unknown
  let failedCount = 0
  const max = Math.max(1, Math.min(limit, items.length))

  const next = async () => {
    while (!fatalError && !opts?.isAborted?.()) {
      const idx = cursor++
      if (idx >= items.length) return
      try {
        await worker(items[idx], idx)
      } catch (e) {
        if (opts?.isAborted?.() || (e instanceof DOMException && e.name === 'AbortError')) return
        if (opts?.isFatal?.(e)) {
          fatalError = e
          return
        }
        failedCount++
      }
    }
  }

  await Promise.all(Array.from({ length: max }, next))
  return { fatalError, failedCount }
}
