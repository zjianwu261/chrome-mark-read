/**
 * Highlights, notes and 划词解释 in the phone reader. Marks use the extension's text anchors
 * (path [-1] + text + prefix), so the same highlight shows up on the computer and on the phone.
 *
 * Touch flow: select text → a bar at the bottom (解释 / 高亮 / 笔记 / 复制); tap a highlight →
 * a bottom sheet with its note and saved explanations. On touch screens the system selection is off
 * (iOS's 拷贝 / 查询 / 翻译 menu can't be suppressed otherwise): long-press a word, drag to extend.
 */
import { canShareToAnki, fixedEnd, selectionHandles, shareToAnki } from '../shared/selection'
import { tlog } from '../shared/touchLog'
import { useEffect, useMemo, useRef, useState, type RefObject } from 'react'
import { TextIndex, squash } from '../shared/findText'
import { caretAtPoint, rangeAtPoint } from '../shared/caret'
import { dropExplain, NOTE_MAX, pushExplain, type ExplainEntry, type HighlightMark, type HighlightRecord } from '../shared/sync'
import { Markdown } from './LazyMarkdown'
import { audioUrl, freePhonetics } from '../ai/pronounce'
import { PRONUNCIATION_CSS, Pronunciation, type Sound } from '../shared/Pronunciation'
import { aiReady, ask, explain, EXPLAIN_LABEL } from './ai'
import { editMarks, loadMarks, marksFor, onMarks } from './marks'

/** What a sheet / bar acts on: an existing mark, or a new one for the selected text. */
export interface Target { id: string; mark: HighlightMark; exists: boolean; context: string; covering: string[] }

const flat = (s?: string) => (s ?? '').replace(/\s+/g, ' ').trim()


/**
 * Our own selection colour: plain boxes over the range's line rectangles (works on every iOS, unlike
 * CSS highlights which need 17.2+). Lives in the page, so it scrolls with the text.
 */
function drawSelection(range: Range | undefined) {
  let layer = document.getElementById('mr-sel-layer')
  if (!range) { layer?.replaceChildren(); return }
  if (!layer) {
    layer = document.createElement('div')
    layer.id = 'mr-sel-layer'
    layer.style.cssText = 'position:absolute;left:0;top:0;width:0;height:0;pointer-events:none;z-index:5'
    document.body.appendChild(layer)
  }
  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5 && r.height > 0.5)
  const boxes = rects.map((r) => {
    const b = document.createElement('div')
    b.className = 'mr-sel-box'
    b.style.cssText = `position:absolute;left:${r.left + scrollX}px;top:${r.top + scrollY}px;width:${r.width}px;height:${r.height}px;background:rgba(37,99,235,.3);border-radius:2px`
    return b
  })
  const eink = document.documentElement.hasAttribute('data-eink')
  const handles = selectionHandles(rects.map((r) => ({ left: r.left + scrollX, top: r.top + scrollY, right: r.right + scrollX, bottom: r.bottom + scrollY })), eink ? '#000' : '#2563eb')
  layer.replaceChildren(...boxes, ...handles)
}

/**
 * A light tap of the phone. Android: the Vibration API. iPhone Safari has none, but toggling a native
 * switch (<input type=checkbox switch>, iOS 18+) plays the system's haptic tick; elsewhere nothing happens.
 */
function haptic() {
  try {
    if (typeof navigator.vibrate === 'function' && navigator.vibrate(12)) return
    const label = document.createElement('label')
    label.setAttribute('aria-hidden', 'true')
    label.style.display = 'none'
    const input = document.createElement('input')
    input.type = 'checkbox'
    input.setAttribute('switch', '')
    label.appendChild(input)
    document.head.appendChild(label)
    label.click()
    label.remove()
  } catch { /* no haptics here */ }
}

/** Wrap the text of `range` in <mark data-mr=id> elements (one per text node it touches). */
function wrapRange(range: Range, id: string, className: string): HTMLElement[] {
  const { startContainer: sc, startOffset: so, endContainer: ec, endOffset: eo } = range
  const nodes: Text[] = []
  const top = range.commonAncestorContainer
  if (top.nodeType === Node.TEXT_NODE) nodes.push(top as Text)
  else {
    const walker = document.createTreeWalker(top, NodeFilter.SHOW_TEXT)
    for (let n = walker.nextNode(); n; n = walker.nextNode()) if (range.intersectsNode(n)) nodes.push(n as Text)
  }
  const out: HTMLElement[] = []
  for (let t of nodes) {
    const s = t === sc ? so : 0
    const e = t === ec ? eo : t.data.length
    if (s >= e || !t.data.slice(s, e).trim()) continue
    if (e < t.data.length) t.splitText(e)
    if (s > 0) t = t.splitText(s)
    const mark = document.createElement('mark')
    mark.dataset.mr = id
    mark.className = className
    t.parentNode!.insertBefore(mark, t)
    mark.appendChild(t)
    out.push(mark)
  }
  return out
}

function unwrapMarks(root: HTMLElement) {
  const marks = [...root.querySelectorAll('mark[data-mr]')].reverse() // inner ones first
  for (const m of marks) m.replaceWith(...m.childNodes)
  if (marks.length) root.normalize()
}

function targetFor(root: HTMLElement, range: Range, painted: Map<string, Range>, saved: HighlightRecord): Target | undefined {
  const text = range.toString()
  if (!text.trim()) return
  const before = document.createRange()
  before.setStart(root, 0)
  before.setEnd(range.startContainer, range.startOffset)
  const prefix = before.toString().slice(-80)
  const start = { path: [-1], offset: squash(before.toString()).length }
  const end = { path: [-1], offset: start.offset + squash(text).length }
  const covering = [...painted].filter(([, r]) =>
    r.compareBoundaryPoints(Range.START_TO_START, range) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, range) >= 0).map(([id]) => id)
  // The same passage already highlighted: act on that mark (explanations belong to exactly that text).
  const exact = covering.find((id) => flat(saved[id]?.text) === flat(text))
  const block = (range.commonAncestorContainer.nodeType === 1 ? range.commonAncestorContainer as Element : range.commonAncestorContainer.parentElement)
    ?.closest('p, li, blockquote, td, h1, h2, h3, h4, h5, h6, pre, figcaption, dd, dt')
  const context = (block?.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 1500)
  if (exact) return { id: exact, mark: saved[exact], exists: true, context, covering }
  const id = JSON.stringify([start, end])
  return { id, mark: saved[id] ?? { start, end, text, prefix }, exists: !!saved[id], context, covering }
}

export function Annotator({ root, url, html, title, onNeedSettings }: { root: RefObject<HTMLElement | null>; url: string; html: string; title?: string; onNeedSettings: () => void }) {
  const [saved, setSaved] = useState<HighlightRecord>(() => marksFor(url))
  const painted = useRef(new Map<string, Range>())
  const [paintRev, setPaintRev] = useState(0)
  const [bar, setBar] = useState<Target>()
  const [sheet, setSheet] = useState<{ target: Target; run?: boolean; note?: boolean }>()
  const sheetOpen = useRef(false)
  sheetOpen.current = !!sheet

  useEffect(() => {
    void loadMarks().then(() => setSaved(marksFor(url)))
    return onMarks(() => setSaved(marksFor(url)))
  }, [url])

  // Paint: the marked text is wrapped in <mark> elements (shows on every iOS and survives
  // user-select:none, unlike CSS highlights); the old wrappers are removed first.
  useEffect(() => {
    const el = root.current
    painted.current = new Map()
    if (!el || !html) return
    unwrapMarks(el)
    const entries = Object.entries(saved)
    const index = entries.length ? new TextIndex(el) : undefined
    for (const [id, m] of entries) {
      const r = index!.find(m.text, m.prefix)
      if (!r) continue
      const wrapped = wrapRange(r, id, m.note || m.explain?.length ? 'mr-mark mr-mark-note' : 'mr-mark')
      if (!wrapped.length) continue
      const range = document.createRange()
      range.setStartBefore(wrapped[0])
      range.setEndAfter(wrapped[wrapped.length - 1])
      painted.current.set(id, range)
    }
    setPaintRev((n) => n + 1)
  }, [saved, html, root])

  // Selection → bottom bar. iOS shows its own menu (拷贝 / 查询 / 翻译) on a live selection and a page
  // can't switch it off, so once the selection settles we keep a copy of it, paint it ourselves and
  // clear the real one: no selection, no system menu. Our bar acts on the copy.
  const pending = useRef<Range>()
  const clearPending = () => {
    pending.current = undefined
    drawSelection(undefined)
  }
  useEffect(() => {
    let settle: ReturnType<typeof setTimeout> | undefined
    let mouseDown = false
    const capture = () => {
      const el = root.current
      const sel = getSelection()
      const range = sel && sel.rangeCount && !sel.isCollapsed ? sel.getRangeAt(0) : undefined
      if (!el || !range || !el.contains(range.commonAncestorContainer) || sheetOpen.current) return
      const r = range.cloneRange()
      const t = targetFor(el, r, painted.current, marksFor(url))
      if (!t) return
      pending.current = r
      drawSelection(r)
      setBar(t)
      sel!.removeAllRanges()
    }
    const onChange = () => {
      if (mouseDown) return // a mouse drag: take it on release
      const sel = getSelection()
      if (!sel || sel.isCollapsed) return // our own clearing, or a tap
      // Long-press / handles: the selection keeps changing while the finger moves; take it once it rests.
      clearTimeout(settle)
      settle = setTimeout(capture, 300)
    }
    const onDown = (e: PointerEvent) => {
      if (e.pointerType === 'mouse') mouseDown = true
      // A touch outside the bar / sheet drops the copied selection (like tapping away from a selection).
      if ((e.target as Element).closest?.('.sel-bar, .sheet')) return
      // A touch on the text may be a slide that extends it: the touch handlers below decide (a tap still drops it).
      if (e.pointerType === 'touch' && root.current?.contains(e.target as Node)) return
      if (pending.current) { clearPending(); setBar(undefined) }
    }
    const onUp = (e: PointerEvent) => { if (e.pointerType === 'mouse') { mouseDown = false; clearTimeout(settle); settle = setTimeout(capture, 10) } }
    document.addEventListener('selectionchange', onChange)
    document.addEventListener('pointerdown', onDown, true)
    document.addEventListener('pointerup', onUp, true)
    return () => {
      document.removeEventListener('selectionchange', onChange)
      document.removeEventListener('pointerdown', onDown, true)
      document.removeEventListener('pointerup', onUp, true)
      clearTimeout(settle)
      clearPending()
    }
  }, [root, url, paintRev])

  // Touch screens: the system selection is switched off on the article (so iOS never shows 拷贝 / 查询 /
  // 翻译) and we select ourselves: long-press a word, keep the finger down and drag to extend, lift → bar.
  const touchSelectedAt = useRef(0)
  useEffect(() => {
    const el = root.current
    if (!el || !html || !matchMedia('(pointer: coarse)').matches) return
    el.style.setProperty('-webkit-user-select', 'none')
    el.style.setProperty('user-select', 'none')
    el.style.setProperty('-webkit-touch-callout', 'none')
    type Seg = { segment: (t: string) => { containing: (i: number) => { index: number; segment: string } | undefined } }
    const Segmenter = (Intl as unknown as { Segmenter?: new (l: string, o: { granularity: 'word' }) => Seg }).Segmenter
    const seg = Segmenter ? new Segmenter('zh', { granularity: 'word' }) : undefined
    /** The word under a point (Chinese words via Intl.Segmenter; a single character as a fallback). */
    // WebKit finds no text position inside user-select:none: allow selection for the lookups only.
    const selectable = <T,>(fn: () => T): T => {
      el.style.setProperty('-webkit-user-select', 'text')
      el.style.setProperty('user-select', 'text')
      try { return fn() } finally {
        el.style.setProperty('-webkit-user-select', 'none')
        el.style.setProperty('user-select', 'none')
      }
    }
    const wordAt = (x: number, y: number) => selectable(() => wordAtRaw(x, y))
    /** While dragging: the finger is often past the end of a line, in the margin or between paragraphs.
     *  Take the nearest word to its left on that line, else on the lines just above. */
    const nearWord = (x: number, y: number) => selectable(() => {
      // Only a word on the finger's own line counts (in a gap the browser snaps to whatever text is closest).
      const onLine = (w: Range | undefined, yy: number) => {
        if (!w) return
        const r = w.getBoundingClientRect()
        return yy >= r.top - 3 && yy <= r.bottom + 3 ? w : undefined
      }
      const loose = wordAtRaw(x, y)
      const hit = onLine(loose, y)
      if (hit) return hit
      const box = el.getBoundingClientRect()
      const cx = Math.min(Math.max(x, box.left + 2), box.right - 2)
      for (const dy of [0, -8, -16, -26]) {
        for (let xx = cx; xx > box.left; xx -= 14) {
          const w = onLine(wordAtRaw(xx, y + dy), y + dy)
          if (w) return w
        }
      }
      return loose
    })
    const wordAtRaw = (x: number, y: number): Range | undefined => {
      const c = caretAtPoint(x, y)
      const node = c?.startContainer
      if (!node || node.nodeType !== Node.TEXT_NODE || !el.contains(node)) return
      const text = (node as Text).data
      let off = c!.startOffset
      // The caret lands after a character when the finger is on its right half: use that character.
      if (off > 0) {
        const r = document.createRange()
        r.setStart(node, off - 1)
        r.setEnd(node, off)
        const b = r.getBoundingClientRect()
        if (x >= b.left - 1 && x <= b.right + 1 && y >= b.top - 1 && y <= b.bottom + 1) off -= 1
      }
      if (off >= text.length) off = text.length - 1
      if (off < 0) return
      let s = off
      let e = off + 1
      const part = seg?.segment(text).containing(off)
      if (part) { s = part.index; e = part.index + part.segment.length }
      else { while (s > 0 && /\w/.test(text[s - 1])) s--; while (e < text.length && /\w/.test(text[e])) e++ }
      if (!text.slice(s, e).trim()) return
      const r = document.createRange()
      r.setStart(node, s)
      r.setEnd(node, e)
      return r
    }
    const paint = (r: Range) => {
      pending.current = r
      drawSelection(r)
    }
    let timer: ReturnType<typeof setTimeout> | undefined
    let start: { x: number; y: number } | undefined
    let anchorWord: Range | undefined
    let active = false
    /** Touch started while a selection shows: the end that stays put if the finger slides. */
    let resume: Range | undefined
    const cancel = () => { clearTimeout(timer); start = undefined; active = false }
    const onStart = (e: TouchEvent) => {
      if (e.touches.length !== 1 || sheetOpen.current) return cancel()
      const t = e.touches[0]
      const from = { x: t.clientX, y: t.clientY }
      tlog(`start ${Math.round(from.x)},${Math.round(from.y)}${pending.current ? ' (有选区)' : ''}`)
      start = from
      // A selection is showing: sliding the finger moves its nearer end (the other end stays).
      resume = pending.current ? fixedEnd(pending.current, from.x, from.y) : undefined
      clearTimeout(timer)
      timer = setTimeout(() => {
        const w = wordAt(from.x, from.y)
        if (!w) return
        anchorWord = w
        active = true
        setBar(undefined)
        paint(w)
        haptic()
        tlog(`长按选中「${w.toString()}」`)
      }, 400)
    }
    const onMove = (e: TouchEvent) => {
      const t = e.touches[0]
      if (!t || e.touches.length !== 1) return cancel()
      tlog(`move ${Math.round(t.clientX)},${Math.round(t.clientY)} cancelable=${e.cancelable} active=${active}`)
      if (!active && resume && start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 8) {
        clearTimeout(timer)
        anchorWord = resume
        resume = undefined
        active = true
        setBar(undefined)
      }
      if (!active) {
        if (resume) { e.preventDefault(); return } // may become a slide over the selection: don't scroll yet
        // A real move means scrolling; e-ink panels report a shaky finger, so allow some wobble.
        if (start && Math.hypot(t.clientX - start.x, t.clientY - start.y) > 14) cancel()
        return
      }
      e.preventDefault() // selecting, not scrolling
      // One lookup per frame (slow e-ink devices send many moves).
      last = { x: t.clientX, y: t.clientY }
      if (!frame) frame = requestAnimationFrame(extend)
    }
    let last: { x: number; y: number } | undefined
    let frame = 0
    const extend = () => {
      frame = 0
      if (!active || !last || !anchorWord) return
      const w = nearWord(last.x, last.y)
      if (!w) return
      const r = document.createRange()
      if (w.compareBoundaryPoints(Range.START_TO_START, anchorWord) < 0) { r.setStart(w.startContainer, w.startOffset); r.setEnd(anchorWord.endContainer, anchorWord.endOffset) }
      else { r.setStart(anchorWord.startContainer, anchorWord.startOffset); r.setEnd(w.endContainer, w.endOffset) }
      paint(r)
      tlog(`选区 ${r.toString().length} 字`)
    }
    const onEnd = () => {
      if (frame) { cancelAnimationFrame(frame); extend() } // the last move counts
      const was = active
      const tapped = !!resume
      resume = undefined
      cancel()
      if (tapped && !was) { clearPending(); setBar(undefined); return } // a tap away from the selection drops it
      if (!was || !pending.current) return
      touchSelectedAt.current = Date.now()
      const t = targetFor(el, pending.current, painted.current, marksFor(url))
      if (t) setBar(t)
      else clearPending()
    }
    const noMenu = (e: Event) => e.preventDefault()
    el.addEventListener('touchstart', onStart, { passive: true })
    el.addEventListener('touchmove', onMove, { passive: false })
    const onEndLogged = (e: TouchEvent) => { tlog(`${e.type}${active ? '（选择中）' : ''}`); onEnd() }
    el.addEventListener('touchend', onEndLogged)
    el.addEventListener('touchcancel', onEndLogged) // iOS may cancel the touch when it decides it's a long-press: finish ours
    const noMenuLogged = (e: Event) => { tlog('contextmenu（已拦下）'); noMenu(e) }
    el.addEventListener('contextmenu', noMenuLogged)
    return () => {
      cancel()
      el.removeEventListener('touchstart', onStart)
      el.removeEventListener('touchmove', onMove)
      el.removeEventListener('touchend', onEndLogged)
      el.removeEventListener('touchcancel', onEndLogged)
      el.removeEventListener('contextmenu', noMenuLogged)
    }
  }, [root, url, html, paintRev])

  // Tap on a highlight → its sheet.
  useEffect(() => {
    const el = root.current
    if (!el) return
    const onClick = (e: MouseEvent) => {
      if (!getSelection()?.isCollapsed || (e.target as Element).closest('a')) return
      if (Date.now() - touchSelectedAt.current < 700) { e.preventDefault(); return } // the lift that ended a long-press selection
      const hit = rangeAtPoint(painted.current, e.clientX, e.clientY)
      const m = hit && marksFor(url)[hit[0]]
      if (!hit || !m) return
      const t = targetFor(el, hit[1], painted.current, marksFor(url))
      if (t) setSheet({ target: { ...t, id: hit[0], mark: m, exists: true } })
    }
    el.addEventListener('click', onClick)
    return () => el.removeEventListener('click', onClick)
  }, [root, url, html])

  const act = (fn: (t: Target) => void) => (e: React.PointerEvent | React.MouseEvent) => {
    e.preventDefault()
    if (!bar) return
    const t = bar
    setBar(undefined)
    clearPending()
    getSelection()?.removeAllRanges()
    fn(t)
  }
  const highlighted = bar && bar.covering.length > 0
  // 整段: grow the selection to the whole paragraph(s) it touches.
  const BLOCKS = 'p, li, blockquote, td, th, h1, h2, h3, h4, h5, h6, pre, figcaption, dd, dt'
  const blockOf = (n: Node) => (n.nodeType === 1 ? n as Element : n.parentElement)?.closest(BLOCKS)
  const paragraphRange = (): Range | undefined => {
    const el = root.current
    const r = pending.current
    if (!el || !r) return
    const a = blockOf(r.startContainer)
    const b = blockOf(r.endContainer)
    if (!a || !b || !el.contains(a) || !el.contains(b)) return
    const texts = (blk: Element) => { const w = document.createTreeWalker(blk, NodeFilter.SHOW_TEXT, { acceptNode: (n) => (n as Text).data.trim() ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_SKIP }); const out: Text[] = []; while (w.nextNode()) out.push(w.currentNode as Text); return out }
    const first = texts(a)[0]
    const bt = texts(b)
    const lastText = bt[bt.length - 1]
    if (!first || !lastText) return
    const x = document.createRange()
    x.setStart(first, first.data.length - first.data.trimStart().length)
    x.setEnd(lastText, lastText.data.trimEnd().length)
    return flat(x.toString()) === flat(r.toString()) ? undefined : x
  }
  const wholeParagraph = paragraphRange()

  return (
    <>
      {bar && !sheet && (
        <div className="sel-bar fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom)+12px)] z-30 mx-auto flex max-w-md overflow-hidden rounded-2xl shadow-lg">
          <button onPointerDown={(e) => e.preventDefault()} onClick={act((t) => {
            if (!aiReady()) { onNeedSettings(); return }
            setSheet({ target: t, run: true })
          })}>解释</button>
          <button onPointerDown={(e) => e.preventDefault()} onClick={act((t) => void editMarks(url, (s) => {
            if (highlighted) for (const id of t.covering) delete s[id]
            else s[t.id] ??= t.mark
          }))}>{highlighted ? '取消高亮' : '高亮'}</button>
          {wholeParagraph && <button onPointerDown={(e) => e.preventDefault()} onClick={() => {
            const el = root.current
            if (!el) return
            pending.current = wholeParagraph
            drawSelection(wholeParagraph)
            const t = targetFor(el, wholeParagraph, painted.current, marksFor(url))
            if (t) setBar(t)
          }}>整段</button>}
          {/* 笔记 is in the explanation sheet (write after reading); a selection on a mark can still open it here. */}
          {highlighted && <button onPointerDown={(e) => e.preventDefault()} onClick={act((t) => setSheet({ target: t, note: true }))}>笔记</button>}
          {canShareToAnki() && <button onPointerDown={(e) => e.preventDefault()} onClick={act((t) => void shareToAnki(t.mark.text, title))}>Anki</button>}
          <button onPointerDown={(e) => e.preventDefault()} onClick={act((t) => void navigator.clipboard?.writeText(t.mark.text))}>复制</button>
        </div>
      )}
      {sheet && <Sheet key={sheet.target.id + (sheet.run ? ':run' : '')} url={url} {...sheet} saved={saved}
        onClose={() => setSheet(undefined)} onNeedSettings={() => { setSheet(undefined); onNeedSettings() }}
        onRerun={() => setSheet({ target: sheet.target, run: true })} />}
    </>
  )
}

/** No background here: the recording plays straight from its address (no CORS needed for that). */
const webSound: Sound = {
  phonetics: freePhonetics,
  play: (word, accent) => new Audio(audioUrl(word, accent)).play(),
}

interface SheetProps {
  url: string; target: Target; run?: boolean; note?: boolean; saved: HighlightRecord
  onClose: () => void; onNeedSettings: () => void; onRerun: () => void
}

export function Sheet({ url, target, run, note: startNote, saved, onClose, onNeedSettings, onRerun }: SheetProps) {
  const mark = saved[target.id]
  const [answer, setAnswer] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const [editing, setEditing] = useState(!!startNote)
  const [noteText, setNoteText] = useState(mark?.note ?? '')
  const [thread, setThread] = useState<{ q: string; a: string; saved?: boolean }[]>([])
  const [question, setQuestion] = useState('')
  const abort = useRef<AbortController>()
  useEffect(() => () => abort.current?.abort(), [])

  /** Write onto this passage's mark, creating it (highlighted) when needed. */
  const write = (change: (m: HighlightMark) => void, dropIfEmpty = false) => editMarks(url, (s) => {
    const m = s[target.id] ??= JSON.parse(JSON.stringify(target.mark)) as HighlightMark
    change(m)
    if (dropIfEmpty && !target.exists && !m.note && !m.explain?.length) delete s[target.id]
  })
  const addExplain = (text: string) => write((m) => { m.explain = pushExplain(m.explain, { action: EXPLAIN_LABEL, text, at: new Date().toISOString() }) })

  const stream = async (fn: (onDelta: (c: string) => void, signal: AbortSignal) => Promise<string>, onDone: (full: string) => void, onPart: (s: string) => void) => {
    abort.current?.abort()
    const ctrl = abort.current = new AbortController()
    setBusy(true)
    setError(undefined)
    let acc = ''
    try {
      const full = await fn((c) => { acc += c; onPart(acc) }, ctrl.signal)
      onDone(full)
    } catch (e) {
      if (!(e instanceof DOMException && e.name === 'AbortError')) {
        setError(e instanceof TypeError ? '连接不上模型服务（网络问题，或服务不允许网页直接调用）。' : e instanceof Error ? e.message : String(e))
      }
    } finally {
      if (abort.current === ctrl) setBusy(false)
    }
  }

  const ran = useRef(false)
  useEffect(() => {
    if (!run || ran.current) return
    ran.current = true
    void stream((d, s) => explain(target.mark.text, target.context, d, s), (full) => { setAnswer(''); void addExplain(full) }, setAnswer)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run])

  const explains: ExplainEntry[] = mark?.explain ?? []
  const lastAnswer = explains[explains.length - 1]?.text ?? answer
  const sendQuestion = () => {
    const q = question.trim()
    if (!q || busy) return
    setQuestion('')
    const history: { role: 'user' | 'assistant'; content: string }[] = [
      { role: 'user', content: `关于这段文字：\n${target.mark.text}\n\n上下文：\n${target.context}` },
      ...(lastAnswer ? [{ role: 'assistant' as const, content: lastAnswer }] : []),
      ...thread.flatMap((t) => [{ role: 'user' as const, content: t.q }, { role: 'assistant' as const, content: t.a }]),
      { role: 'user', content: q },
    ]
    const i = thread.length
    setThread((t) => [...t, { q, a: '' }])
    const put = (a: string) => setThread((t) => t.map((x, j) => j === i ? { ...x, a } : x))
    void stream((d, s) => ask(history, d, s), put, put)
  }

  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/30" onClick={onClose}>
      <div className="sheet mx-auto flex max-h-[80vh] w-full max-w-2xl flex-col rounded-t-2xl shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center gap-2 border-b px-4 py-3" style={{ borderColor: 'var(--line)' }}>
          <p className="muted line-clamp-2 flex-1 border-l-4 border-yellow-400 pl-2 text-sm">{target.mark.text}</p>
          <button onClick={onClose} className="muted px-2 text-xl leading-none" aria-label="关闭">×</button>
        </div>
        <div className="flex-1 overflow-y-auto px-4 py-3 text-[15px]">
          {editing ? (
            <div className="mb-4">
              <textarea autoFocus value={noteText} maxLength={NOTE_MAX} onChange={(e) => setNoteText(e.target.value)} rows={4} placeholder="写笔记…"
                className="w-full rounded-xl border p-3 text-[16px] outline-none" style={{ borderColor: 'var(--line)', background: 'var(--panel)', color: 'var(--fg)' }} />
              <div className="mt-2 flex justify-end gap-2 text-sm">
                <button className="chip rounded-lg px-3 py-1.5" onClick={() => { setEditing(false); setNoteText(mark?.note ?? '') }}>取消</button>
                <button className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white" onClick={() => {
                  const v = noteText.trim()
                  void write((m) => { if (v) m.note = v; else delete m.note })
                  setEditing(false)
                }}>保存笔记</button>
              </div>
            </div>
          ) : mark?.note ? (
            <div className="mb-4 rounded-xl p-3" style={{ background: 'var(--panel)' }}>
              <div className="muted mb-1 text-xs">笔记</div>
              <p className="whitespace-pre-wrap">{mark.note}</p>
            </div>
          ) : null}

          <style>{PRONUNCIATION_CSS}</style>
          <Pronunciation text={target.mark.text} sound={webSound} />
          {explains.map((e, i) => (
            <div key={i} className="mb-4">
              <div className="muted mb-1 flex items-center text-xs">
                <span className="flex-1">{e.action} · 已保存 {new Date(e.at).toLocaleDateString('zh-CN')}</span>
                <button className="px-1" onClick={() => void editMarks(url, (s) => {
                  const m = s[target.id]
                  if (!m) return
                  const left = dropExplain(m.explain, i)
                  if (left) m.explain = left; else delete m.explain
                })}>清除</button>
              </div>
              <Markdown text={e.text} />
            </div>
          ))}
          {answer && <div className="mb-4"><Markdown text={answer} /></div>}
          {busy && !answer && !thread.length && <p className="muted mb-4 text-sm">正在生成…</p>}

          {thread.map((t, i) => (
            <div key={i} className="mb-4">
              <p className="mb-1 font-medium">{t.q}</p>
              {t.a && <Markdown text={t.a} />}
              {t.a && !(busy && i === thread.length - 1) && (
                <button className="muted mt-1 text-xs" disabled={t.saved} onClick={() => {
                  void addExplain(`**${t.q}**\n\n${t.a}`)
                  setThread((th) => th.map((x, j) => j === i ? { ...x, saved: true } : x))
                }}>{t.saved ? '已保存' : '保存'}</button>
              )}
            </div>
          ))}
          {error && <p className="mb-4 text-sm text-red-600">{error}</p>}
        </div>

        {(explains.length > 0 || thread.length > 0) && aiReady() && (
          <form className="flex gap-2 border-t px-4 py-2" style={{ borderColor: 'var(--line)' }} onSubmit={(e) => { e.preventDefault(); sendQuestion() }}>
            <input value={question} onChange={(e) => setQuestion(e.target.value)} placeholder="继续追问…" enterKeyHint="send"
              className="flex-1 rounded-xl px-3 py-2 text-[16px] outline-none" style={{ background: 'var(--panel)', color: 'var(--fg)' }} />
            <button className="text-sm text-[var(--link)]" disabled={busy || !question.trim()}>发送</button>
          </form>
        )}
        <div className="flex gap-1 border-t px-2 pb-[calc(env(safe-area-inset-bottom)+8px)] pt-2 text-sm" style={{ borderColor: 'var(--line)' }}>
          {busy ? <button className="flex-1 py-2" onClick={() => abort.current?.abort()}>■ 停止</button> : (
            <button className="flex-1 py-2" onClick={() => aiReady() ? onRerun() : onNeedSettings()}>{explains.length ? '重新生成' : '解释'}</button>
          )}
          {!editing && <button className="flex-1 py-2" onClick={() => setEditing(true)}>{mark?.note ? '改笔记' : '笔记'}</button>}
          {mark ? (
            <button className="flex-1 py-2 text-red-600" onClick={() => { void editMarks(url, (s) => { delete s[target.id] }); onClose() }}>取消高亮</button>
          ) : (
            <button className="flex-1 py-2" onClick={() => void write(() => {})}>高亮</button>
          )}
          <button className="flex-1 py-2" onClick={() => void navigator.clipboard?.writeText(target.mark.text)}>复制</button>
        </div>
      </div>
    </div>
  )
}

/** 「本页高亮」: every mark on this article, tap to jump to it. */
export function MarksList({ root, url, onClose }: { root: RefObject<HTMLElement | null>; url: string; onClose: () => void }) {
  const [saved, setSaved] = useState<HighlightRecord>(() => marksFor(url))
  useEffect(() => onMarks(() => setSaved(marksFor(url))), [url])
  const items = useMemo(() => {
    const index = root.current && new TextIndex(root.current)
    return Object.entries(saved).map(([id, m]) => {
      const r = index ? index.find(m.text, m.prefix) : null
      return { id, m, r, top: r?.getBoundingClientRect().top ?? Infinity }
    }).sort((a, b) => a.top - b.top)
  }, [saved, root])
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/30" onClick={onClose}>
      <div className="sheet mx-auto flex max-h-[75vh] w-full max-w-2xl flex-col rounded-t-2xl shadow-xl" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-center border-b px-4 py-3" style={{ borderColor: 'var(--line)' }}>
          <h2 className="flex-1 font-semibold">本页高亮 {items.length}</h2>
          <button onClick={onClose} className="muted px-2 text-xl leading-none" aria-label="关闭">×</button>
        </div>
        <ul className="flex-1 overflow-y-auto pb-[env(safe-area-inset-bottom)]">
          {items.length === 0 && <li className="muted p-8 text-center text-sm">还没有高亮。选中文字后点「高亮」或「解释」。</li>}
          {items.map(({ id, m, r }) => (
            <li key={id}>
              <button disabled={!r} className="block w-full border-b px-4 py-3 text-left disabled:opacity-50" style={{ borderColor: 'var(--line)' }}
                onClick={() => { onClose(); r?.startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: 'smooth' }) }}>
                <p className="line-clamp-3 border-l-4 border-yellow-400 pl-2 text-[15px]">{m.text}</p>
                {m.note && <p className="muted mt-1 line-clamp-2 text-sm">📝 {m.note}</p>}
                {!!m.explain?.length && <p className="muted mt-1 line-clamp-2 text-sm">💬 {m.explain[m.explain.length - 1].text.replace(/[#*`>]/g, '').slice(0, 120)}</p>}
                {!r && <p className="muted mt-1 text-xs">在这份正文里找不到这段文字</p>}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
