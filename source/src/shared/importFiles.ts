import { parsePageHtml } from '../background/pageHtml'
import { BOOK_ACCEPT, BOOK_MIME, bookFormat, isFileEntry } from './books'
import { fileExcerpt } from './fileExcerpt'
import { putArticle } from './idb'
import type { SavedPageEntry } from './messages'
import { editPages, listPages, normalizeUrl } from './pages'
import { loadOcrConfig, pdfToArticleViaOcr } from './ocr'
import { tagNew } from './tagQueue'

/** `accept` for the file picker. */
export const IMPORT_ACCEPT = `application/pdf,.pdf,${BOOK_ACCEPT},text/html,.html,.htm`

/** Synthetic URL prefix for locally imported HTML files (enables highlights, notes & vocab sync). */
export const HTML_URL_PREFIX = 'markread://html/'

export interface ImportResult {
  /** What happened, for the user. */
  message: string
  failed: boolean
  /** The last file's record (the existing one when it had been imported before). */
  lastId?: string
}

const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
const isHtml = (f: File) => f.type === 'text/html' || /\.html?$/i.test(f.name)

export interface ParsedImportedHtml {
  title: string
  byline: string
  siteName: string
  /** Original http(s) URL if present in metadata, else empty (caller assigns markread://html/<id>). */
  url: string
  content: string
}

const normSpace = (s?: string | null) => (s ?? '').replace(/\s+/g, ' ').trim()
const isHttpUrl = (u?: string | null) => !!u && /^https?:\/\//i.test(u.trim())

/** Prefix internal `#anchor` links and their targets with `mrb-h-` so `sanitize()` keeps footnotes & cross-refs clickable. */
function preserveInternalAnchors(container: Element) {
  const referenced = new Set<string>()
  for (const a of container.querySelectorAll('a[href^="#"]')) {
    const raw = (a.getAttribute('href') ?? '').slice(1)
    if (!raw || raw.startsWith('mrb-')) continue
    referenced.add(raw)
    try { referenced.add(decodeURIComponent(raw)) } catch { /* ignore */ }
  }
  if (!referenced.size) return

  const mapped = new Set<string>()
  for (const el of container.querySelectorAll('[id]')) {
    const id = el.getAttribute('id') ?? ''
    if (!id || id.startsWith('mrb-') || !referenced.has(id)) continue
    el.setAttribute('id', `mrb-h-${id}`)
    mapped.add(id)
  }
  if (!mapped.size) return

  for (const a of container.querySelectorAll('a[href^="#"]')) {
    const raw = (a.getAttribute('href') ?? '').slice(1)
    if (!raw || raw.startsWith('mrb-')) continue
    let decoded = raw
    try { decoded = decodeURIComponent(raw) } catch { /* ignore */ }
    if (mapped.has(decoded)) {
      a.setAttribute('href', '#' + encodeURIComponent(`mrb-h-${decoded}`))
    }
  }
}

/**
 * Parse a local `.html` / `.htm` file (MarkRead export, Pandoc LaTeX->HTML5, or any standalone HTML)
 * into clean article metadata and body HTML.
 */
export function parseImportedHtml(raw: string, filename: string): ParsedImportedHtml {
  const fallbackTitle = filename.replace(/\.html?$/i, '').trim() || 'HTML 文章'

  // Already a MarkRead single-file HTML export: keep its embedded metadata and content verbatim.
  const mr = parsePageHtml(raw)
  if (mr && mr.content.trim()) {
    return {
      title: normSpace(mr.title) || fallbackTitle,
      byline: normSpace(mr.byline),
      siteName: normSpace(mr.siteName) || '本地 HTML',
      url: isHttpUrl(mr.url) ? mr.url.trim() : '',
      content: mr.content.trim(),
    }
  }

  if (typeof DOMParser !== 'undefined') {
    const doc = new DOMParser().parseFromString(raw, 'text/html')
    const meta = (sel: string) => normSpace(doc.querySelector(sel)?.getAttribute('content'))
    const title = meta('meta[property="og:title"]')
      || normSpace(doc.querySelector('title')?.textContent)
      || normSpace(doc.querySelector('header#title-block-header h1, h1')?.textContent)
      || fallbackTitle
    const byline = meta('meta[name="author"]')
      || normSpace(doc.querySelector('header#title-block-header .author, .author')?.textContent)
    const siteName = meta('meta[property="og:site_name"]')
      || meta('meta[name="application-name"]')
      || '本地 HTML'
    const canonical = normSpace(doc.querySelector('link[rel="canonical"]')?.getAttribute('href'))
    const srcMeta = meta('meta[name="source-url"]')
    const url = isHttpUrl(srcMeta) ? srcMeta : isHttpUrl(canonical) ? canonical : ''

    const bodyTextLen = normSpace(doc.body?.textContent).length
    const articles = doc.querySelectorAll('article')
    const mains = doc.querySelectorAll('main')
    let source: Element | null = doc.body
    if (articles.length === 1 && normSpace(articles[0].textContent).length >= bodyTextLen * 0.5) {
      source = articles[0]
    } else if (mains.length === 1 && normSpace(mains[0].textContent).length >= bodyTextLen * 0.5) {
      source = mains[0]
    }

    const clone = source ? (source.cloneNode(true) as Element) : doc.createElement('div')
    clone.querySelectorAll('script,style,link,meta,noscript,iframe,frame,object,embed,form,template').forEach((el) => el.remove())

    // Pandoc standalone HTML puts title/author/date (and sometimes .abstract) inside #title-block-header.
    const titleHeader = clone.querySelector('header#title-block-header')
    if (titleHeader) {
      const abstract = titleHeader.querySelector('.abstract')
      if (abstract) titleHeader.before(abstract)
      titleHeader.remove()
    }
    // Drop a duplicate leading <h1> that repeats the page title MarkRead already renders.
    const firstEl = clone.firstElementChild
    if (firstEl?.tagName === 'H1' && normSpace(firstEl.textContent).toLowerCase() === title.toLowerCase()) {
      firstEl.remove()
    }

    preserveInternalAnchors(clone)
    return { title, byline, siteName, url, content: clone.innerHTML.trim() }
  }

  // Fallback for non-DOM environments (Node tests).
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw)?.[1]
  const authorMatch = /<meta\b[^>]*name=["']author["'][^>]*content=["']([^"']+)["']/i.exec(raw)?.[1]
  const srcMatch = /<meta\b[^>]*name=["']source-url["'][^>]*content=["']([^"']+)["']/i.exec(raw)?.[1]
  const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(raw)?.[1] ?? raw
  const content = bodyMatch
    .replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, '')
    .trim()
  return {
    title: normSpace(titleMatch) || fallbackTitle,
    byline: normSpace(authorMatch),
    siteName: '本地 HTML',
    url: isHttpUrl(srcMatch) ? srcMatch!.trim() : '',
    content,
  }
}

/**
 * Local PDFs, e-books and HTML files into 稍后阅读:
 * - PDFs & e-books are kept as Blobs in IndexedDB and uploaded as-is to Drive/WebDAV.
 * - HTML files are imported directly as native web articles (with TOC, editing, highlights & vocab support).
 */
export async function importFiles(
  files: FileList | File[],
  tags?: string[],
  onProgress?: (text: string) => void,
  opts?: { pdfOcr?: boolean },
): Promise<ImportResult> {
  const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name) || isHtml(f))
  if (!list.length) return { message: '只能导入 PDF、电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）和 HTML 文件。', failed: true }
  const ocrConfig = opts?.pdfOcr ? await loadOcrConfig() : undefined
  if (opts?.pdfOcr && list.some(isPdf) && !ocrConfig) {
    return { message: '尚未配置 PDF OCR 服务：请先在设置页「PDF 高还原转网页（OCR）」填写 Mistral OCR 或 MinerU API Key。', failed: true }
  }
  const allExisting = (await listPages()).filter((p) => !p.deleted)
  const existingFiles: Pick<SavedPageEntry, 'id' | 'title' | 'size'>[] = allExisting.filter((p) => isFileEntry(p))
  const existingArticles: Pick<SavedPageEntry, 'id' | 'title' | 'size' | 'url'>[] = allExisting.filter((p) => !isFileEntry(p))
  const skipped: string[] = []
  const errors: string[] = []
  const added: string[] = []
  let lastId: string | undefined

  for (const [i, f] of list.entries()) {
    onProgress?.(`正在导入 ${i + 1}/${list.length}：${f.name}`)
    if (isHtml(f)) {
      try {
        const parsed = parseImportedHtml(await f.text(), f.name)
        if (!parsed.content) { errors.push(`「${f.name}」正文是空的，未能导入。`); continue }
        const size = new Blob([parsed.content]).size
        const normSrc = parsed.url ? normalizeUrl(parsed.url) : ''
        const dup = existingArticles.find((p) =>
          (normSrc && p.url && normalizeUrl(p.url) === normSrc) || (p.title === parsed.title && p.size === size))
        if (dup) { skipped.push(f.name); lastId = dup.id; continue }
        const id = crypto.randomUUID()
        const savedAt = new Date().toISOString()
        const url = parsed.url || `${HTML_URL_PREFIX}${id}`
        await putArticle({ id, title: parsed.title, url, siteName: parsed.siteName, byline: parsed.byline, content: parsed.content, savedAt })
        await editPages((l) => [{
          id, title: parsed.title, url, siteName: parsed.siteName,
          ...(parsed.byline ? { byline: parsed.byline } : {}),
          savedAt, size, pending: true,
          ...(tags?.length ? { tags } : {}),
          updatedAt: Date.now(),
        }, ...l])
        existingArticles.push({ id, title: parsed.title, size, url })
        lastId = id
        added.push(id)
      } catch (e) {
        errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`)
      }
      continue
    }

    const format = isPdf(f) ? undefined : bookFormat(f.name)
    const title = f.name.replace(/\.[a-z0-9]+$/i, '') || (format ? '电子书' : 'PDF')
    // Direct PDF -> OCR high-fidelity HTML article import mode
    if (isPdf(f) && opts?.pdfOcr && ocrConfig) {
      try {
        const res = await pdfToArticleViaOcr(f, title, ocrConfig, (m) => onProgress?.(`${i + 1}/${list.length} · ${f.name}：${m}`))
        const size = new Blob([res.content]).size
        const dup = existingArticles.find((p) => p.title === res.title && p.size === size)
        if (dup) { skipped.push(f.name); lastId = dup.id; continue }
        const id = crypto.randomUUID()
        const savedAt = new Date().toISOString()
        const url = `${HTML_URL_PREFIX}${id}`
        const siteName = 'PDF · OCR 网页版'
        await putArticle({ id, title: res.title, url, siteName, byline: '', content: res.content, savedAt })
        await editPages((l) => [{
          id, title: res.title, url, siteName, savedAt, size, pending: true,
          ...(tags?.length ? { tags } : {}),
          updatedAt: Date.now(),
        }, ...l])
        existingArticles.push({ id, title: res.title, size, url })
        lastId = id
        added.push(id)
      } catch (e) {
        errors.push(`「${f.name}」OCR 转换失败：${e instanceof Error ? e.message : String(e)}`)
      }
      continue
    }

    const dup = existingFiles.find((p) => p.title === title && p.size === f.size)
    if (dup) { skipped.push(f.name); lastId = dup.id; continue }
    try {
      const id = crypto.randomUUID()
      const savedAt = new Date().toISOString()
      const siteName = format ? '电子书' : '本地 PDF'
      const file = new Blob([f], { type: format ? BOOK_MIME[format] : 'application/pdf' })
      const stored = format ? { book: file } : { pdf: file }
      const excerpt = await fileExcerpt(stored, format)
      await putArticle({ id, title, url: '', siteName, byline: '', content: '', savedAt, ...stored, ...(excerpt ? { excerpt } : {}) })
      await editPages((l) => [{ id, title, url: '', siteName, savedAt, size: f.size, pending: true, ...(format ? { kind: 'ebook', format } : { kind: 'pdf' }), ...(tags?.length ? { tags } : {}), updatedAt: Date.now() }, ...l])
      existingFiles.push({ id, title, size: f.size })
      lastId = id
      added.push(id)
    } catch (e) {
      errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`)
    }
  }

  await tagNew(added, { add: true })
  if (added.length) void chrome.runtime?.sendMessage?.({ type: 'DRIVE_SYNC_NOW' })?.catch(() => {})
  const message = [
    added.length ? `已导入 ${added.length} 个文件。` : '',
    skipped.length ? `${skipped.length === 1 ? `「${skipped[0]}」` : `${skipped.length} 个文件`}之前已经导入过，没有重复添加。` : '',
    ...errors,
  ].filter(Boolean).join('')
  return { message, failed: errors.length > 0, lastId }
}
