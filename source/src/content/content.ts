import { createElement } from 'react'
import { createRoot } from 'react-dom/client'
import { Readability } from '@mozilla/readability'
import type { ExtractPageRequest, ExtractPageResponse, ExtractArticleRequest, ExtractArticleResponse } from '../shared/messages'
import { extractX, extractXFallback, isXUrl } from './extractX'
import { SHADOW_CSS } from './styles'
import { Root } from './ui/Root'
import { hasExtensionContext, isContextInvalidated } from './extensionContext'
import { listenForSaveToasts } from './saveToast'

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

  const root = createRoot(container)
  const isPdf = location.href.startsWith(chrome.runtime.getURL('pdf/index.html#'))
  let disposed = false
  const checkContext = () => {
    if (disposed) return false
    if (hasExtensionContext()) return true
    disposed = true
    document.removeEventListener('pointerdown', checkContext, true)
    document.removeEventListener('keydown', checkContext, true)
    host.removeEventListener('click', onClick, true)
    host.remove()
    queueMicrotask(() => root.unmount())
    return false
  }
  const onClick = (event: MouseEvent) => {
    if (!checkContext()) event.stopImmediatePropagation()
  }
  document.addEventListener('pointerdown', checkContext, true)
  document.addEventListener('keydown', checkContext, true)
  host.addEventListener('click', onClick, true)
  root.render(createElement(Root, { host, isPdf, checkContext }))
} catch (e) {
  if (!isContextInvalidated(e)) console.error('[MarkRead] Failed to initialize content script:', e)
}

// ---- Save notices (shortcut / page menu) ----
if (window === window.top) { try { listenForSaveToasts() } catch { /* extension reloaded */ } }

// ---- Page extraction for the side panel ("总结当前网页") & save-page ----
try {
  chrome.runtime?.onMessage.addListener(
    (msg: ExtractPageRequest | ExtractArticleRequest, _sender, sendResponse: (res: ExtractPageResponse | ExtractArticleResponse) => void) => {
      if (msg?.type === 'EXTRACT_ARTICLE') {
        try {
          if (msg.expand && isXUrl(location.href)) {
            for (const btn of [...document.querySelectorAll<HTMLElement>('[data-testid="primaryColumn"] [data-testid="tweet-text-show-more-link"]')]) {
              btn.click()
            }
          }
          const clone = document.cloneNode(true) as Document
          const live = document.images
          const copies = clone.images
          for (let i = 0; i < Math.min(live.length, copies.length); i++) {
            const loaded = live[i].currentSrc
            if (loaded && !loaded.startsWith('data:')) {
              copies[i].setAttribute('src', loaded)
              copies[i].removeAttribute('srcset')
            }
          }
          const x = extractX(clone, location.href)
          if (x.handled) {
            if (x.ok) sendResponse({ ok: true, ...x.article } satisfies ExtractArticleResponse)
            else sendResponse({ ok: false, error: x.error } satisfies ExtractArticleResponse)
            return false
          }
          const article = new Readability(clone).parse()
          if (!article?.content) {
            const xFallback = extractXFallback(clone, location.href)
            if (xFallback) {
              sendResponse({ ok: true, ...xFallback } satisfies ExtractArticleResponse)
            } else {
              sendResponse({ ok: false, error: '未能从当前页面提取到正文内容。' } satisfies ExtractArticleResponse)
            }
          } else {
            sendResponse({
              ok: true,
              title: article.title || document.title,
              content: article.content,
              byline: article.byline ?? '',
              siteName: article.siteName ?? new URL(location.href).hostname,
              url: location.href,
            } satisfies ExtractArticleResponse)
          }
        } catch (e) {
          sendResponse({ ok: false, error: `提取失败：${e instanceof Error ? e.message : String(e)}` } satisfies ExtractArticleResponse)
        }
        return false
      }
      if (msg?.type !== 'EXTRACT_PAGE') return false
      try {
        const clone = document.cloneNode(true) as Document
        const x = extractX(clone, location.href)
        if (x.handled && x.ok) {
          const text = x.article.content.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 15000)
          sendResponse({ ok: true, title: x.article.title, text, url: location.href })
          return false
        }
        const article = new Readability(clone).parse()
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
} catch (error) {
  if (!isContextInvalidated(error)) throw error
}
