/**
 * 「转成网页」 for PDFs: the text layer rebuilt as an article — lines joined into paragraphs, headings by font
 * size, running headers / footers / page numbers dropped, two-column pages read column by column, and a 目录
 * from the PDF's bookmarks (or the headings found). Pictures, tables and formulas are not carried over.
 *
 * Uses the PDF.js copy the extension ships for its PDF reader (pdf/vendor/), loaded at run time.
 */

interface TextItem { str: string; transform: number[]; width: number; height: number; hasEOL?: boolean }
interface PdfPage {
  getViewport(o: { scale: number }): { width: number; height: number }
  getTextContent(): Promise<{ items: (TextItem | { type: string })[] }>
  cleanup(): void
}
interface PdfDoc {
  numPages: number
  getPage(n: number): Promise<PdfPage>
  getMetadata(): Promise<{ info?: { Title?: string; Author?: string } }>
  getOutline(): Promise<Outline[] | null>
  getDestination(id: string): Promise<unknown[] | null>
  getPageIndex(ref: unknown): Promise<number>
}
interface Outline { title: string; dest: string | unknown[] | null; items: Outline[] }

interface Line { text: string; x: number; right: number; y: number; size: number; page: number; top: number }

export interface PdfArticle { title: string; byline: string; content: string; pages: number }

const CJK = /[⺀-鿿豈-﫿＀-￯　-〿]/
const esc = (s: string) => s.replace(/[<>&"]/g, (c) => ({ '<': '&lt;', '>': '&gt;', '&': '&amp;', '"': '&quot;' }[c]!))
const median = (xs: number[]) => { if (!xs.length) return 0; const s = [...xs].sort((a, b) => a - b); return s[Math.floor(s.length / 2)] }

/** Joins two pieces of running text: no space between CJK, hyphenated words rejoined. */
function join(a: string, b: string): string {
  if (!a) return b
  if (!b) return a
  if (/[A-Za-z]-$/.test(a) && /^[a-z]/.test(b)) return a.slice(0, -1) + b
  if (CJK.test(a.slice(-1)) || CJK.test(b[0]) || /\s$/.test(a) || /^\s/.test(b)) return a + b
  return a + ' ' + b
}

/** Look-alike radical characters some PDFs use (⽂ for 文, ⻚ for 页): the ordinary ones. Punctuation is left alone. */
const RADICALS: Record<string, string> = Object.fromEntries([...'⺅亻⺊卜⺒巳⺓幺⺖忄⺘扌⺙攵⺛无⺝月⺟母⺠民⺡氵⺢水⺣灬⺤爫⺦丬⺨犭⺩王⺬礻⺮竹⺶羊⺹耂⺻聿⺼月⺾艹⻁虎⻂衤⻄西⻅见⻆角⻈讠⻉贝⻊足⻋车⻌辶⻏阝⻑長⻒镸⻓长⻔门⻖阝⻗雨⻘青⻚页⻛风⻜飞⻝食⻟饣⻢马⻣骨⻤鬼⻥鱼⻦鸟⻧卤⻨麦⻩黄⻪黾⻬齐⻮齿⻰龙⻳龟'].reduce<[string, string][]>((o, c, i, a) => (i % 2 ? o : [...o, [c, a[i + 1]]]), []))
const unRadical = (t: string) => t.replace(/[⺀-⻿⼀-⿟]/g, (c) => RADICALS[c] ?? c.normalize('NFKC'))

interface Word { str: string; x: number; y: number; w: number; size: number }

/** Words on one baseline, left to right, as text (spaces only where the gap shows one). */
function wordsText(ws: Word[]): string {
  let text = ''
  let lastRight = -Infinity
  for (const w of ws) {
    const gap = w.x - lastRight
    const cjk = CJK.test(text.slice(-1)) || CJK.test(w.str[0])
    const space = text && !/\s$/.test(text) && gap > w.size * (cjk ? 0.18 : 0.12)
    text = space ? text + ' ' + w.str : text + w.str
    lastRight = Math.max(lastRight, w.x + w.w)
  }
  return unRadical(text.replace(/\s+/g, ' ').trim())
}

/**
 * One page's text items → lines, top to bottom. Each row is cut at wide gaps; on a two-column page the pieces
 * left / right of the middle are read column by column, and full-width pieces (titles, running heads) stay whole.
 */
function pageLines(items: TextItem[], width: number, height: number, page: number): Line[] {
  const words: Word[] = items.filter((it) => it.str.trim()).map((it) => ({
    str: it.str, x: it.transform[4], y: it.transform[5], w: it.width, size: Math.hypot(it.transform[2], it.transform[3]) || it.height || 10,
  }))
  if (!words.length) return []
  // Rows: words on (nearly) the same baseline.
  words.sort((a, b) => b.y - a.y || a.x - b.x)
  const rows: Word[][] = []
  for (const w of words) {
    const row = rows[rows.length - 1]
    if (row && Math.abs(row[0].y - w.y) <= Math.max(row[0].size, w.size) * 0.5) row.push(w)
    else rows.push([w])
  }
  // Pieces: a row cut where the gap is wide (a column gutter, a table cell).
  interface Piece { ws: Word[]; x: number; right: number; y: number; size: number }
  const pieces: Piece[] = []
  for (const row of rows) {
    row.sort((a, b) => a.x - b.x)
    let cur: Word[] = []
    const flush = () => {
      if (!cur.length) return
      pieces.push({ ws: cur, x: cur[0].x, right: Math.max(...cur.map((w) => w.x + w.w)), y: median(cur.map((w) => w.y)), size: median(cur.map((w) => w.size)) })
      cur = []
    }
    for (const w of row) {
      const last = cur[cur.length - 1]
      if (last && w.x - (last.x + last.w) > Math.max(last.size, w.size) * 1.5) flush()
      cur.push(w)
    }
    flush()
  }
  // Two-column stretches: consecutive rows cut at the middle (or rows on one side, inside such a stretch).
  // They're read left column first, then the right one; everything else row by row.
  const mid = width / 2
  const crosses = (p: Piece) => p.x < mid - 6 && p.right > mid + 6
  const piecesOf = new Map<Word[], Piece[]>()
  for (const p of pieces) { const row = rows.find((r) => r.includes(p.ws[0]))!; piecesOf.set(row, [...(piecesOf.get(row) ?? []), p]) }
  const out: Line[] = []
  const emit = (ws: Word[], x: number, right: number, y: number, size: number) => {
    const text = wordsText(ws)
    if (text) out.push({ text, x, right, y, size, page, top: (height - y) / height })
  }
  let block: Piece[] = []
  const flushBlock = () => {
    const left = block.filter((p) => p.right <= mid + 6), right = block.filter((p) => p.right > mid + 6)
    for (const p of [...left, ...right]) emit(p.ws, p.x, p.right, p.y, p.size)
    block = []
  }
  for (const row of rows) {
    const ps = piecesOf.get(row) ?? []
    const split = ps.length > 1 && !ps.some(crosses) && ps.some((p) => p.right <= mid + 6) && ps.some((p) => p.x >= mid - 6)
    const oneSide = !ps.some(crosses)
    if (split || (block.length && oneSide)) { block.push(...ps); continue }
    if (block.length) flushBlock()
    const y = median(row.map((w) => w.y))
    emit(row, row[0].x, Math.max(...row.map((w) => w.x + w.w)), y, median(row.map((w) => w.size)))
  }
  if (block.length) flushBlock()
  return out
}

async function openPdf(file: Blob) {
  const base = chrome.runtime.getURL('pdf/vendor/')
  const lib = await import(/* @vite-ignore */ base + 'build/pdf.min.mjs') as {
    getDocument(o: object): { promise: Promise<PdfDoc>; destroy(): Promise<void> }
    GlobalWorkerOptions: { workerSrc: string }
  }
  lib.GlobalWorkerOptions.workerSrc = base + 'build/pdf.worker.min.mjs'
  return lib.getDocument({
    data: new Uint8Array(await file.arrayBuffer()),
    cMapUrl: base + 'cmaps/', cMapPacked: true, standardFontDataUrl: base + 'standard_fonts/', wasmUrl: base + 'wasm/', iccUrl: base + 'iccs/',
  })
}

/** Its own title and the first words of its text layer ('' for scans). */
export async function pdfExcerpt(file: Blob, max = 600): Promise<string> {
  const task = await openPdf(file)
  try {
    const pdf = await task.promise
    let out = (await pdf.getMetadata().catch(() => undefined))?.info?.Title?.trim() ?? ''
    for (let n = 1; n <= Math.min(5, pdf.numPages) && out.length < max; n++) {
      const page = await pdf.getPage(n)
      const vp = page.getViewport({ scale: 1 })
      const tc = await page.getTextContent()
      const lines = pageLines(tc.items.filter((it): it is TextItem => 'str' in it), vp.width, vp.height, n)
      out += ' ' + lines.map((l) => l.text).reduce(join, '')
    }
    return out.trim().slice(0, max)
  } finally {
    void task.destroy()
  }
}

export async function pdfToArticle(file: Blob, fallbackTitle: string, onProgress?: (done: number, total: number) => void): Promise<PdfArticle> {
  const task = await openPdf(file)
  const pdf = await task.promise
  try {
    const info = (await pdf.getMetadata().catch(() => undefined))?.info
    const lines: Line[] = []
    const widths: number[] = []
    for (let n = 1; n <= pdf.numPages; n++) {
      onProgress?.(n - 1, pdf.numPages)
      const page = await pdf.getPage(n)
      const vp = page.getViewport({ scale: 1 })
      const tc = await page.getTextContent()
      lines.push(...pageLines(tc.items.filter((it): it is TextItem => 'str' in it), vp.width, vp.height, n))
      widths.push(vp.width)
      page.cleanup()
    }
    onProgress?.(pdf.numPages, pdf.numPages)
    if (lines.length < 3) throw new Error('这个 PDF 没有文字层（可能是扫描版），转不出正文。')

    // Running headers / footers: the same text (digits aside) near the top / bottom of many pages; bare page numbers.
    const edge = (l: Line) => l.top < 0.09 || l.top > 0.91
    const key = (t: string) => t.replace(/\d+/g, '#').replace(/\s+/g, '')
    const seen = new Map<string, Set<number>>()
    for (const l of lines) if (edge(l)) seen.set(key(l.text), (seen.get(key(l.text)) ?? new Set()).add(l.page))
    const repeat = Math.max(3, pdf.numPages * 0.3)
    const pageNo = /^([-–—]?\s*\d{1,4}\s*[-–—]?|第\s*\d+\s*页(\s*[/／共]\s*\d+\s*页?)?|page\s*\d+(\s*of\s*\d+)?|\d+\s*\/\s*\d+)$/i
    const body = lines.filter((l) => !(edge(l) && ((seen.get(key(l.text))?.size ?? 0) >= repeat || pageNo.test(l.text))))

    // Body text size (most text), its left edge and usual line length, and the usual line spacing.
    const bySize = new Map<number, number>()
    for (const l of body) bySize.set(Math.round(l.size * 2) / 2, (bySize.get(Math.round(l.size * 2) / 2) ?? 0) + l.text.length)
    const bodySize = [...bySize.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] ?? 10
    const normal = body.filter((l) => Math.abs(l.size - bodySize) < 0.6)
    const gaps: number[] = []
    for (let i = 1; i < body.length; i++) {
      const a = body[i - 1], b = body[i]
      if (a.page === b.page && Math.abs(a.size - bodySize) < 0.6 && Math.abs(b.size - bodySize) < 0.6 && a.y > b.y) gaps.push(a.y - b.y)
    }
    const lineGap = median(gaps) || bodySize * 1.4
    const lineLen = median(normal.map((l) => l.right - l.x)) || median(widths) * 0.7

    // Lines → blocks (headings / paragraphs), with page anchors for the 目录.
    const out: string[] = []
    const headings: { id: string; text: string; level: number; at: number; marks: string }[] = []
    let para = ''
    let prev: Line | undefined
    let pendingAnchors: number[] = []
    const anchors = (ns: number[]) => ns.map((n) => `<span id="mrb-p${n}"></span>`).join('')
    const endPara = () => { if (para) out.push(`<p>${para}</p>`); para = '' }
    for (const l of body) {
      if (!prev || l.page !== prev.page) pendingAnchors.push(l.page)
      const ratio = l.size / bodySize
      const heading = ratio >= 1.2 && l.text.length <= 90 && !/[。．.，,;；]$/.test(l.text)
      if (heading) {
        const level = ratio >= 1.6 ? 2 : 3
        const last = headings[headings.length - 1]
        // A heading wrapped over two lines: one heading.
        if (!para && prev && last && last.at === out.length - 1 && Math.abs(prev.size - l.size) < 0.6 && prev.page === l.page && prev.y - l.y < l.size * 1.8) {
          last.text = join(last.text, l.text)
          out[last.at] = `<h${last.level} id="${last.id}">${last.marks}${esc(last.text)}</h${last.level}>`
        } else {
          endPara()
          const h = { id: `mrb-h${headings.length}`, text: l.text, level, at: out.length, marks: anchors(pendingAnchors) }
          headings.push(h)
          out.push(`<h${level} id="${h.id}">${h.marks}${esc(l.text)}</h${level}>`)
          pendingAnchors = []
        }
        prev = l
        continue
      }
      let fresh = !para
      if (prev && para) {
        const samePage = prev.page === l.page
        const gap = samePage ? prev.y - l.y : lineGap
        const prevShort = prev.right - prev.x < lineLen * 0.75
        const ends = /[。！？!?.:：」』”"）)]$/.test(prev.text)
        const indented = l.x - Math.min(prev.x, l.x) > bodySize * 1.2 && Math.abs(l.size - bodySize) < 0.6
        const newColumnOrPage = !samePage || l.y > prev.y
        if ((samePage && gap > lineGap * 1.5) || (prevShort && ends) || (indented && !newColumnOrPage) || (newColumnOrPage && ends && indented)) fresh = true
      }
      if (fresh) endPara()
      para = join(para, (pendingAnchors.length ? anchors(pendingAnchors) : '') + esc(l.text))
      pendingAnchors = []
      prev = l
    }
    endPara()

    // 目录: the PDF's bookmarks (to their pages), else the headings found (when there are enough to help).
    const outline = await pdf.getOutline().catch(() => null)
    const pageOf = async (dest: Outline['dest']): Promise<number | undefined> => {
      try {
        const d = typeof dest === 'string' ? await pdf.getDestination(dest) : dest
        if (!d?.[0]) return undefined
        return typeof d[0] === 'number' ? d[0] + 1 : await pdf.getPageIndex(d[0]) + 1
      } catch { return undefined }
    }
    const present = new Set(body.map((l) => l.page))
    const near = (n: number) => { for (let k = n; k <= pdf.numPages; k++) if (present.has(k)) return k; return undefined }
    const tocFrom = async (items: Outline[]): Promise<string> => {
      const lis: string[] = []
      for (const it of items) {
        const n = await pageOf(it.dest)
        const p = n != null ? near(n) : undefined
        const sub = it.items?.length ? await tocFrom(it.items) : ''
        const label = esc((it.title ?? '').trim())
        if (!label) continue
        lis.push(`<li>${p ? `<a href="#mrb-p${p}">${label}</a>` : label}${sub}</li>`)
      }
      return lis.length ? `<ul>${lis.join('')}</ul>` : ''
    }
    let toc = outline?.length ? await tocFrom(outline) : ''
    if (!toc && headings.length >= 3) {
      toc = `<ul>${headings.map((h) => `<li><a href="#${h.id}">${esc(h.text)}</a></li>`).join('')}</ul>`
    }
    const content = (toc ? `<nav id="mrb-toc"><h2>目录</h2>${toc}</nav><hr>` : '') + out.join('\n')
    return { title: (info?.Title ?? '').trim() || fallbackTitle, byline: (info?.Author ?? '').trim(), content, pages: pdf.numPages }
  } finally {
    void task.destroy().catch(() => {})
  }
}
