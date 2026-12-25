import { fetchRemoteArticle } from '../reader/remote'
import { listPages } from '../shared/pages'
import { savePage } from './savePage'

/**
 * 重新抓取: open the saved article's original page again, extract it, and overwrite the saved copy
 * (same record and Drive file; folder, reading position, highlights and 归档 stay as they are).
 */
export async function refetchPage(id: string): Promise<{ ok: boolean; error?: string; message?: string }> {
  const rec = (await listPages()).find((p) => p.id === id && !p.deleted)
  if (!rec) return { ok: false, error: '找不到这篇文章。' }
  if (rec.kind === 'pdf' || rec.kind === 'ebook') return { ok: false, error: '本地文件没有原网页，不能重新抓取。' }
  if (!/^https?:\/\//i.test(rec.url)) return { ok: false, error: '这篇没有可以打开的原网页地址。' }
  try {
    const a = await fetchRemoteArticle(rec.url, rec.title, { fresh: true })
    const res = await savePage(undefined, { title: a.title, content: a.content, byline: a.byline, siteName: a.siteName, url: rec.url }, { keepArchived: true })
    if (!res.ok) return { ok: false, error: res.error }
    return { ok: true, message: res.status === 'uploaded' ? '已重新抓取，Drive 上的副本也已更新' : res.status === 'offline' ? '已重新抓取（还没连接 Drive）' : `已重新抓取。${res.message ?? ''}` }
  } catch (e) {
    return { ok: false, error: e instanceof Error ? e.message : String(e) }
  }
}
