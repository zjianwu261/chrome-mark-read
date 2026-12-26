import { sanitize } from '../shared/sanitize'

/** What 「删整段」 takes away as one piece. */
const BLOCK = 'p,li,h1,h2,h3,h4,h5,h6,blockquote,pre,figure,table,dl,hr,img,video'
const MEDIA = 'img,video,audio,picture,table,hr'

function blockAt(node: Node, root: Element): Node {
  const el = node instanceof Element ? node : node.parentElement
  if (!el || el === root) return node
  const hit = el.closest(BLOCK)
  if (hit && root.contains(hit) && hit !== root) return hit.matches(MEDIA) ? hit.closest('figure') ?? hit : hit
  // Text straight in a <div>: that box, unless it holds other paragraphs (then only the text).
  return el.querySelector(BLOCK) ? node : el
}

/** Remove the paragraphs (pictures, list items…) the selection or the cursor is in. Can be undone with Ctrl+Z. */
export function removeBlocks(root: HTMLElement): boolean {
  const sel = getSelection()
  if (!sel?.rangeCount) return false
  const r = sel.getRangeAt(0)
  if (!root.contains(r.commonAncestorContainer) || r.commonAncestorContainer === root && r.collapsed) return false
  // A selected picture is the node between the two ends.
  const start = r.startContainer.childNodes[r.startOffset] ?? r.startContainer
  const first = blockAt(start, root)
  let last = r.collapsed ? first : blockAt(r.endContainer.childNodes[r.endOffset - 1] ?? r.endContainer, root)
  if (last !== first && last instanceof Element) {
    // A triple click ends at the very start of the next paragraph: that one stays.
    const into = document.createRange()
    into.setStart(last, 0)
    if (into.comparePoint(r.endContainer, r.endOffset) >= 0) into.setEnd(r.endContainer, r.endOffset)
    if (!into.toString().trim() && !into.cloneContents().querySelector(MEDIA) && !last.matches(MEDIA)) {
      const all = [...root.querySelectorAll(BLOCK)]
      const prev = all[all.indexOf(last) - 1]
      last = prev && first.compareDocumentPosition(prev) & Node.DOCUMENT_POSITION_FOLLOWING ? prev : first
    }
  }
  const range = document.createRange()
  range.setStartBefore(first)
  range.setEndAfter(last)
  if (range.collapsed || root === first) return false
  sel.removeAllRanges()
  sel.addRange(range)
  return document.execCommand('delete')
}

/** The edited text as saved: inert markup only, without what the browser's editing leaves behind (styles, empty paragraphs). */
export function editedHtml(root: HTMLElement): string {
  const doc = new DOMParser().parseFromString(sanitize(root.innerHTML), 'text/html')
  for (const el of doc.body.querySelectorAll('span,font')) if (!el.id && !el.getAttribute('lang')) el.replaceWith(...el.childNodes)
  // Inside out: a list or figure whose parts are all gone goes too. Book anchors (ids) stay.
  for (const el of [...doc.body.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,blockquote,figcaption,figure,ul,ol,a,b,i,strong,em')].reverse()) {
    if (!el.textContent?.trim() && !el.id && !el.querySelector(MEDIA + ',[id]')) {
      // (A lone space between two words may sit in its own tag.)
      if (el.textContent && /^(A|B|I|STRONG|EM)$/.test(el.tagName)) el.replaceWith(el.textContent)
      else el.remove()
    }
  }
  doc.body.normalize()
  return doc.body.innerHTML.trim()
}
export const isEmptyHtml = (html: string) => {
  const b = new DOMParser().parseFromString(html, 'text/html').body
  return !b.textContent?.trim() && !b.querySelector(MEDIA)
}

/** Heading ↔ paragraph, quote ↔ paragraph, for the paragraph(s) selected. */
export function toggleBlock(tag: 'h2' | 'blockquote') {
  const node = getSelection()?.anchorNode
  const el = node instanceof Element ? node : node?.parentElement
  if (tag === 'blockquote' && el?.closest('blockquote')) {
    document.execCommand('outdent')
    // A quote without paragraphs of its own leaves bare text behind.
    const now = getSelection()?.anchorNode
    if (!(now instanceof Element ? now : now?.parentElement)?.closest('p,li,h1,h2,h3,h4,h5,h6,pre,td')) document.execCommand('formatBlock', false, 'p')
  }
  else document.execCommand('formatBlock', false, tag === 'h2' && el?.closest('h1,h2,h3,h4,h5,h6') ? 'p' : tag)
}

/** Typing, pasting and clicking in the text while it is edited. Returns the clean-up. */
export function startEditing(root: HTMLElement, title: HTMLElement, onChange: () => void, onSave: () => void): () => void {
  document.execCommand('styleWithCSS', false, 'false')
  document.execCommand('defaultParagraphSeparator', false, 'p')
  const paste = (e: ClipboardEvent) => {
    // Words only: another page's fonts, boxes and remote pictures stay out.
    e.preventDefault()
    const text = e.clipboardData?.getData('text/plain') ?? ''
    if (text) document.execCommand('insertText', false, e.currentTarget === title ? text.replace(/\s+/g, ' ') : text.replace(/\r/g, '').replace(/\n{2,}/g, '\n'))
  }
  const drop = (e: DragEvent) => { if (e.dataTransfer?.types.includes('Files')) e.preventDefault() }
  const click = (e: MouseEvent) => {
    const img = (e.target as Element).closest('img,video')
    if (!img) return
    const r = document.createRange()
    r.selectNode(img)
    getSelection()?.removeAllRanges()
    getSelection()?.addRange(r)
  }
  const key = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && !e.altKey && e.key.toLowerCase() === 's') { e.preventDefault(); onSave() }
    else if (e.key === 'Enter' && e.target === title) { e.preventDefault(); if (!e.isComposing) root.focus() }
  }
  for (const el of [root, title]) { el.addEventListener('input', onChange); el.addEventListener('paste', paste) }
  root.addEventListener('drop', drop)
  root.addEventListener('click', click)
  document.addEventListener('keydown', key)
  root.focus({ preventScroll: true })
  return () => {
    for (const el of [root, title]) { el.removeEventListener('input', onChange); el.removeEventListener('paste', paste) }
    root.removeEventListener('drop', drop)
    root.removeEventListener('click', click)
    document.removeEventListener('keydown', key)
  }
}
