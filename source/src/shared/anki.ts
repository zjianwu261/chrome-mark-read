import type { Settings } from './types'

/** Anki card settings shared by the settings page and the background (AnkiConnect). */
export const DEFAULT_DECK = 'MarkRead'
export const DEFAULT_TAGS = 'MarkRead'
export const DEFAULT_FRONT = '{{text}}'
export const DEFAULT_BACK = '{{meaning}}<hr>{{context}}<br><br><small>{{source}}</small>'

export const ANKI_PLACEHOLDERS: [string, string][] = [
  ['{{text}}', '选中的文字'],
  ['{{meaning}}', '释义：单个英文单词查词典，其他内容用「解释」的提示词问 AI'],
  ['{{context}}', '原文句子，选中部分加粗'],
  ['{{source}}', '来源链接（显示网页标题）'],
  ['{{title}}', '网页标题'],
  ['{{url}}', '网址'],
]

/** Template for every field of `model`: saved ones, else first field = 选中文字, second = 释义 + 原句 + 来源. */
export function fieldTemplates(settings: Pick<Settings, 'ankiFields'>, model: string, fields: string[]): Record<string, string> {
  const saved = settings.ankiFields?.[model] ?? {}
  return Object.fromEntries(fields.map((f, i) => [f, saved[f] ?? (i === 0 ? DEFAULT_FRONT : i === 1 ? DEFAULT_BACK : '')]))
}

export const splitTags = (tags?: string) => (tags ?? DEFAULT_TAGS).split(/[\s,，]+/).map((t) => t.trim()).filter(Boolean)
