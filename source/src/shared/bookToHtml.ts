import { makeBook } from '../vendor/foliate/view.js'
import type { TocItem } from './BookView'

/**
 * 「转成网页」: an e-book (EPUB / MOBI / AZW3 / FB2) as one article, so it reads like a saved web page
 * (scrolling, notes column, the same highlights / explanations). Chapters follow the spine, pictures are
 * inlined as data: URLs, and a 目录 at the top links to the chapters.
 *
 * Links inside the book become `#mrb-…` anchors (ids get the same prefix): the sanitizer keeps exactly these,
 * and the readers scroll to them instead of navigating.
 */

interface Section {
  id?: string
  linear?: string
  load(): Promise<string> | string
  unload?(): void
  resolveHref?(href: string): string
}
interface Book {
  sections: Section[]
  toc?: TocItem[]
  metadata?: { title?: unknown; author?: unknown; language?: unknown; subject?: unknown; description?: unknown }
  resolveHref?(href: string): { index: number } | null | Promise<{ index: number } | null>
  splitTOCHref?(href: string): unknown[]
  destroy?(): void
}

export interface BookArticle { title: string; byline: string; content: string; chapters: number }

/** foliate metadata values: a string, a language map, or a list of contributors. */
function text(v: unknown): string {
  if (!v) return ''
  if (typeof v === 'string') return v
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join('、')
  if (typeof v === 'object') {
    const o = v as Record<string, unknown>
    if (o.name) return text(o.name)
    const first = Object.values(o)[0]
    return text(first)
  }
  return String(v)
}

const blobToDataUrl = (b: Blob) => new Promise<string>((res, rej) => {
  const r = new FileReader()
  r.onload = () => res(String(r.result))
  r.onerror = () => rej(r.error)
  r.readAsDataURL(b)
})

const anchorId = (index: number, frag?: string) => frag ? `mrb-${index}-${frag}` : `mrb-${index}`
/** Link to an anchor. Ids can hold any character (Chinese, %, quotes…): encoded in the link only. */
const anchorHref = (index: number, frag?: string) => '#' + encodeURIComponent(anchorId(index, frag))

/** Its own title, subjects, description and first chapter names, then the first words of the text. */
export async function bookExcerpt(file: Blob, format: string, max = 600): Promise<string> {
  const book = await makeBook(new File([file], `book.${format}`, { type: file.type })) as unknown as Book
  try {
    const m = book.metadata ?? {}
    const plain = (s: string) => (new DOMParser().parseFromString(s, 'text/html').body.textContent ?? '').replace(/\s+/g, ' ').trim()
    const toc = (book.toc ?? []).map((t) => t.label?.trim()).filter(Boolean).slice(0, 15).join('、')
    let out = [text(m.title), text(m.subject), plain(text(m.description)).slice(0, max / 2), toc.slice(0, max / 3)].filter(Boolean).join('。')
    for (const section of book.sections.slice(0, 8)) {
      if (out.length >= max) break
      try {
        const url = await section.load()
        if (url) { const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), 'text/html'); doc.querySelectorAll('style,script,title').forEach((e) => e.remove()); out += ' ' + (doc.body.textContent ?? '').replace(/\s+/g, ' ').trim() }
      } catch { /* the next one */ } finally { section.unload?.() }
    }
    return out.trim().slice(0, max)
  } finally {
    book.destroy?.()
  }
}

export async function bookToArticle(file: Blob, format: string, fallbackTitle: string, onProgress?: (done: number, total: number) => void): Promise<BookArticle> {
  const book = await makeBook(new File([file], `book.${format}`, { type: file.type })) as unknown as Book
  try {
    const title = text(book.metadata?.title).trim() || fallbackTitle
    const byline = text(book.metadata?.author).trim()

    /** Where a link / TOC href points: [section index, fragment]. */
    const target = async (href: string, from?: Section): Promise<[number, string | undefined] | undefined> => {
      const [path, frag] = href.split('#')
      try {
        const abs = from?.resolveHref && path ? from.resolveHref(href) : href
        const r = path || !from ? await book.resolveHref?.(abs) : undefined
        const index = r?.index ?? (from && !path ? book.sections.indexOf(from) : -1)
        if (index == null || index < 0) return undefined
        return [index, frag ? decodeURIComponent(frag) : undefined]
      } catch { return undefined }
    }

    const parts: string[] = []
    const total = book.sections.length
    for (const [i, section] of book.sections.entries()) {
      onProgress?.(i, total)
      let url: string | undefined
      try { url = await section.load() } catch { continue }
      if (!url) continue
      try {
        const src = await (await fetch(url)).text()
        let doc = new DOMParser().parseFromString(src, 'application/xhtml+xml')
        if (doc.querySelector('parsererror') || !doc.body) doc = new DOMParser().parseFromString(src, 'text/html')
        const body = doc.body
        if (!body) continue
        // Cover pages and the like often wrap the picture in an <svg>, which the sanitizer drops: use a plain <img>.
        for (const im of [...body.querySelectorAll('svg image')]) {
          const href = im.getAttribute('href') ?? im.getAttributeNS('http://www.w3.org/1999/xlink', 'href')
          const svg = im.closest('svg')
          if (!href || !svg) continue
          const img = doc.createElement('img')
          img.setAttribute('src', href)
          svg.replaceWith(img)
        }
        // Pictures: blob: URLs that die with the book → data: URLs.
        for (const img of [...body.querySelectorAll('img')]) {
          const s = img.getAttribute('src') ?? ''
          if (!s.startsWith('blob:')) continue
          try { img.setAttribute('src', await blobToDataUrl(await (await fetch(s)).blob())) } catch { img.remove() }
        }
        // Ids and links inside the book: per-chapter prefixed anchors.
        for (const el of [...body.querySelectorAll('[id]')]) el.setAttribute('id', anchorId(i, el.getAttribute('id')!))
        for (const a of [...body.querySelectorAll('a[name]')]) if (!a.id) a.setAttribute('id', anchorId(i, a.getAttribute('name')!))
        for (const a of [...body.querySelectorAll('a[href]')]) {
          const href = a.getAttribute('href')!
          if (/^(https?|mailto):/i.test(href)) continue
          const t = await target(href, section)
          if (t) a.setAttribute('href', anchorHref(t[0], t[1]))
          else a.removeAttribute('href')
        }
        parts.push(`<section id="${anchorId(i)}">${body.innerHTML}</section>`)
      } finally {
        section.unload?.()
      }
    }
    onProgress?.(total, total)

    // 目录 at the top, from the book's own table of contents.
    const tocHtml = async (items: TocItem[]): Promise<string> => {
      const lis: string[] = []
      for (const it of items) {
        const t = it.href ? await target(it.href) : undefined
        const label = (it.label ?? '').trim().replace(/[<>&]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;' }[c]!))
        if (!label) continue
        const sub = it.subitems?.length ? await tocHtml(it.subitems) : ''
        lis.push(`<li>${t ? `<a href="${anchorHref(t[0], t[1])}">${label}</a>` : label}${sub}</li>`)
      }
      return lis.length ? `<ul>${lis.join('')}</ul>` : ''
    }
    const toc = book.toc?.length ? await tocHtml(book.toc) : ''
    const content = (toc ? `<nav id="mrb-toc"><h2>目录</h2>${toc}</nav><hr>` : '') + parts.join('<hr>')
    return { title, byline, content, chapters: parts.length }
  } finally {
    book.destroy?.()
  }
}
