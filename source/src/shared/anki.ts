import type { Settings } from './types'

/** Anki card settings shared by the settings page and the background (AnkiConnect). */
export const DEFAULT_DECK = 'A1 每时每刻'
/** Used when no note type is chosen and Anki has it; otherwise 问答题 / Basic. */
export const DEFAULT_MODEL = 'templateHighlight'
export const DEFAULT_TAGS = 'MarkRead'
export const DEFAULT_FRONT = '{{Content}}'
export const DEFAULT_BACK = '{{Source}}'

export const ANKI_PLACEHOLDERS: [string, string][] = [
  ['{{Content}}', '选中的文字'],
  ['{{Source}}', '来源：网页标题，链接到原网页'],
]

/**
 * Template for every field of `model`: saved ones first; otherwise a field named Content / Source
 * gets that placeholder, else the first field gets Content and the second Source.
 */
export function fieldTemplates(settings: Pick<Settings, 'ankiFields'>, model: string, fields: string[]): Record<string, string> {
  const saved = settings.ankiFields?.[model] ?? {}
  const byName = (f: string) => /^content$/i.test(f) ? DEFAULT_FRONT : /^source$/i.test(f) ? DEFAULT_BACK : undefined
  const named = fields.some((f) => byName(f))
  return Object.fromEntries(fields.map((f, i) => [f, saved[f]
    ?? (named ? byName(f) ?? '' : i === 0 ? DEFAULT_FRONT : i === 1 ? DEFAULT_BACK : '')]))
}

export const splitTags = (tags?: string) => (tags ?? DEFAULT_TAGS).split(/[\s,，]+/).map((t) => t.trim()).filter(Boolean)
