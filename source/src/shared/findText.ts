const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA'])

/** Whitespace is ignored so text still matches across differently formatted copies (page vs. reader). */
export const squash = (s: string) => s.replace(/\s+/g, '')

/**
 * The text under `root`, indexed once and searched many times (a book-length article with dozens of
 * highlights). Wrapping or unwrapping parts of the text in elements in between is fine — text nodes are
 * looked up again per search; changing the text itself needs a new index.
 */
export class TextIndex {
  private readonly flat: string
  /** Length without whitespace per text node (dropped when a node is split). */
  private readonly sizes = new WeakMap<Text, { raw: number; size: number }>()

  constructor(private readonly root: Node) {
    this.flat = this.nodes().map((n) => {
      const s = squash(n.data)
      this.sizes.set(n, { raw: n.data.length, size: s.length })
      return s
    }).join('')
  }

  private nodes(): Text[] {
    const doc = this.root.ownerDocument ?? (this.root as Document)
    const walker = doc.createTreeWalker(this.root, NodeFilter.SHOW_TEXT, {
      acceptNode: (n) => SKIP_TAGS.has(n.parentElement?.tagName ?? '') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
    })
    const out: Text[] = []
    for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) out.push(n)
    return out
  }

  private sizeOf(n: Text): number {
    const known = this.sizes.get(n)
    if (known?.raw === n.data.length) return known.size
    const size = squash(n.data).length
    this.sizes.set(n, { raw: n.data.length, size })
    return size
  }

  /**
   * Locate `text`. When it occurs more than once, the occurrence whose preceding text best
   * matches `prefix` wins.
   */
  find(text: string, prefix = ''): Range | null {
    const target = squash(text)
    if (!target) return null
    const { flat } = this
    const before = squash(prefix).slice(-40)
    let best = -1
    let bestScore = -1
    for (let at = flat.indexOf(target); at >= 0; at = flat.indexOf(target, at + 1)) {
      let score = 0
      while (score < before.length && flat[at - 1 - score] === before[before.length - 1 - score]) score++
      if (score > bestScore) { best = at; bestScore = score }
      if (score === before.length) break
    }
    if (best < 0) return null
    return this.rangeOf(best, best + target.length - 1)
  }

  /** Range over the characters `first`…`last` (positions in the text without whitespace). */
  private rangeOf(first: number, last: number): Range | null {
    const range = (this.root.ownerDocument ?? (this.root as Document)).createRange()
    let at = 0
    let started = false
    for (const n of this.nodes()) {
      const size = this.sizeOf(n)
      if (!started && first < at + size) { range.setStart(n, nthChar(n.data, first - at)); started = true }
      if (last < at + size) { range.setEnd(n, nthChar(n.data, last - at) + 1); return range }
      at += size
    }
    return null
  }
}

/** Offset of the k-th non-whitespace character. */
function nthChar(data: string, k: number): number {
  for (let i = 0; i < data.length; i++) if (!/\s/.test(data[i]) && k-- === 0) return i
  return data.length
}

/** One-off search; use a TextIndex for several in the same text. */
export const findTextRange = (root: Node, text: string, prefix = ''): Range | null => new TextIndex(root).find(text, prefix)
