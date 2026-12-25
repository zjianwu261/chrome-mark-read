import { useEffect, useRef, useState, type MutableRefObject } from 'react'

/**
 * 水墨屏模式 for articles: no drag-scrolling (it smears on e-ink); the text moves a whole screen at a time.
 * Tap the right two thirds / swipe left or up / PageDown, →, ↓, space, volume-down: next page; the left third /
 * the opposite: previous.
 *
 * `article` = what is on screen (paging starts over when it changes); `layout` = anything that moves the lines
 * (text size, font, width, margin). Returns the page counter, where to cover a line cut by the bottom edge, and
 * the function that turns the page (for the dock's arrows).
 */
export function useEinkPaging(eink: boolean, article: unknown, layout: string): {
  pageInfo?: string; pageMask?: number; turnRef: MutableRefObject<((dir: 1 | -1) => void) | undefined>
} {
  const [pageInfo, setPageInfo] = useState<string>()
  const [pageMask, setPageMask] = useState<number>()
  const turnRef = useRef<(dir: 1 | -1) => void>()
  useEffect(() => {
    if (!eink || !article) { setPageInfo(undefined); setPageMask(undefined); return }
    const root = document.documentElement
    root.style.overflow = 'hidden'
    // No browser gestures at all (scroll, pull-to-refresh, its own long-press selection): they can cancel the touch
    // mid-way, which ends a drag-selection after the first word. Pages turn by our taps / swipes / keys.
    // (Only the text area: the explanation sheet and lists must still scroll.)
    const textArea = document.querySelector<HTMLElement>('.reader > main')
    if (textArea) textArea.style.touchAction = 'none'
    const view = () => ({
      top: document.querySelector('.reader > header')?.getBoundingClientRect().bottom ?? 0,
      bottom: document.querySelector('.reader .dock')?.getBoundingClientRect().top ?? innerHeight,
    })
    /** Top of the text line (or picture) the horizontal line y cuts through, if any. */
    const cutAt = (y: number): number | undefined => {
      const art = document.querySelector<HTMLElement>('.reader-article')
      if (!art) return
      const box = art.getBoundingClientRect()
      // Caret lookup finds nothing in text that can't be selected (the touch reader turns selection off).
      const prev = art.style.userSelect
      art.style.userSelect = art.style.webkitUserSelect = 'text'
      let best: number | undefined
      try {
        for (const x of [box.left + 6, box.left + box.width * 0.33, box.left + box.width * 0.66, box.right - 6]) {
          const el = document.elementFromPoint(x, y)
          if (!el || !art.contains(el)) continue
          const media = el.closest('img, video, svg, figure, iframe')
          if (media) { const r = media.getBoundingClientRect(); if (r.top < y && r.bottom > y) best = Math.min(best ?? r.top, r.top); continue }
          const doc = document as Document & { caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null }
          const pos = doc.caretPositionFromPoint?.(x, y)
          const cr = pos ? undefined : document.caretRangeFromPoint?.(x, y)
          const node = pos?.offsetNode ?? cr?.startContainer
          const off = pos?.offset ?? cr?.startOffset ?? 0
          if (!node || node.nodeType !== Node.TEXT_NODE || !node.textContent) continue
          const r = document.createRange()
          const i = Math.min(off, node.textContent.length - 1)
          r.setStart(node, i); r.setEnd(node, i + 1)
          const g = r.getClientRects()[0]
          if (!g) continue
          const lh = parseFloat(getComputedStyle(node.parentElement!).lineHeight) || g.height * 1.6
          const pad = Math.max(0, (lh - g.height) / 2)
          if (g.top - pad < y && g.bottom + pad > y) best = Math.min(best ?? g.top - pad, g.top - pad)
        }
      } finally {
        art.style.userSelect = art.style.webkitUserSelect = prev
      }
      return best
    }
    // Pages end on a whole line: the line cut by the bottom edge starts the next page, and is covered here.
    const info = () => {
      const { top, bottom } = view()
      const h = bottom - top
      const max = root.scrollHeight - innerHeight
      setPageInfo(max > 0 ? `${Math.min(Math.ceil(max / h), Math.round(scrollY / h)) + 1} / ${Math.ceil(max / h) + 1}` : undefined)
      const cut = scrollY < max - 1 ? cutAt(bottom - 1) : undefined
      setPageMask(cut != null && cut > top + 40 ? Math.floor(cut) : undefined)
    }
    const starts: number[] = [] // where earlier pages began, so 上一页 lands exactly there
    const turn = (dir: 1 | -1) => {
      const { top, bottom } = view()
      const h = bottom - top
      if (dir > 0) {
        if (scrollY >= root.scrollHeight - innerHeight - 1) return
        const cut = cutAt(bottom - 1)
        starts.push(scrollY)
        scrollTo(0, scrollY + Math.floor(cut != null && cut > top + 40 ? cut - top : h))
      } else {
        const back = starts.pop()
        if (back != null && back < scrollY && scrollY - back <= h + 1) scrollTo(0, back)
        else {
          starts.length = 0
          scrollTo(0, Math.max(0, scrollY - h))
          const cut = cutAt(top + 1) // a line cut at the top: show it whole
          if (cut != null && cut < top && scrollY > 0) scrollTo(0, Math.max(0, scrollY - Math.ceil(top - cut)))
        }
      }
      info()
    }
    turnRef.current = turn // the big ‹ › buttons
    const busy = () => !!document.querySelector('.reader .sel-bar, .reader .sheet, .reader [role="dialog"]')
    const skip = (t: EventTarget | null) => t instanceof Element && !!t.closest('a, button, input, textarea, select, label, mark, pre, table, [data-rate], header, nav, .sel-bar, .sheet, [role="dialog"]')
    let x0 = 0, y0 = 0, t0 = 0, blocked = false, moved = false
    const ts = (e: TouchEvent) => {
      const t = e.touches[0]
      x0 = t.clientX; y0 = t.clientY; t0 = Date.now(); moved = false
      blocked = e.touches.length > 1 || busy() || skip(e.target)
    }
    const tm = (e: TouchEvent) => {
      if (e.touches.length > 1) { blocked = true; return }
      const t = e.touches[0]
      if (Math.hypot(t.clientX - x0, t.clientY - y0) > 10) moved = true
      if (!(e.target instanceof Element && e.target.closest('.sheet, [role="dialog"], pre, table'))) e.preventDefault()
    }
    const te = (e: TouchEvent) => {
      if (blocked || !moved || Date.now() - t0 > 500) return // a long press is selecting text, not turning pages
      const t = e.changedTouches[0]
      const dx = t.clientX - x0, dy = t.clientY - y0
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 40) return
      turn((Math.abs(dx) > Math.abs(dy) ? dx : dy) < 0 ? 1 : -1)
    }
    let down = 0, downBusy = false
    const pd = (e: PointerEvent) => { down = Date.now(); downBusy = busy() || e.pointerType === 'mouse' && !!getSelection()?.toString() }
    const click = (e: MouseEvent) => {
      if (downBusy || busy() || Date.now() - down > 400 || skip(e.target) || getSelection()?.toString()) return
      turn(e.clientX < innerWidth / 3 ? -1 : 1)
    }
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest('input, textarea, select') || busy()) return
      const next = ['PageDown', 'ArrowDown', 'ArrowRight', ' ', 'AudioVolumeDown', 'VolumeDown'].includes(e.key)
      const prev = ['PageUp', 'ArrowUp', 'ArrowLeft', 'AudioVolumeUp', 'VolumeUp'].includes(e.key)
      if (!next && !prev) return
      e.preventDefault()
      turn(next ? 1 : -1)
    }
    document.addEventListener('touchstart', ts, { passive: true })
    document.addEventListener('touchmove', tm, { passive: false })
    document.addEventListener('touchend', te)
    addEventListener('pointerdown', pd, true) // window capture: before the selection's own tap-away handler clears it
    document.addEventListener('click', click)
    addEventListener('keydown', key)
    addEventListener('scroll', info, { passive: true })
    const onResize = () => { starts.length = 0; info() }
    addEventListener('resize', onResize)
    requestAnimationFrame(info)
    return () => {
      root.style.overflow = ''
      turnRef.current = undefined
      if (textArea) textArea.style.touchAction = ''
      document.removeEventListener('touchstart', ts); document.removeEventListener('touchmove', tm); document.removeEventListener('touchend', te)
      removeEventListener('pointerdown', pd, true); document.removeEventListener('click', click)
      removeEventListener('keydown', key); removeEventListener('scroll', info); removeEventListener('resize', onResize)
    }
  }, [eink, article])
  // The lines moved: re-cut the page.
  useEffect(() => { if (eink) requestAnimationFrame(() => dispatchEvent(new Event('resize'))) }, [eink, layout])
  return { pageInfo, pageMask, turnRef }
}
