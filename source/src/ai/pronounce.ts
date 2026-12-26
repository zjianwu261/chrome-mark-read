/**
 * How an English word sounds: IPA (British / American) and recordings, key-less.
 * Youdao has both accents but only answers without a foreign Origin (the extension's background, not a web
 * page); dictionaryapi.dev answers anyone, mostly with one transcription and no accent given.
 */
export interface Phonetics { uk?: string; us?: string; /** Accent not known. */ any?: string }
export type Accent = 'uk' | 'us'

/** The selection as one English word, without quotes and punctuation around it; undefined for anything else. */
export function singleWord(text: string): string | undefined {
  const w = text.trim().replace(/^[^a-z]+|[^a-z]+$/gi, '').replace(/’/g, "'")
  // Something other than punctuation was cut off (「word 单词」, 3rd): not a plain word.
  if (/[\p{L}\p{N}]/u.test(text.replace(/’/g, "'").replace(w, ''))) return undefined
  return w.length > 1 && w.length <= 40 && /^[a-z]+(?:[-'][a-z]+)*$/i.test(w) ? w : undefined
}

export const audioUrl = (word: string, accent: Accent) =>
  `https://dict.youdao.com/dictvoice?audio=${encodeURIComponent(word.toLowerCase())}&type=${accent === 'uk' ? 1 : 2}`

/** The first transcription, without slashes ("ˌepɪˈstiːmɪk; ˌepɪˈstemɪk" lists variants). */
const clean = (s: unknown) => typeof s === 'string' ? s.split(/[;,；，]/)[0].replace(/^[\s/[]+|[\s/\]]+$/g, '') || undefined : undefined

async function json(url: string): Promise<unknown> {
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { Accept: 'application/json' } }).catch(() => undefined)
  return res?.ok ? res.json().catch(() => undefined) : undefined
}

export async function freePhonetics(word: string): Promise<Phonetics> {
  const data = await json('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(word.toLowerCase()))
  if (!Array.isArray(data)) return {}
  const out: Phonetics = {}
  for (const e of data as { phonetic?: unknown; phonetics?: { text?: unknown; audio?: unknown }[] }[]) {
    for (const p of Array.isArray(e?.phonetics) ? e.phonetics : []) {
      // The accent only shows in the recording's name (…/word-uk.mp3).
      const accent = /-(uk|us)\.mp3$/.exec(String(p?.audio ?? ''))?.[1] as Accent | undefined
      const ipa = clean(p?.text)
      if (accent && ipa) out[accent] ??= ipa
    }
    out.any ??= clean(e?.phonetic) ?? (Array.isArray(e?.phonetics) ? e.phonetics.map((p) => clean(p?.text)).find(Boolean) : undefined)
  }
  return out.uk && out.us ? { uk: out.uk, us: out.us } : { any: out.any ?? out.uk ?? out.us }
}

export async function phonetics(word: string): Promise<Phonetics> {
  const data = await json('https://dict.youdao.com/jsonapi?q=' + encodeURIComponent(word.toLowerCase())) as { ec?: { word?: { ukphone?: unknown; usphone?: unknown }[] } } | undefined
  const entry = Array.isArray(data?.ec?.word) ? data.ec.word[0] : undefined
  const uk = clean(entry?.ukphone)
  const us = clean(entry?.usphone)
  return uk || us ? { uk, us } : freePhonetics(word)
}

/** The recording, for the background to hand to a page (whose own rules may forbid loading it). */
export async function recording(word: string, accent: Accent): Promise<string | undefined> {
  const res = await fetch(audioUrl(word, accent), { signal: AbortSignal.timeout(8000) }).catch(() => undefined)
  if (!res?.ok || !res.headers.get('content-type')?.startsWith('audio/')) return undefined
  const bytes = new Uint8Array(await res.arrayBuffer())
  let s = ''
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000))
  return btoa(s)
}
