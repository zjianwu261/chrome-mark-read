import type { TocEntry } from './ArticleToc'
import { squash } from './findText'

/**
 * Cutting single articles out of a converted book (or magazine issue) along its 目录.
 *
 * An entry's article runs from its anchor to the next ticked entry, or to where the entry itself ends (the next
 * entry that isn't below it), whichever comes first. So a ticked chapter takes its sections along, unless
 * they are ticked too: then each is an article of its own and the chapter keeps only what comes before them.
 */
export interface Piece { index: number; range: Range }

export interface Pieces {
  /** The entry has text of its own (not just a heading above others). */
  own: boolean[]
  /** Entries below this one. */
  under(i: number): number[]
  /** The articles these ticked entries make, in the book's order; entries without any text make none. */
  cut(picked: ReadonlySet<number>): Piece[]
}

export function bookPieces(root: HTMLElement, entries: TocEntry[]): Pieces {
  // The anchor often sits inside the heading, sometimes behind its words: start at the heading.
  const starts = entries.map((e) => e.el.closest<HTMLElement>('h1, h2, h3, h4, h5, h6') ?? e.el)
  const isAfter = (a: Node, b: Node) => !!(b.compareDocumentPosition(a) & Node.DOCUMENT_POSITION_FOLLOWING)
  // A 目录 may list things out of order: go by where they are.
  const order = entries.map((_, i) => i).sort((a, b) => starts[a] === starts[b] ? a - b : isAfter(starts[a], starts[b]) ? 1 : -1)
  const rank: number[] = []
  order.forEach((i, r) => { rank[i] = r })
  const lastUnder = entries.map((e, i) => { let k = i; while (k + 1 < entries.length && entries[k + 1].depth > e.depth) k++; return k })
  const isUnder = (j: number, i: number) => j > i && j <= lastUnder[i]
  const rangeTo = (i: number, end?: number) => {
    const r = document.createRange()
    r.setStartBefore(starts[i])
    if (end === undefined) r.setEnd(root, root.childNodes.length)
    else r.setEndBefore(starts[end])
    return r
  }
  const next = (i: number, stop: (j: number) => boolean) => order.slice(rank[i] + 1).find((j) => starts[j] !== starts[i] && stop(j))
  const images = [...root.querySelectorAll('img')]
  const own = entries.map((e, i) => {
    const r = rangeTo(i, next(i, () => true))
    const words = squash(r.toString())
    return (!!words && words !== squash(e.label)) || images.some((img) => r.intersectsNode(img))
  })
  return {
    own,
    under: (i) => entries.map((_, j) => j).slice(i + 1, lastUnder[i] + 1),
    cut(picked) {
      const out: Piece[] = []
      for (const i of order) {
        if (!picked.has(i)) continue
        // Two entries for the same place (a part and its first chapter): one article, under the last one's name.
        if (order.slice(rank[i] + 1).some((j) => starts[j] === starts[i] && picked.has(j))) continue
        const end = next(i, (j) => picked.has(j) || !isUnder(j, i))
        const inside = order.slice(rank[i], end === undefined ? undefined : rank[end])
        if (inside.some((k) => own[k])) out.push({ index: i, range: rangeTo(i, end) })
      }
      return out
    },
  }
}

const isBlank = (n: Node) => n.nodeType !== Node.ELEMENT_NODE ? n.nodeType !== Node.TEXT_NODE || !n.textContent?.trim()
  : (n as Element).tagName === 'HR' || (!n.textContent?.trim() && !(n as Element).matches('img, video, audio') && !(n as Element).querySelector('img, video, audio'))

/** Leftovers of the cut at one end: rules between chapters, halves of wrappers. */
function trim(el: Element, side: 'firstChild' | 'lastChild') {
  for (let at: Node = el; ;) {
    const n = at[side]
    if (!n) return
    if (isBlank(n)) n.remove()
    else if (n.nodeType === Node.ELEMENT_NODE) at = n
    else return
  }
}

/** The article's HTML: without its own title on top (the reader shows it), links to other parts of the book as plain text. */
export function pieceHtml(range: Range, title: string): string {
  // Not in the live document: nothing loads or runs while it is put together.
  const box = new DOMParser().parseFromString('', 'text/html').body
  box.append(box.ownerDocument.importNode(range.cloneContents(), true))
  trim(box, 'firstChild')
  trim(box, 'lastChild')
  let first = box.firstElementChild
  while (first && !first.previousSibling) {
    if (squash(first.textContent ?? '') === squash(title) && !first.querySelector('img')) {
      first.remove()
      trim(box, 'firstChild')
      break
    }
    first = first.firstElementChild
  }
  const ids = new Set([...box.querySelectorAll('[id]')].map((x) => x.id))
  for (const a of box.querySelectorAll('a[href^="#"]')) {
    const id = a.getAttribute('href')!.slice(1)
    let plain = id
    try { plain = decodeURIComponent(id) } catch { /* a bare % in the id */ }
    if (!ids.has(id) && !ids.has(plain)) a.replaceWith(...a.childNodes)
  }
  return box.innerHTML.trim()
}
