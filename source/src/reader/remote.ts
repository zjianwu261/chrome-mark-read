import type { ExtractArticleRequest, ExtractArticleResponse } from '../shared/messages'
import { isXUrl } from '../content/extractX'
import { getArticle, putArticle, type StoredArticle } from '../shared/idb'

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const textLength = (html: string) => html.replace(/<[^>]*>/g, '').replace(/\s+/g, '').length
const hasImage = (html: string) => /<img\b/i.test(html)
const MIN_TEXT = 300
/** Sites like X (x.com / twitter.com) defer React/GraphQL hydration in hidden (active: false) tabs. */
const needsVisibleWindow = (url: string) => isXUrl(url) || /^https?:\/\/t\.co\//i.test(url)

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

async function openHelper(url: string, visible: boolean): Promise<{ tabId: number; close: () => Promise<void> }> {
  if (visible && typeof chrome.windows?.create === 'function') {
    const win = await chrome.windows.create({ url, type: 'popup', focused: false, width: 1000, height: 800 })
    const tabId = win?.tabs?.[0]?.id
    const winId = win?.id
    if (tabId != null) {
      return {
        tabId,
        close: async () => {
          if (winId != null) await chrome.windows.remove(winId).catch(() => {})
          else await chrome.tabs.remove(tabId).catch(() => {})
        },
      }
    }
    if (winId != null) await chrome.windows.remove(winId).catch(() => {})
  }
  const tab = await chrome.tabs.create({ url, active: false })
  if (tab.id == null) throw new Error('无法打开原网页。')
  return { tabId: tab.id, close: async () => { await chrome.tabs.remove(tab.id!).catch(() => {}) } }
}

async function extractFromHelper(url: string, visible: boolean): Promise<{ best?: ExtractArticleResponse; lastError: string; finalUrl: string }> {
  const helper = await openHelper(url, visible)
  try {
    await waitComplete(helper.tabId, 30000)
    await sleep(1500) // let client-side rendering settle
    const finalUrl = (await chrome.tabs.get(helper.tabId).catch(() => undefined))?.url || url
    const isX = isXUrl(finalUrl) || isXUrl(url)
    const maxWait = isX ? 18000 : 8000
    const started = Date.now()
    let best: ExtractArticleResponse | undefined
    let lastError = ''
    let prevSize = -1
    let settled = 0
    let injected = false
    for (;;) {
      try {
        const res: ExtractArticleResponse = await chrome.tabs.sendMessage(helper.tabId, { type: 'EXTRACT_ARTICLE', expand: true } satisfies ExtractArticleRequest, { frameId: 0 })
        if (res?.ok && res.content) {
          const len = textLength(res.content)
          const size = res.content.length
          if (!best || len > textLength(best.content ?? '') || (len === textLength(best.content ?? '') && size > (best.content?.length ?? 0))) best = res
          if (!isX && len >= MIN_TEXT) break
          // Wait for two consecutive matching polls on X (or short pages) so expanding / article hydration finishes.
          if (size > 0 && size === prevSize) { if (++settled >= 1) break }
          else { prevSize = size; settled = 0 }
        } else lastError = res?.error ?? ''
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e)
        if (!injected && /Receiving end|Could not establish/i.test(lastError) && typeof chrome.scripting?.executeScript === 'function') {
          injected = true
          await chrome.scripting.executeScript({ target: { tabId: helper.tabId }, files: ['content.js'] }).catch(() => {})
          await sleep(500)
          continue
        }
      }
      if (Date.now() - started > maxWait) break
      await sleep(1500)
    }
    return { best, lastError, finalUrl }
  } finally {
    await helper.close()
  }
}

/**
 * Article for an entry with no local copy. Cached in IndexedDB (`url:<url>`), so the
 * next open is instant and offline. Otherwise the original page is opened in a helper tab
 * (or an unfocused visible popup window for JS-heavy sites like X that stall in hidden tabs),
 * extracted through the content script, and closed again.
 */
export async function fetchRemoteArticle(url: string, titleHint: string, opts: { fresh?: boolean } = {}): Promise<StoredArticle> {
  const cached = opts.fresh ? undefined : await getArticle(remoteKey(url)).catch(() => undefined)
  if (cached) return cached

  const startVisible = needsVisibleWindow(url)
  let { best, lastError, finalUrl } = await extractFromHelper(url, startVisible)
  const isOk = (b?: ExtractArticleResponse, u = finalUrl) =>
    !!b?.content && (textLength(b.content) >= 20 || hasImage(b.content) || (isXUrl(u) && textLength(b.content) > 0))

  // Hidden tab got nothing (e.g. SPA or redirect to X that stalls while hidden): retry once in an unfocused visible window.
  if (!isOk(best) && !startVisible && typeof chrome.windows?.create === 'function') {
    ({ best, lastError, finalUrl } = await extractFromHelper(url, true))
  }

  if (!isOk(best) || !best?.content) {
    const unreachable = !lastError || /Receiving end|Could not establish|Cannot access|connection/i.test(lastError)
    throw new Error(unreachable ? '无法读取原网页（页面没有加载成功，或浏览器不允许扩展访问它）。' : lastError)
  }
  const article: StoredArticle = {
    id: remoteKey(url),
    title: best.title || titleHint || url,
    url,
    siteName: best.siteName || new URL(finalUrl || url).hostname,
    byline: best.byline || '',
    content: best.content,
    savedAt: new Date().toISOString(),
  }
  await putArticle(article).catch(() => {})
  return article
}
