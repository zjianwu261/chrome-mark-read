import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react'
import '../vendor/foliate/view.js'
import { Overlayer } from '../vendor/foliate/overlayer.js'
import { BOOK_MIME } from './books'
import { fixedEnd, selectionHandles } from './selection'
import { tlog } from './touchLog'

/** Minimal shape of foliate-js's <foliate-view> that we use. */
interface FoliateView extends HTMLElement {
  open(book: Blob | File): Promise<void>
  close(): void
  goToFraction(f: number): Promise<void>
  goTo(target: string): Promise<unknown>
  goLeft(): Promise<void>
  goRight(): Promise<void>
  prev(): Promise<void>
  next(): Promise<void>
  book?: { metadata?: { title?: unknown }; toc?: TocItem[] }
  renderer: HTMLElement & { next(): Promise<void>; setStyles?(css: string): void }
  getCFI(index: number, range: Range): string
  addAnnotation(a: { value: string }): Promise<unknown>
  deleteAnnotation(a: { value: string }): Promise<unknown>
}

/** A table-of-contents entry (nested). */
export interface TocItem { label?: string; href?: string; subitems?: TocItem[] | null }

/** A passage picked in the book: CFI (position that survives re-pagination), the text and its paragraph. */
export interface BookSelection {
  cfi: string; text: string; context: string
  /** Mouse selections: where the passage is on screen now (viewport coordinates), for a toolbar next to it. */
  rects?: () => DOMRect[]
}
/** A saved highlight to draw (value = its CFI). */
export interface BookMark { cfi: string; note?: boolean }
export interface BookViewHandle {
  /** Drop the pending selection (after the bottom bar acted on it). */
  clearSelection(): void
  /** CFI of the page on screen (exact, unlike the fraction). */
  location(): string | undefined
  /** Jump to a table-of-contents entry (its href) or a CFI. */
  goTo(target: string): void
  /** Grow the pending selection to its whole paragraph(s); reports it through onSelect. */
  expandToParagraph(): boolean
  /** Previous / next page (reading order). */
  turn(dir: -1 | 1): void
}

export interface BookColors { bg: string; fg: string; link: string }

/** Same colours as the article reader (reader.css), plus the 水墨屏 black on white. */
export const BOOK_COLORS: Record<'light' | 'sepia' | 'dark' | 'eink', BookColors & { line: string; muted: string }> = {
  light: { bg: '#ffffff', fg: '#1f2328', link: '#2563eb', line: '#e5e7eb', muted: '#6b7280' },
  sepia: { bg: '#f4ecd8', fg: '#433422', link: '#8a5a1c', line: '#e0d4b8', muted: '#7a6a55' },
  dark: { bg: '#1e1f22', fg: '#e3e3e6', link: '#7ab4ff', line: '#34353a', muted: '#9a9aa2' },
  eink: { bg: '#ffffff', fg: '#000000', link: '#000000', line: '#888888', muted: '#333333' },
}

interface Props {
  file: Blob
  format: string
  /** Where to open (0–1, e.g. the saved reading position). */
  start?: number
  /** Exact place to open at (a CFI from location()); wins over start. */
  startCfi?: string
  colors: BookColors
  fontSize: number
  font: 'sans' | 'serif'
  /** 水墨屏: no page-turn animation. */
  eink?: boolean
  /** Text column cap in px ('none': the whole width). */
  maxWidth?: number | 'none'
  onProgress?: (fraction: number) => void
  /** Touch devices: our own long-press word selection (no system selection / menu); reports through onSelect. */
  touchSelect?: boolean
  onSelect?: (s: BookSelection | undefined) => void
  marks?: BookMark[]
  /** The book's table of contents, once it's open (empty when it has none). */
  onToc?: (toc: TocItem[]) => void
  /** The table-of-contents entry the page on screen belongs to (its href). */
  onChapter?: (href: string | undefined) => void
  /** A tap on a drawn highlight (with where it is on screen, viewport coordinates). */
  onMark?: (cfi: string, rects?: () => DOMRect[]) => void
}

const BLOCKS = 'p, li, blockquote, td, th, h1, h2, h3, h4, h5, h6, pre, figcaption, dd, dt, div'
interface Seg { segment(t: string): { containing(i: number): { index: number; segment: string } | undefined } }
const Segmenter = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: 'word' }) => Seg }).Segmenter
const seg = Segmenter ? new Segmenter('zh', { granularity: 'word' }) : undefined

const msg = { position: 'absolute', left: 0, right: 0, top: '33%', padding: '0 24px', textAlign: 'center', fontSize: 14, opacity: 0.6, margin: 0 } as const

const FONTS = {
  sans: '-apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB", "Microsoft YaHei", "Noto Sans CJK SC", sans-serif',
  serif: '"Songti SC", "STSong", "Noto Serif CJK SC", "Source Han Serif SC", SimSun, Georgia, serif',
}

const bookCss = ({ colors, fontSize, font, touchSelect }: Pick<Props, 'colors' | 'fontSize' | 'font' | 'touchSelect'>) => `
  ${touchSelect ? 'html, body { -webkit-user-select: none !important; user-select: none !important; -webkit-touch-callout: none !important; touch-action: none !important; }' : ''}
  html { color-scheme: normal; background: ${colors.bg} !important; color: ${colors.fg} !important; }
  body { background: transparent !important; color: inherit !important; font-size: ${fontSize}px !important; font-family: ${FONTS[font]} !important; }
  p, li, blockquote, dd { line-height: 1.75; }
  a:link, a:visited { color: ${colors.link} !important; }
  pre { white-space: pre-wrap !important; }
  img, svg, video { max-width: 100%; height: auto; }
`

/**
 * An e-book, paginated (foliate-js). Tap the left third / ← / PageUp: previous page; tap elsewhere / → / PageDown / space: next.
 * Swiping turns pages too (foliate's own gesture).
 */
export const BookView = forwardRef<BookViewHandle, Props>(function BookView({ file, format, start, startCfi, colors, fontSize, font, eink, maxWidth = 720, onProgress, touchSelect, onSelect, marks, onMark, onToc, onChapter }, ref) {
  const box = useRef<HTMLDivElement>(null)
  const viewRef = useRef<FoliateView>()
  const [error, setError] = useState<string>()
  const [loading, setLoading] = useState(true)
  const progress = useRef(onProgress)
  progress.current = onProgress
  const style = useRef({ colors, fontSize, font, touchSelect })
  style.current = { colors, fontSize, font, touchSelect }
  const cb = useRef({ onSelect, onMark, onToc, onChapter })
  cb.current = { onSelect, onMark, onToc, onChapter }
  const marksRef = useRef(marks)
  marksRef.current = marks
  const markColor = useRef(eink ? '#000000' : '#facc15')
  markColor.current = eink ? '#000000' : '#facc15'
  const selLayer = useRef<HTMLDivElement>(null)
  /** The pending selection: its range, the section it's in, and that section's document. */
  const pending = useRef<{ range: Range; index: number; doc: Document }>()
  const syncMarks = useRef<() => void>(() => {})
  const widthAttr = useRef('720px')
  widthAttr.current = maxWidth === 'none' ? '4000px' : `${maxWidth}px`
  const api = useRef<Omit<BookViewHandle, 'location' | 'goTo'>>({ clearSelection: () => {}, expandToParagraph: () => false, turn: () => {} })
  const cfiNow = useRef<string>()
  useImperativeHandle(ref, () => ({ location: () => cfiNow.current, goTo: (t) => { void viewRef.current?.goTo(t).catch(() => {}) }, clearSelection: () => api.current.clearSelection(), expandToParagraph: () => api.current.expandToParagraph(), turn: (d) => api.current.turn(d) }), [])

  useEffect(() => {
    const host = box.current
    if (!host) return
    let alive = true
    const view = document.createElement('foliate-view') as FoliateView
    view.style.cssText = 'display:block;width:100%;height:100%'
    host.append(view)
    viewRef.current = view

    const turn = (dir: -1 | 1, side = true) => void (side ? (dir < 0 ? view.goLeft() : view.goRight()) : (dir < 0 ? view.prev() : view.next()))
    const onKey = (e: KeyboardEvent) => {
      const t = e.target
      if (t instanceof Element && t.closest('input, textarea, select')) return
      if (e.key === 'ArrowLeft') turn(-1)
      else if (e.key === 'ArrowRight') turn(1)
      else if (e.key === 'PageUp' || e.key === 'ArrowUp' || e.key === 'AudioVolumeUp') turn(-1, false)
      else if (e.key === 'PageDown' || e.key === 'ArrowDown' || e.key === ' ' || e.key === 'AudioVolumeDown') turn(1, false)
      else {
        // Pressed inside the book's own frame: pass it on, for the selection toolbar's keys (H, E …) and Esc.
        if (t !== document && (t as Node | null)?.ownerDocument !== document) {
          const { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat } = e
          if (!document.dispatchEvent(new KeyboardEvent('keydown', { key, code, ctrlKey, metaKey, altKey, shiftKey, repeat, bubbles: true, cancelable: true }))) e.preventDefault()
        }
        return
      }
      e.preventDefault()
    }
    // A tap (not a selection, not a link) inside the book: left third back, the rest forward.
    // After a touch, foliate snaps to the nearest page (next frame): turn only after that, or the snap undoes the turn.
    const tapAt = (x: number, e: MouseEvent) => {
      const r = host.getBoundingClientRect()
      const dir = x - r.left < r.width / 3 ? -1 : 1
      if ((e as PointerEvent).pointerType === 'mouse') turn(dir)
      else setTimeout(() => turn(dir), 150)
    }
    // ---- Selection (touch): long-press a word, drag to extend; drawn on top of the book, reported as a CFI.
    const draw = () => {
      const layer = selLayer.current
      if (!layer) return
      const p = pending.current
      if (!p) { layer.replaceChildren(); return }
      const frame = p.doc.defaultView?.frameElement?.getBoundingClientRect()
      const base = layer.getBoundingClientRect()
      const dx = (frame?.left ?? 0) - base.left, dy = (frame?.top ?? 0) - base.top
      const rects = Array.from(p.range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5)
      const handles = selectionHandles(rects.map((r) => ({ left: r.left + dx, top: r.top + dy, right: r.right + dx, bottom: r.bottom + dy })), markColor.current === '#000000' ? '#000' : '#2563eb')
      layer.replaceChildren(...handles, ...rects.map((r) => {
        const b = document.createElement('div')
        b.style.cssText = `position:absolute;left:${r.left + dx}px;top:${r.top + dy}px;width:${r.width}px;height:${r.height}px;background:${markColor.current === '#000000' ? 'rgba(0,0,0,.3)' : 'rgba(37,99,235,.3)'};border-radius:2px`
        return b
      }))
    }
    const report = () => {
      const p = pending.current
      if (!p) { cb.current.onSelect?.(undefined); return }
      const block = (p.range.commonAncestorContainer.nodeType === 1 ? p.range.commonAncestorContainer as Element : p.range.commonAncestorContainer.parentElement)?.closest(BLOCKS)
      try {
        cb.current.onSelect?.({ cfi: view.getCFI(p.index, p.range), text: p.range.toString().trim(), context: (block?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 1500) })
      } catch { cb.current.onSelect?.(undefined) }
    }
    const clear = () => {
      pending.current = undefined; draw()
      if (mouseSel) { mouseSel.getSelection()?.removeAllRanges(); mouseSel = undefined }
    }
    /** Viewport rects of a range inside a section's frame. */
    const rectsIn = (doc: Document, range: Range) => () => {
      const f = doc.defaultView?.frameElement?.getBoundingClientRect()
      const dx = f?.left ?? 0, dy = f?.top ?? 0
      return Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5)
        .map((r) => new DOMRect(r.left + dx, r.top + dy, r.width, r.height))
    }
    // ---- Selection (mouse): the browser's own selection, reported on mouseup.
    let mouseSel: Document | undefined // the section holding a reported mouse selection
    let markOpen = false // a click on a highlight opened the host's toolbar for it
    let mouseDrop = false // the click after a mouseup that dropped the selection: don't turn the page
    const installMouseSelect = (doc: Document, index: number) => {
      doc.addEventListener('mouseup', (e) => {
        if (e.button !== 0) return
        const sel = doc.getSelection()
        const text = sel?.toString().trim() ?? ''
        if (sel && sel.rangeCount && text) {
          const range = sel.getRangeAt(0).cloneRange()
          const block = (range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer as Element : range.commonAncestorContainer.parentElement)?.closest(BLOCKS)
          try {
            const cfi = view.getCFI(index, range)
            mouseSel = doc
            cb.current.onSelect?.({ cfi, text, context: (block?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 1500), rects: rectsIn(doc, range) })
          } catch { /* not a place we can name */ }
        } else if (mouseSel || markOpen) {
          mouseSel = undefined
          markOpen = false
          mouseDrop = true
          cb.current.onSelect?.(undefined)
        }
      })
    }
    /** The click that follows the end of a selection gesture must not drop it / turn the page. */
    let swallowClick = false
    api.current = {
      turn: (dir) => { if (pending.current) { clear(); cb.current.onSelect?.(undefined) } turn(dir, false) },
      clearSelection: clear,
      expandToParagraph: () => {
        const p = pending.current
        if (!p) return false
        const blockOf = (n: Node) => (n.nodeType === 1 ? n as Element : n.parentElement)?.closest(BLOCKS)
        const a = blockOf(p.range.startContainer), b = blockOf(p.range.endContainer)
        if (!a || !b) return false
        const texts = (el: Element) => { const w = p.doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n as Text).data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP }); const out: Text[] = []; while (w.nextNode()) out.push(w.currentNode as Text); return out }
        const first = texts(a)[0], bt = texts(b), last = bt[bt.length - 1]
        if (!first || !last) return false
        const r = p.doc.createRange()
        r.setStart(first, first.data.length - first.data.trimStart().length)
        r.setEnd(last, last.data.trimEnd().length)
        if (r.toString().trim() === p.range.toString().trim()) return false
        pending.current = { ...p, range: r }
        draw()
        report()
        return true
      },
    }
    const installTouchSelect = (doc: Document, index: number) => {
      const win = doc.defaultView
      if (!win) return
      const caret = (x: number, y: number) => {
        // Caret lookup finds nothing in text that can't be selected: allow it for the lookup only.
        const el = doc.documentElement
        el.style.setProperty('-webkit-user-select', 'text', 'important'); el.style.setProperty('user-select', 'text', 'important')
        doc.body?.style.setProperty('-webkit-user-select', 'text', 'important'); doc.body?.style.setProperty('user-select', 'text', 'important')
        try { return doc.caretRangeFromPoint?.(x, y) ?? null } finally {
          el.style.removeProperty('-webkit-user-select'); el.style.removeProperty('user-select')
          doc.body?.style.removeProperty('-webkit-user-select'); doc.body?.style.removeProperty('user-select')
        }
      }
      const wordAt = (x: number, y: number): Range | undefined => {
        const c = caret(x, y)
        const node = c?.startContainer
        if (!node || node.nodeType !== Node.TEXT_NODE) return
        const text = (node as Text).data
        let off = c!.startOffset
        if (off > 0) {
          const r = doc.createRange(); r.setStart(node, off - 1); r.setEnd(node, off)
          const b = r.getBoundingClientRect()
          if (x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 1 && y <= b.bottom + 1) off -= 1
        }
        if (off >= text.length) off = text.length - 1
        if (off < 0) return
        let s0 = off, e0 = off + 1
        const part = seg?.segment(text).containing(off)
        if (part) { s0 = part.index; e0 = part.index + part.segment.length }
        if (!text.slice(s0, e0).trim()) return
        const r = doc.createRange(); r.setStart(node, s0); r.setEnd(node, e0)
        return r
      }
      // While dragging the finger is often past a line end or between paragraphs: nearest word on that line, else just above.
      const nearWord = (x: number, y: number) => {
        const onLine = (w: Range | undefined, yy: number) => { if (!w) return; const r = w.getBoundingClientRect(); return yy >= r.top - 3 && yy <= r.bottom + 3 ? w : undefined }
        const loose = wordAt(x, y)
        const hit = onLine(loose, y)
        if (hit) return hit
        for (const d of [0, -8, -16, -26]) for (let xx = x; xx > x - 400 && xx > 0; xx -= 14) { const w = onLine(wordAt(xx, y + d), y + d); if (w) return w }
        return loose
      }
      let timer: ReturnType<typeof setTimeout> | undefined
      let from: { x: number; y: number } | undefined
      let anchor: Range | undefined
      let active = false
      /** Touch started while a selection shows (in this section): the end that stays if the finger slides. */
      let resume: Range | undefined
      let last: { x: number; y: number } | undefined
      let raf = 0
      const cancel = () => { clearTimeout(timer); from = undefined; active = false }
      const extend = () => {
        raf = 0
        if (!active || !last || !anchor) return
        const w = nearWord(last.x, last.y)
        if (!w) return
        const r = doc.createRange()
        if (w.compareBoundaryPoints(Range.START_TO_START, anchor) < 0) { r.setStart(w.startContainer, w.startOffset); r.setEnd(anchor.endContainer, anchor.endOffset) }
        else { r.setStart(anchor.startContainer, anchor.startOffset); r.setEnd(w.endContainer, w.endOffset) }
        pending.current = { range: r, index, doc }
        draw()
        tlog(`书 选区 ${r.toString().length} 字`)
      }
      win.addEventListener('touchstart', (e) => {
        if (e.touches.length !== 1) return cancel()
        const t = e.touches[0]
        const p0 = { x: t.clientX, y: t.clientY }
        tlog(`书 start ${Math.round(p0.x)},${Math.round(p0.y)}${pending.current ? ' (有选区)' : ''}`)
        from = p0
        swallowClick = false // a new touch: its own click decides
        resume = pending.current?.doc === doc ? fixedEnd(pending.current.range, p0.x, p0.y) : undefined
        clearTimeout(timer)
        timer = setTimeout(() => {
          const w = nearWord(p0.x, p0.y)
          if (!w) return
          anchor = w
          active = true
          pending.current = { range: w, index, doc }
          draw()
          cb.current.onSelect?.(undefined)
          navigator.vibrate?.(10)
          tlog(`书 长按选中「${w.toString()}」`)
        }, 400)
      }, { capture: true, passive: true })
      win.addEventListener('touchmove', (e) => {
        const t = e.touches[0]
        if (!t || e.touches.length !== 1) return cancel()
        tlog(`move ${Math.round(t.clientX)},${Math.round(t.clientY)} cancelable=${e.cancelable} active=${active}`)
        // A selection is showing: sliding the finger moves its nearer end.
        if (!active && resume && from && Math.hypot(t.clientX - from.x, t.clientY - from.y) > 8) {
          clearTimeout(timer)
          anchor = resume
          resume = undefined
          active = true
          cb.current.onSelect?.(undefined)
        }
        if (!active) {
          if (resume) { e.preventDefault(); e.stopPropagation(); return } // not a page swipe while a selection shows
          if (from && Math.hypot(t.clientX - from.x, t.clientY - from.y) > 14) cancel() // a swipe: foliate turns the page
          return
        }
        // Selecting: keep the move from foliate's swipe-to-turn and from scrolling.
        e.preventDefault()
        e.stopPropagation()
        last = { x: t.clientX, y: t.clientY }
        if (!raf) raf = requestAnimationFrame(extend)
      }, { capture: true, passive: false })
      const end = (e: TouchEvent) => {
        tlog(`书 ${e.type}${active ? '（选择中）' : ''}`)
        if (raf) { cancelAnimationFrame(raf); extend() }
        const was = active
        const hadSelection = !!resume
        resume = undefined
        cancel()
        if (hadSelection && !was) { e.stopPropagation(); return } // a tap: the click handler drops the selection
        if (!was) return
        e.stopPropagation()
        swallowClick = true
        report()
      }
      win.addEventListener('touchend', end, true)
      win.addEventListener('touchcancel', end, true)
      doc.addEventListener('contextmenu', (e) => { tlog('书 contextmenu（已拦下）'); e.preventDefault() })
    }
    let markShownAt = 0
    const onLoad = (e: Event) => {
      const { doc, index } = (e as CustomEvent<{ doc: Document; index: number }>).detail
      doc.addEventListener('keydown', onKey)
      if (style.current.touchSelect) installTouchSelect(doc, index)
      else installMouseSelect(doc, index)
      doc.addEventListener('click', (ev) => {
        if (mouseDrop) { mouseDrop = false; return } // this click only put the selection (and its toolbar) away
        if (ev.defaultPrevented || (ev.target as Element)?.closest?.('a') || doc.getSelection()?.toString()) return
        if (swallowClick) { swallowClick = false; return } // the click that ends a selection gesture
        // A tap with a selection pending only drops it.
        if (pending.current) { clear(); cb.current.onSelect?.(undefined); return }
        const frame = doc.defaultView?.frameElement?.getBoundingClientRect()
        const x = (frame?.left ?? 0) + ev.clientX
        // A tap on a highlight opens it (foliate reports it from the same click): don't also turn the page.
        setTimeout(() => { if (Date.now() - markShownAt > 300) tapAt(x, ev) }, 0)
      })
    }
    // Highlights: foliate draws them per section (create-overlay), we say how (draw-annotation).
    const drawn = new Set<string>()
    const addMarks = () => { for (const m of marksRef.current ?? []) { drawn.add(m.cfi); void view.addAnnotation({ value: m.cfi }).catch(() => {}) } }
    const onCreateOverlay = () => addMarks()
    const onDrawAnnotation = (e: Event) => {
      const { draw: paint, annotation } = (e as CustomEvent<{ draw: (f: unknown, o: unknown) => void; annotation: { value: string } }>).detail
      const m = marksRef.current?.find((x) => x.cfi === annotation.value)
      if (m?.note) paint(Overlayer.underline, { color: markColor.current, width: 2 })
      else paint(Overlayer.highlight, { color: markColor.current })
    }
    const onShowAnnotation = (e: Event) => {
      markShownAt = Date.now()
      if (pending.current) { clear(); cb.current.onSelect?.(undefined) }
      if (!style.current.touchSelect) { markOpen = true; mouseDrop = false }
      const { value, range } = (e as CustomEvent<{ value: string; range?: Range }>).detail
      const doc = range?.startContainer.ownerDocument
      cb.current.onMark?.(value, range && doc ? rectsIn(doc, range) : undefined)
    }
    syncMarks.current = () => {
      const want = new Set((marksRef.current ?? []).map((m) => m.cfi))
      for (const v of drawn) if (!want.has(v)) { drawn.delete(v); void view.deleteAnnotation({ value: v }).catch(() => {}) }
      addMarks()
    }
    let t: ReturnType<typeof setTimeout> | undefined
    const onRelocate = (e: Event) => {
      if (pending.current || mouseSel || markOpen) { markOpen = false; clear(); cb.current.onSelect?.(undefined) } // the page moved under the selection / toolbar
      const { fraction: f, cfi, tocItem } = (e as CustomEvent<{ fraction?: number; cfi?: string; tocItem?: { href?: string } }>).detail
      if (cfi) cfiNow.current = cfi
      cb.current.onChapter?.(tocItem?.href)
      if (typeof f !== 'number') return
      clearTimeout(t)
      t = setTimeout(() => progress.current?.(Math.min(1, Math.max(0, f))), 400)
    }
    // Taps on the page margins (outside the book's frame).
    const onHostClick = (e: MouseEvent) => {
      if (getSelection()?.toString()) return
      if (swallowClick) { swallowClick = false; return }
      if (pending.current) { clear(); cb.current.onSelect?.(undefined); return }
      tapAt(e.clientX, e)
    }
    host.addEventListener('click', onHostClick)
    document.addEventListener('keydown', onKey)
    view.addEventListener('load', onLoad)
    view.addEventListener('relocate', onRelocate)
    view.addEventListener('create-overlay', onCreateOverlay)
    view.addEventListener('draw-annotation', onDrawAnnotation)
    view.addEventListener('show-annotation', onShowAnnotation)

    void (async () => {
      try {
        await view.open(new File([file], `book.${format}`, { type: BOOK_MIME[format] ?? '' }))
        if (!alive) return
        cb.current.onToc?.(view.book?.toc ?? [])
        const r = view.renderer
        r.setAttribute('flow', 'paginated')
        r.setAttribute('margin', '40px')
        // Small gap: the side margins come from the page around the book (the reader's 边距 setting).
        r.setAttribute('gap', '3%')
        r.setAttribute('max-column-count', '1') // one column even on a wide screen (foliate's default shows two pages side by side)
        r.setAttribute('max-inline-size', widthAttr.current)
        if (!eink) r.setAttribute('animated', '')
        r.setStyles?.(bookCss(style.current))
        let placed = false
        if (startCfi) placed = await view.goTo(startCfi).then(() => true, () => false)
        if (!placed) {
          if (start && start > 0.001) await view.goToFraction(start)
          else await r.next()
        }
        if (alive) setLoading(false)
      } catch (e) {
        if (alive) { setError(e instanceof Error ? e.message : String(e)); setLoading(false) }
      }
    })()

    return () => {
      alive = false
      clearTimeout(t)
      document.removeEventListener('keydown', onKey)
      host.removeEventListener('click', onHostClick)
      try { view.close() } catch { /* not opened */ }
      view.remove()
      viewRef.current = undefined
      syncMarks.current = () => {}
      pending.current = undefined
    }
    // Opening is per file; style changes are applied below without reopening.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file, format])

  useEffect(() => { viewRef.current?.renderer?.setStyles?.(bookCss({ colors, fontSize, font, touchSelect })) }, [colors.bg, colors.fg, colors.link, fontSize, font, touchSelect]) // eslint-disable-line react-hooks/exhaustive-deps
  // Saved highlights changed: draw new / changed ones, remove deleted ones.
  const marksKey = (marks ?? []).map((m) => m.cfi + (m.note ? '*' : '')).join('|')
  useEffect(() => { syncMarks.current() }, [marksKey, eink])
  useEffect(() => { const r = viewRef.current?.renderer; if (r) r.toggleAttribute('animated', !eink) }, [eink])
  useEffect(() => { viewRef.current?.renderer?.setAttribute('max-inline-size', widthAttr.current) }, [maxWidth])

  return (
    // Inline styles: this component is also used by the phone app, whose Tailwind build doesn't scan shared/.
    <div style={{ position: 'relative', width: '100%', height: '100%', background: colors.bg, color: colors.fg }}>
      <div ref={box} style={{ width: '100%', height: '100%' }} />
      <div ref={selLayer} style={{ position: 'absolute', inset: 0, pointerEvents: 'none', overflow: 'hidden' }} />
      {loading && <p style={msg}>正在打开电子书…</p>}
      {error && <p style={{ ...msg, color: '#dc2626', opacity: 1 }}>打不开这本书：{error}</p>}
    </div>
  )
})
