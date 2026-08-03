import type { PromptAction } from './shared/types'

/**
 * Prompt templates for the selection toolbar.
 *
 * Templates support two placeholders:
 *   {{text}}     the selected (underlined) text
 *   {{context}}  the surrounding paragraph on the page
 *
 * If no context is available, the whole PARAGRAPH (blank-line delimited block)
 * containing {{context}} is dropped — otherwise a template like
 *
 *     【上下文】
 *     {{context}}
 *
 * would leave a dangling heading with nothing under it.
 */

export const PLACEHOLDER_TEXT = '{{text}}'
export const PLACEHOLDER_CONTEXT = '{{context}}'

/** Fill a template with the selection and its surrounding context. */
export function renderPrompt(template: string, text: string, context?: string): string {
  const ctx = (context ?? '').trim()

  // Without context, drop each paragraph that references it (heading included).
  const body = ctx
    ? template
    : template
        .split(/\n\s*\n/)
        .filter((block) => !block.includes(PLACEHOLDER_CONTEXT))
        .join('\n\n')

  return body
    .split(PLACEHOLDER_CONTEXT)
    .join(ctx)
    .split(PLACEHOLDER_TEXT)
    .join(text)
    .trim()
}

/**
 * Bump this whenever the built-in prompts below change. Actions the user has
 * never edited are refreshed to the new wording; edited ones are left alone.
 */
export const PROMPTS_VERSION = 2

/** Rule shared by every built-in prompt: answer, don't announce. */
const NO_PREAMBLE = `直接给出结果，不要复述我选中的内容，不要"下面我来…""这段话的意思是…"之类的开场白和收尾话。`

/** Shipped defaults — users can edit, reorder, delete or add to these. */
export const DEFAULT_ACTIONS: PromptAction[] = [
  {
    id: 'explain',
    label: '解释',
    mode: 'run',
    enabled: true,
    prompt: `你是一名优秀的老师。解释下面这段内容：

{{text}}

【上下文（这段内容在网页中周围的文字，帮助你理解它的语境）】
{{context}}

要求：
1. ${NO_PREAMBLE}
2. 简单易懂，必要时举例说明
3. 补充有用的背景知识
4. 如果上下文里有相关信息，结合上下文解释`,
  },
  {
    id: 'translate',
    label: '翻译',
    mode: 'run',
    enabled: true,
    prompt: `翻译下面这段内容：

{{text}}

【上下文（帮助理解术语和语境）】
{{context}}

要求：
1. 只输出译文本身，不要原文、不要解释、不要开场白
2. 中文译成英文，英文译成中文
3. 专业术语保持准确，结合上下文选择最合适的译法`,
  },
  {
    id: 'summary',
    label: '总结',
    mode: 'run',
    enabled: true,
    prompt: `总结下面这段内容：

{{text}}

【上下文（这段内容在网页中周围的文字）】
{{context}}

要求：${NO_PREAMBLE}

按这三点输出：
1. 核心观点
2. 关键事实
3. 结论`,
  },
  {
    id: 'ask',
    label: '问 AI',
    mode: 'chat',
    enabled: true,
    prompt: `用户正在浏览网页，选中了以下内容，后续问题都与此相关：

{{text}}

【选中内容在网页中的上下文】
{{context}}

回答时直接切入正题，不要复述选中的内容，不要开场白。`,
  },
]

/** Ids of the actions that ship with the extension. */
export const BUILTIN_IDS = new Set(DEFAULT_ACTIONS.map((a) => a.id))

/** A fresh, deeply-cloned copy of the defaults (safe to mutate). */
export function defaultActions(): PromptAction[] {
  return DEFAULT_ACTIONS.map((a) => ({ ...a }))
}
