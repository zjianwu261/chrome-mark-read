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
export const PROMPTS_VERSION = 7

/** Rule shared by every built-in prompt: answer, don't announce. */
const NO_PREAMBLE = `直接给出结果，不要复述我选中的内容，不要"下面我来…""这段话的意思是…"之类的开场白和收尾话。`

/** Shipped defaults — users can edit, reorder, delete or add to these. */
export const DEFAULT_ACTIONS: PromptAction[] = [
  {
    id: 'explain',
    label: '解释',
    mode: 'run',
    enabled: true,
    prompt: `用清晰的中文解释选中文字在给定上下文中的具体含义。

{{text}}

【上下文（这段内容在网页中周围的文字，帮助你理解它的语境）】
{{context}}

要求：
1. ${NO_PREAMBLE}
2. 简单易懂，必要时举例说明
3. 补充有用的背景知识
4. 先说明它在原文中指什么或起什么作用
5. 如果选中的只是一个单词或短语，请保持简短：先给出它在这里的含义，必要时补充读音或简短例句。
6. 如果选中的是单个单词（尤其是英文等外语单词），最后加一段「词源」：用两三句话说明它的来源（如拉丁语 / 希腊语 / 古英语）、词根词缀拆解及各部分含义，以及这些如何引出它现在的意思；能帮助记忆的同根词举一两个。不清楚的不要编造。短语或句子不需要这一段。`,
  },
  {
    id: 'dictionary',
    label: '词典',
    kind: 'dictionary',
    mode: 'run',
    enabled: true,
    // Unused: this button calls the dictionary API instead of the model.
    prompt: '',
  },
  {
    id: 'anki',
    label: 'Anki',
    kind: 'anki',
    mode: 'run',
    enabled: true,
    // Unused: the card holds the selected text (Content) and its source page (Source); no model call.
    prompt: '',
  },
]

/** Ids of the actions that ship with the extension. */
export const BUILTIN_IDS = new Set(DEFAULT_ACTIONS.map((a) => a.id))

/** A fresh, deeply-cloned copy of the defaults (safe to mutate). */
export function defaultActions(): PromptAction[] {
  return DEFAULT_ACTIONS.map((a) => ({ ...a }))
}
