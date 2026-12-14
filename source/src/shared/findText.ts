const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'TEXTAREA'])

/** Whitespace is ignored so text still matches across differently formatted copies (page vs. reader). */
export const squash = (s: string) => s.replace(/\s+/g, '')

/**
 * Locate `text` inside `root`. When it occurs more than once, the occurrence whose
 * preceding text best matches `prefix` wins.
 */
export function findTextRange(root: Node, text: string, prefix = ''): Range | null {
  const target = squash(text)
  if (!target) return null
  const doc = root.ownerDocument ?? (root as Document)
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => SKIP_TAGS.has(n.parentElement?.tagName ?? '') ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT,
  })
  let flat = ''
  const nodes: Text[] = []
  const offsets: number[] = []
  for (let n = walker.nextNode() as Text | null; n; n = walker.nextNode() as Text | null) {
    const data = n.data
    for (let i = 0; i < data.length; i++) {
      if (/\s/.test(data[i])) continue
      flat += data[i]
      nodes.push(n)
      offsets.push(i)
    }
  }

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

  const last = best + target.length - 1
  const range = doc.createRange()
  range.setStart(nodes[best], offsets[best])
  range.setEnd(nodes[last], offsets[last] + 1)
  return range
}
