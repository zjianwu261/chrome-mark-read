import type { ExtractArticleRequest, ExtractArticleResponse } from '../shared/messages'
import { getArticle, putArticle, type StoredArticle } from '../shared/idb'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const textLength = (html: string) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, '').length
const MIN_TEXT = 300

export const remoteKey = (url: string) => `url:${url}`

/** Resolves when the tab finished loading (or after `timeout` ms, so a slow page does not hang forever). */
function waitComplete(tabId: number, timeout: number): Promise<void> {
  return new Promise((resolve) => {
    const done = () => { chrome.tabs.onUpdated.removeListener(listener); clearTimeout(timer); resolve() }
    const listener = (id: number, change: chrome.tabs.TabChangeInfo) => { if (id === tabId && change.status === 'complete') done() }
    const timer = setTimeout(done, timeout)
    chrome.tabs.onUpdated.addListener(listener)
    void chrome.tabs.get(tabId).then((t) => { if (t.status === 'complete') done() }, done)
  })
}

/**
 * Article for an entry with no local copy. Cached in IndexedDB (`url:<url>`), so the
 * next open is instant and offline. Otherwise the original page is opened in an inactive
 * helper tab, given time to render (JS-heavy sites), extracted with Readability through
 * the content script, and the helper tab is closed again.
 */
export async function fetchRemoteArticle(url: string, titleHint: string, opts: { fresh?: boolean } = {}): Promise<StoredArticle> {
  const cached = opts.fresh ? undefined : await getArticle(remoteKey(url)).catch(() => undefined)
  if (cached) return cached

  const tab = await chrome.tabs.create({ url, active: false })
  try {
    if (tab.id == null) throw new Error('无法打开原网页。')
    await waitComplete(tab.id, 30000)
    await sleep(1500) // let client-side rendering settle
    const started = Date.now()
    let best: ExtractArticleResponse | undefined
    let lastError = ''
    for (;;) {
      try {
        const res: ExtractArticleResponse = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_ARTICLE' } satisfies ExtractArticleRequest, { frameId: 0 })
        if (res?.ok && res.content) {
          if (!best || textLength(res.content) > textLength(best.content ?? '')) best = res
          if (textLength(res.content) >= MIN_TEXT) break
        } else lastError = res?.error ?? ''
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e)
      }
      if (Date.now() - started > 8000) break
      await sleep(1500)
    }
    if (!best?.content || textLength(best.content) < 20) {
      const unreachable = !lastError || /Receiving end|Could not establish|Cannot access|connection/i.test(lastError)
      throw new Error(unreachable ? '无法读取原网页（页面没有加载成功，或浏览器不允许扩展访问它）。' : lastError)
    }
    const article: StoredArticle = {
      id: remoteKey(url),
      title: best.title || titleHint || url,
      url,
      siteName: best.siteName || new URL(url).hostname,
      byline: best.byline || '',
      content: best.content,
      savedAt: new Date().toISOString(),
    }
    await putArticle(article).catch(() => {})
    return article
  } finally {
    if (tab.id != null) void chrome.tabs.remove(tab.id).catch(() => {})
  }
}
