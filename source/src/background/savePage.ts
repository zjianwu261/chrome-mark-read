import type { ExtractArticleRequest, ExtractArticleResponse, SavePageRequest, SavePageResponse, SavedPageEntry, SaveToastMessage } from '../shared/messages'
import { putArticle } from '../shared/idb'
import { tagNew } from '../shared/tagQueue'
import { editPages, findSamePage, listPages } from '../shared/pages'
import { getDriveState, providerLabel, syncNow } from './drive'
import { buildCleanHtml, inlineImages } from './pageHtml'

/**
 * Save the article: it is stored in IndexedDB and recorded as a page, then uploaded to
 * Google Drive (MarkRead/pages). If Drive is not connected, or the upload fails, the
 * record stays `pending` and is uploaded by a later sync (startup, alarm, connect, 立即同步).
 * Nothing is written to local folders or the Downloads directory.
 */
export async function savePage(tab: chrome.tabs.Tab | undefined, given?: SavePageRequest['article'], opts: { keepArchived?: boolean } = {}): Promise<SavePageResponse> {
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
    // Already saved (same URL): refresh that record's content instead of adding a second copy.
    const same = url ? findSamePage(await listPages(), url) : undefined
    const md = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
    // Edited by hand: the text stays; saving again only brings the page back into the list.
    if (same?.edited && !opts.keepArchived) {
      await editPages((list) => list.map((p) => p.id === same.id && (p.archived || p.done) ? { ...p, archived: undefined, done: p.done ? false : p.done, updatedAt: Date.now() } : p))
      return { ok: true, status: same.pending ? 'offline' : 'uploaded', existed: { savedAt: same.savedAt, wasArchived: !!same.archived },
        message: `已经保存过（${md(same.savedAt)}）。正文你编辑过，所以没有覆盖${same.archived ? '，已从归档放回列表' : ''}；要换成网页现在的内容，在阅读页点「重新抓取」` }
    }
    const content = await inlineImages(article.content)
    const id = same?.id ?? crypto.randomUUID()
    const savedAt = same?.savedAt ?? new Date().toISOString()
    const byline = article.byline || ''
    const size = new TextEncoder().encode(buildCleanHtml({ id, title, url, siteName, byline, savedAt, content })).length

    await putArticle({ id, title, url, siteName, byline, content, savedAt })
    if (same) {
      // Same Drive file is overwritten on upload; tags and reading position stay; saving again takes it out of 归档 and 读完.
      await editPages((list) => list.map((p) => p.id === id
        ? { ...p, title, siteName, byline, size, edited: undefined, ...(opts.keepArchived ? {} : { archived: undefined, ...(p.done ? { done: false } : {}) }), pending: true, uploadError: undefined, updatedAt: Date.now() } : p))
    } else {
      await editPages((list) => [{ id, title, url, siteName, byline, savedAt, size, pending: true, updatedAt: Date.now() }, ...list])
      await tagNew([id])
    }
    const head = same
      ? `已经保存过（${md(same.savedAt)}），没有重复添加，内容已更新${same.archived && !opts.keepArchived ? '，并从归档放回列表' : ''}`
      : '已保存到稍后阅读'
    const existed = same ? { savedAt: same.savedAt, wasArchived: !!same.archived } : undefined

    const st = await getDriveState()
    if (!st.connected) {
      return { ok: true, status: 'offline', existed, message: `${head}。还没连接云同步（Google Drive / 坚果云），连接后自动上传` }
    }
    const label = providerLabel(st.provider)
    const find = async () => (await listPages()).find((p) => p.id === id) as SavedPageEntry
    let state = await syncNow()
    let rec = await find()
    if (rec.pending && !state.lastError) { state = await syncNow(); rec = await find() } // a sync was already running
    if (!rec.pending && rec.driveFileId) return { ok: true, status: 'uploaded', existed, message: `${head}，已上传到${label}` }
    return { ok: true, status: 'error', existed, message: `${head}。上传失败，会自动重试：${rec.uploadError || state.lastError || '未知原因'}` }
  } catch (e) {
    return { ok: false, error: `保存失败：${e instanceof Error ? e.message : String(e)}` }
  }
}

/**
 * Save started from the shortcut or the page's right-click menu: a notice in the page itself
 * (正在保存… → saved / already saved / failed), plus the ✓ / ✕ badge for pages without our script.
 */
export async function saveWithNotice(tab: chrome.tabs.Tab | undefined): Promise<SavePageResponse> {
  const tell = (msg: SaveToastMessage) => {
    if (tab?.id != null) void chrome.tabs.sendMessage(tab.id, msg, { frameId: 0 }).catch(() => {})
  }
  tell({ type: 'SAVE_TOAST', state: 'saving', text: '正在保存正文…' })
  const result = await savePage(tab)
  if (result.ok) tell({ type: 'SAVE_TOAST', state: result.existed ? 'existed' : 'saved', text: result.message ?? '已保存' })
  else tell({ type: 'SAVE_TOAST', state: 'error', text: result.error ?? '保存失败' })
  flashBadge(tab?.id, result.ok)
  return result
}

/** Brief ✓ / ✕ on the toolbar icon, for saves started from the menu or shortcut. */
export function flashBadge(tabId: number | undefined, ok: boolean) {
  if (tabId == null) return
  void chrome.action.setBadgeBackgroundColor({ color: ok ? '#16a34a' : '#dc2626', tabId })
  void chrome.action.setBadgeText({ text: ok ? '✓' : '✕', tabId })
  setTimeout(() => void chrome.action.setBadgeText({ text: '', tabId }).catch(() => {}), 2500)
}
