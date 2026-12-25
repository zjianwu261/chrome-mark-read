/** The end of `range` farther from (x, y), as a collapsed range: it stays put while the finger moves the nearer end. */
export function fixedEnd(range: Range, x: number, y: number): Range {
  const rects = Array.from(range.getClientRects()).filter((r) => r.width > 0.5)
  const a = rects[0], b = rects[rects.length - 1]
  const keepStart = !a || !b || Math.hypot(x - b.right, y - (b.top + b.bottom) / 2) <= Math.hypot(x - a.left, y - (a.top + a.bottom) / 2)
  const r = range.cloneRange()
  r.collapse(keepStart)
  return r
}
