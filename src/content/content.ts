import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Readability } from '@mozilla/readability'
import type { ExtractPageRequest, ExtractPageResponse } from '../shared/messages'
import { SHADOW_CSS } from './styles'
import { Root } from './ui/Root'

try {
  // ---- Floating UI in a Shadow DOM (styles fully isolated from the host page) ----
  // Nothing is injected into the page's own stylesheet, and the page's text is
  // never modified — the extension only ever draws its own floating panels.
  const host = document.createElement('div')
  host.id = 'instaexplain-host'
  document.documentElement.appendChild(host)

  const shadow = host.attachShadow({ mode: 'open' })
  const styleEl = document.createElement('style')
  styleEl.textContent = SHADOW_CSS
  const container = document.createElement('div')
  shadow.append(styleEl, container)

  createRoot(container).render(createElement(Root, { host }))
} catch (e) {
  console.error('[InstaExplain] Failed to initialize content script:', e)
}

// ---- Page extraction for the side panel ("总结当前网页") ----
chrome.runtime.onMessage.addListener(
  (msg: ExtractPageRequest, _sender, sendResponse: (res: ExtractPageResponse) => void) => {
    if (msg?.type !== 'EXTRACT_PAGE') return false
    try {
      const article = new Readability(document.cloneNode(true) as Document).parse()
      const text = (article?.textContent ?? document.body?.innerText ?? '')
        .replace(/\n{3,}/g, '\n\n')
        .trim()
        .slice(0, 15000)
      if (!text) {
        sendResponse({ ok: false, error: '未能从当前页面提取到正文内容。' })
      } else {
        sendResponse({
          ok: true,
          title: article?.title || document.title,
          text,
          url: location.href,
        })
      }
    } catch (e) {
      sendResponse({ ok: false, error: `提取页面内容失败：${e instanceof Error ? e.message : String(e)}` })
    }
    return false
  },
)
