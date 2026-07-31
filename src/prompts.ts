/** Prompt templates for the selection toolbar actions. */

export function explainPrompt(text: string): string {
  return `你是一名优秀的老师。请解释下面内容：

${text}

要求：
1. 简单易懂
2. 举例说明
3. 给出背景知识`
}

export function translatePrompt(text: string): string {
  return `请翻译：

${text}

要求：保持专业术语准确。（自动判断中英互译：中文译成英文，英文译成中文）`
}

export function summarizePrompt(text: string): string {
  return `总结下面文章：

${text}

输出：
1. 核心观点
2. 关键事实
3. 结论`
}

/** System prompt used for free-form Q&A with a text selection as context. */
export function selectionContextPrompt(text: string): string {
  return `用户正在浏览网页，选中了以下内容，后续问题都与此相关：

${text}`
}

/** User prompt used by the side panel "总结当前网页" button. */
export function summarizePagePrompt(title: string, url: string, text: string): string {
  return `总结下面这篇文章：

标题：${title}
链接：${url}

正文：
${text}

输出：
1. 核心观点
2. 关键事实
3. 结论`
}

/** System prompt for side-panel Q&A that carries the current page as context. */
export function pageContextPrompt(title: string, url: string, text: string): string {
  return `用户正在浏览网页，以下是页面内容，回答问题时请结合该上下文：

标题：${title}
链接：${url}

正文：
${text}`
}
