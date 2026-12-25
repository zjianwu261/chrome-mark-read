/** The end of `range` farther from (x, y), as a collapsed range: it stays put while the finger moves the nearer end. */
export function fixedEnd(range: Range, x: number, y: number): Range {
  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5)
  const a = rects[0], b = rects[rects.length - 1]
  const keepStart = !a || !b || Math.hypot(x - b.right, y - (b.top + b.bottom) / 2) <= Math.hypot(x - a.left, y - (a.top + a.bottom) / 2)
  const r = range.cloneRange()
  r.collapse(keepStart)
  return r
}

/**
 * The two drag handles of a selection (like Android's): a bar along the first / last line's edge with a knob
 * below it. Only a picture (pointer-events none): a touch near either end moves that end (see fixedEnd).
 * `rects` are the selection's line boxes already in the layer's coordinates.
 */
export function selectionHandles(rects: { left: number; top: number; right: number; bottom: number }[], color: string): HTMLElement[] {
  if (!rects.length) return []
  const a = rects[0], b = rects[rects.length - 1]
  const knob = 14
  const make = (x: number, top: number, bottom: number, side: 'start' | 'end') => {
    const h = document.createElement('div')
    h.className = 'mr-sel-handle'
    h.style.cssText = `position:absolute;left:${x - 1}px;top:${top}px;width:2px;height:${bottom - top}px;background:${color};pointer-events:none`
    const k = document.createElement('div')
    // Knob hangs below the line, off to the outside (left of the start, right of the end).
    k.style.cssText = `position:absolute;top:${bottom - top}px;${side === 'start' ? `right:-1px;border-radius:50% 0 50% 50%` : `left:-1px;border-radius:0 50% 50% 50%`};width:${knob}px;height:${knob}px;background:${color}`
    h.appendChild(k)
    return h
  }
  return [make(a.left, a.top, a.bottom, 'start'), make(b.right, b.top, b.bottom, 'end')]
}

/**
 * 「Anki」 on the phone / e-ink reader: hand the passage to Android's share sheet, where AnkiDroid
 * (「Anki 卡片」) opens its card editor with the text in the first field. iPhone: AnkiMobile takes shares too.
 * Undefined where the browser has no share sheet (the button is hidden then).
 */
export const canShareToAnki = () => typeof navigator !== 'undefined' && typeof navigator.share === 'function'
export async function shareToAnki(text: string, title?: string) {
  try { await navigator.share({ text, ...(title ? { title } : {}) }) } catch { /* cancelled */ }
}
