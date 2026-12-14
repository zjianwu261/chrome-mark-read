/** Collapsed range at a viewport point (Chrome 128+ caretPositionFromPoint, else the WebKit-style call). */
export function caretAtPoint(x: number, y: number): Range | null {
  const doc = document as Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
    caretRangeFromPoint?: (x: number, y: number) => Range | null
  }
  try {
    const pos = doc.caretPositionFromPoint?.(x, y)
    if (pos) {
      const r = document.createRange()
      r.setStart(pos.offsetNode, pos.offset)
      r.collapse(true)
      return r
    }
    return doc.caretRangeFromPoint?.(x, y) ?? null
  } catch {
    return null
  }
}

/** The painted range (if any) that contains the caret at this point, and the click really landed on its text. */
export function rangeAtPoint<K>(ranges: Iterable<[K, Range]>, x: number, y: number): [K, Range] | undefined {
  const caret = caretAtPoint(x, y)
  if (!caret) return
  for (const [id, r] of ranges) {
    try {
      if (!r.isPointInRange(caret.startContainer, caret.startOffset)) continue
      if (Array.from(r.getClientRects()).some((q) => x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1)) return [id, r]
    } catch { /* detached node */ }
  }
}
