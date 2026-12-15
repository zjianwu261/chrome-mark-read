import type { ExtractArticleRequest, ExtractArticleResponse, SavePageRequest, SavePageResponse, SavedPageEntry } from '../shared/messages'
import { putArticle } from '../shared/idb'
import { editPages, findSamePage, listPages } from '../shared/pages'
import { getDriveState, syncNow } from './drive'
import { buildCleanHtml, inlineImages } from './pageHtml'

/**
 * Save the article: it is stored in IndexedDB and recorded as a page, then uploaded to
 * Google Drive (MarkRead/pages). If Drive is not connected, or the upload fails, the
 * record stays `pending` and is uploaded by a later sync (startup, alarm, connect, 立即同步).
 * Nothing is written to local folders or the Downloads directory.
 */
export async function savePage(tab: chrome.tabs.Tab | undefined, given?: SavePageRequest['article']): Promise<SavePageResponse> {
  let article: ExtractArticleResponse | undefined
  if (given) {
    article = { ok: true, ...given }
  } else {
    if (tab?.id == null) return { ok: false, error: '未找到当前标签页。' }
    try {
      article = await chrome.tabs.sendMessage(tab.id, { type: 'EXTRACT_ARTICLE' } satisfies ExtractArticleRequest, { frameId: 0 })
    } catch {
      return { ok: false, error: '无法读取此页面（浏览器内置页、商店页不支持；新安装扩展后请先刷新页面）。' }
    }
  }
  if (!article?.ok || !article.content) return { ok: false, error: article?.error || '未能识别出正文。' }

  try {
    const url = article.url || tab?.url || ''
    const title = article.title || tab?.title || '未命名'
    const siteName = article.siteName || (url ? new URL(url).hostname : '')
    const content = await inlineImages(article.content)
    // Already saved (same URL): refresh that record's content instead of adding a second copy.
    const same = url ? findSamePage(await listPages(), url) : undefined
    const id = same?.id ?? crypto.randomUUID()
    const savedAt = same?.savedAt ?? new Date().toISOString()
    const byline = article.byline || ''
    const size = new TextEncoder().encode(buildCleanHtml({ id, title, url, siteName, byline, savedAt, content })).length

    await putArticle({ id, title, url, siteName, byline, content, savedAt })
    if (same) {
      // Same Drive file is overwritten on upload; folder and reading position stay; saving again takes it out of 归档.
      await editPages((list) => list.map((p) => p.id === id
        ? { ...p, title, siteName, byline, size, archived: undefined, pending: true, uploadError: undefined, updatedAt: Date.now() } : p))
    } else {
      await editPages((list) => [{ id, title, url, siteName, byline, savedAt, size, pending: true, updatedAt: Date.now() }, ...list])
    }
    const again = same ? '（之前保存过，已更新为最新内容）' : ''

    if (!(await getDriveState()).connected) {
      return { ok: true, status: 'offline', message: `已暂存${again}，连接 Google Drive 后自动上传` }
    }
    const find = async () => (await listPages()).find((p) => p.id === id) as SavedPageEntry
    let state = await syncNow()
    let rec = await find()
    if (rec.pending && !state.lastError) { state = await syncNow(); rec = await find() } // a sync was already running
    if (!rec.pending && rec.driveFileId) return { ok: true, status: 'uploaded', message: `已保存到 Google Drive${again}` }
    return { ok: true, status: 'error', message: `已暂存，上传失败将自动重试：${rec.uploadError || state.lastError || '未知原因'}` }
  } catch (e) {
    return { ok: false, error: `保存失败：${e instanceof Error ? e.message : String(e)}` }
  }
}

/** Brief ✓ / ✕ on the toolbar icon, for saves started from the menu or shortcut. */
export function flashBadge(tabId: number | undefined, ok: boolean) {
  if (tabId == null) return
  void chrome.action.setBadgeBackgroundColor({ color: ok ? '#16a34a' : '#dc2626', tabId })
  void chrome.action.setBadgeText({ text: ok ? '✓' : '✕', tabId })
  setTimeout(() => void chrome.action.setBadgeText({ text: '', tabId }).catch(() => {}), 2500)
}
