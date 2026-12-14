/**
 * Key-less, instant dictionary lookup — no model call, no API key.
 *
 * Sources, in order:
 *   1. Youdao jsonapi   — Chinese senses, IPA, Chinese-translated examples, phrases, etymology
 *   2. dictionaryapi.dev — English definitions (fallback when Youdao has nothing)
 *
 * Runs in the background service worker so the page never sees a cross-origin
 * request.
 */

const YOUDAO = 'https://dict.youdao.com/jsonapi?q='
const FREE_DICT = 'https://api.dictionaryapi.dev/api/v2/entries/en/'

/** A single English word, or a hyphenated / apostrophised one (don't, mother-in-law). */
const WORD_PATTERN = /^[a-z]+(?:[-'’][a-z]+)*$/i

export function isEnglishWord(text: string): boolean {
  return WORD_PATTERN.test(text.trim())
}

// ---------- shared helpers ----------

function str(value: unknown): string {
  const s = Array.isArray(value) ? value.join('') : value
  return typeof s === 'string' ? s.replace(/<[^>]+>/g, '').trim() : ''
}

function clip(text: string, max: number): string {
  const flat = text.replace(/\s+/g, ' ').trim()
  return flat.length > max ? flat.slice(0, max) + '…' : flat
}

/** Youdao swaps arrays for objects depending on the field — never trust the shape. */
function asArray<T>(value: unknown): T[] {
  return Array.isArray(value) ? (value as T[]) : []
}

// ---------- Youdao ----------

interface YoudaoSense {
  tr?: unknown
}

interface YoudaoWord {
  usphone?: string
  ukphone?: string
  trs?: YoudaoSense[]
  wfs?: { wf?: { name?: string; value?: string } }[]
}

interface YoudaoData {
  ec?: { word?: YoudaoWord[] }
  blng_sents_part?: { 'sentence-pair'?: { sentence?: string; 'sentence-translation'?: string }[] }
  phrs?: { phrs?: { phr?: { headword?: { l?: { i?: unknown } }; trs?: YoudaoSense[] } }[] }
  etym?: { etyms?: { zh?: { value?: string }[] } }
}
/** Youdao's JSON is loose — `tr` is sometimes an array, sometimes an object. */
function trsSenses(trs: unknown): string[] {
  if (!Array.isArray(trs)) return []
  const out: string[] = []
  for (const item of trs) {
    const tr = (item as { tr?: unknown } | null)?.tr
    const list = Array.isArray(tr) ? tr : tr ? [tr] : []
    for (const one of list) {
      const text = str((one as { l?: { i?: unknown } } | null)?.l?.i)
      if (text) out.push(text)
    }
  }
  return out
}

/** One line per part of speech: "n. 时间；时刻；次；节奏". */
function chineseSenses(word: YoudaoWord): { pos: string; gloss: string }[] {
  const rows: { pos: string; gloss: string }[] = []
  for (const trs of asArray<YoudaoSense>(word.trs)) {
    const text = trsSenses([trs]).join('')
    if (!text) continue
    // "（塞）鲁恩（人名）" and friends are dictionary noise, not meanings.
    if (/^\s*【|人名|姓氏|地名/.test(text)) continue
    const match = text.match(/^((?:[a-z]+\.)+)\s*/i)
    const pos = match ? match[1] : ''
    const body = match ? text.slice(match[0].length) : text
    const senses = body.split(/[；;]/)
      .map((s) => s.replace(/^（[^）]*）\s*/, '').trim())
      .filter(Boolean)
    // Short senses read better in a narrow panel.
    const ordered = [
      ...senses.filter((s) => s.length <= 12),
      ...senses.filter((s) => s.length > 12).map((s) => clip(s, 14)),
    ]
    const picked = ordered.slice(0, 4)
    if (picked.length > 0) rows.push({ pos, gloss: picked.join('；') })
  }
  return rows.slice(0, 4)
}

function youdaoExamples(data: YoudaoData): { en: string; zh: string }[] {
  const pairs = asArray<{ sentence?: string; 'sentence-translation'?: string }>(
    data.blng_sents_part?.['sentence-pair'],
  )
  return pairs
    .map((p) => ({ en: str(p.sentence), zh: str(p['sentence-translation']) }))
    .filter((p) => p.en && p.zh)
    .slice(0, 2)
}

function youdaoPhrases(data: YoudaoData): string[] {
  const list = asArray<{ phr?: { headword?: { l?: { i?: unknown } }; trs?: YoudaoSense[] } }>(
    data.phrs?.phrs,
  )
  return list
    .map((item) => {
      const head = str(item.phr?.headword?.l?.i)
      const tr = trsSenses(item.phr?.trs).join('；')
      return head && tr ? `${head} ${tr}` : ''
    })
    .filter(Boolean)
    .slice(0, 3)
}

function youdaoEtymology(data: YoudaoData): string {
  const first = asArray<{ value?: string }>(data.etym?.etyms?.zh)[0]
  return clip(str(first?.value), 140)
}

function formatChinese(data: YoudaoData, word: string): string | null {
  const entry = data.ec?.word?.[0]
  if (!entry) return null
  const senses = chineseSenses(entry)
  if (senses.length === 0) return null

  const uk = entry.ukphone?.trim() ?? ''
  const us = entry.usphone?.trim() ?? ''
  const phonetics = [
    uk ? `英 /${uk}/` : '',
    us && us !== uk ? `美 /${us}/` : '',
  ].filter(Boolean).join(' · ')

  const forms = asArray<{ wf?: { name?: string; value?: string } }>(entry.wfs)
    .map((w) => (w.wf?.name && w.wf?.value ? `${w.wf.name} ${w.wf.value}` : ''))
    .filter(Boolean)
    .slice(0, 4)

  const blocks: string[] = [`### ${word}`]
  if (phonetics) blocks.push(phonetics)
  blocks.push(senses.map((s) => `- **${s.pos || '释义'}** ${s.gloss}`).join('\n'))

  const examples = youdaoExamples(data)
  if (examples.length > 0) {
    blocks.push('**例句**\n' + examples
      .map((e, i) => `${i + 1}. ${e.en}\n   - ${e.zh}`)
      .join('\n'))
  }

  const phrases = youdaoPhrases(data)
  if (phrases.length > 0) blocks.push('**短语**\n' + phrases.map((p) => `- ${p}`).join('\n'))

  if (forms.length > 0) blocks.push(`变形：${forms.join(' · ')}`)

  const etymology = youdaoEtymology(data)
  if (etymology) blocks.push(`> 词源：${etymology}`)

  return blocks.join('\n\n')
}

async function youdaoText(word: string): Promise<string | null> {
  const response = await fetch(YOUDAO + encodeURIComponent(word), {
    signal: AbortSignal.timeout(6000),
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) return null
  const data = (await response.json().catch(() => null)) as YoudaoData | null
  if (!data) return null
  // A malformed payload must never break the panel — just fall back.
  try {
    return formatChinese(data, word)
  } catch {
    return null
  }
}

// ---------- Free Dictionary API (English fallback) ----------

interface ApiDefinition {
  definition?: string
  example?: string
}

interface ApiMeaning {
  partOfSpeech?: string
  definitions?: ApiDefinition[]
}

interface ApiEntry {
  word?: string
  phonetic?: string
  phonetics?: { text?: string }[]
  origin?: string
  meanings?: ApiMeaning[]
}

function phoneticOf(entry: ApiEntry): string {
  const fromList = entry.phonetics?.find((p) => p.text)?.text?.trim() ?? ''
  return (entry.phonetic || fromList).replace(/^\/+|\/+$/g, '')
}

/** Up to three parts of speech, two senses each. */
function formatMeanings(entries: ApiEntry[]): string {
  const byPos = new Map<string, string[]>()
  const seen = new Set<string>()

  for (const entry of entries) {
    if (byPos.size >= 3) break
    for (const meaning of asArray<ApiMeaning>(entry.meanings)) {
      if (byPos.size >= 3 && !byPos.has((meaning.partOfSpeech ?? '').trim())) break
      const pos = (meaning.partOfSpeech ?? '').trim() || '释义'
      const bucket = byPos.get(pos) ?? []
      for (const sense of asArray<ApiDefinition>(meaning.definitions)) {
        if (bucket.length >= 2) break
        const def = sense.definition?.trim()
        if (!def || seen.has(def)) continue
        seen.add(def)
        const example = sense.example?.trim()
        bucket.push(`${bucket.length + 1}. ${def}${example ? `\n   - *${example}*` : ''}`)
      }
      if (bucket.length > 0) byPos.set(pos, bucket)
    }
  }

  return [...byPos].map(([pos, lines]) => `**${pos}**\n${lines.join('\n')}`).join('\n\n')
}

async function freeDictionaryText(word: string): Promise<{ text: string | null; status: number }> {
  const response = await fetch(FREE_DICT + encodeURIComponent(word), {
    signal: AbortSignal.timeout(8000),
    headers: { Accept: 'application/json' },
  })
  if (!response.ok) return { text: null, status: response.status }

  const data: unknown = await response.json().catch(() => null)
  if (!Array.isArray(data) || data.length === 0) return { text: null, status: response.status }

  const entries = data as ApiEntry[]
  const meanings = formatMeanings(entries)
  if (!meanings) return { text: null, status: response.status }

  const ipa = entries.map(phoneticOf).find(Boolean) ?? ''
  const origin = entries.map((e) => e.origin?.trim()).find(Boolean) ?? ''

  const text = [
    `### ${word}`,
    ipa ? `/${ipa}/` : '',
    meanings,
    origin ? `> 词源：${clip(origin, 140)}` : '',
  ]
    .filter(Boolean)
    .join('\n\n')

  return { text, status: response.status }
}

// ---------- public API ----------

export interface DictionaryResult {
  ok: boolean
  /** Ready-to-render Markdown. */
  text?: string
  error?: string
}

export async function lookupDictionary(word: string): Promise<DictionaryResult> {
  const w = word.trim().toLowerCase()
  if (!WORD_PATTERN.test(w)) {
    return { ok: false, error: '词典只查单个英文单词；这段选中的是句子或短语，可以改用「解释」。' }
  }

  const [chinese, english] = await Promise.allSettled([youdaoText(w), freeDictionaryText(w)])

  const chineseText = chinese.status === 'fulfilled' ? chinese.value : null
  if (chineseText) return { ok: true, text: chineseText }

  const fallback = english.status === 'fulfilled' ? english.value : null
  if (fallback?.text) return { ok: true, text: fallback.text }

  if (fallback?.status === 404) {
    return { ok: false, error: `词典里没有收录 “${w}”，可以改用「解释」问 AI。` }
  }
  return { ok: false, error: '词典请求失败，请检查网络后重试。' }
}
