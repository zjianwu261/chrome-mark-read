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
  // Deleting and typing next to a space makes it a fixed one.
  for (const t of texts(doc.body)) if (t.data.includes('\u00a0') && !t.parentElement?.closest('pre')) t.data = t.data.replace(/(^|\S)\u00a0(?=\S|$)/g, '$1 ')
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

const texts = (root: Node) => {
  const it = document.createTreeWalker(root, NodeFilter.SHOW_TEXT)
  const out: Text[] = []
  while (it.nextNode()) out.push(it.currentNode as Text)
  return out
}
const solid = (s: string) => s.replace(/\s+/g, '').length
/** The stretch of text a range covers, counted in characters that aren't blank: stays true whatever tags change around them. */
function measure(root: HTMLElement, r: Range): [number, number] {
  const upTo = (node: Node, offset: number) => {
    const x = document.createRange()
    x.setStart(root, 0)
    x.setEnd(node, offset)
    return solid(x.toString())
  }
  return [upTo(r.startContainer, r.startOffset), upTo(r.endContainer, r.endOffset)]
}
function rangeOf(root: HTMLElement, [from, to]: [number, number]): Range {
  const r = document.createRange()
  let n = 0
  for (const t of texts(root)) for (let i = 0; i < t.length; i++) {
    if (/\s/.test(t.data[i])) continue
    if (n === from) r.setStart(t, i)
    if (++n === to) { r.setEnd(t, i + 1); return r }
  }
  return r
}

/**
 * Plain paragraphs from what is selected (just the cursor: from the paragraph it is in): no bold, italics, code…,
 * and headings, quotes and code blocks become ordinary text. Links, lists, tables and pictures stay.
 * Done with editing commands only, so that it can be undone (see undo).
 */
export function clearFormat(root: HTMLElement): boolean {
  const before = root.innerHTML
  let steps = 0
  const count = () => { steps++ }
  root.addEventListener('input', count)
  try { return plain(root) } finally {
    root.removeEventListener('input', count)
    cleared = { before, after: root.innerHTML, steps }
  }
}
/** The last 去格式: several editing commands, but one thing to undo. */
let cleared: { before: string; after: string; steps: number } | undefined
export function undo(root: HTMLElement) {
  const c = cleared
  cleared = undefined
  if (!c || root.innerHTML !== c.after) { document.execCommand('undo'); return }
  for (let i = 0; i < c.steps && root.innerHTML !== c.before; i++) document.execCommand('undo')
}

function plain(root: HTMLElement): boolean {
  const sel = getSelection()
  if (!sel?.rangeCount || !root.contains(sel.getRangeAt(0).commonAncestorContainer)) return false
  let r = sel.getRangeAt(0)
  if (r.collapsed) {
    const block = blockAt(r.startContainer, root)
    r = document.createRange()
    r.selectNodeContents(block)
  }
  const span = measure(root, r)
  if (span[0] === span[1]) return false
  const select = (x: Range) => { sel.removeAllRanges(); sel.addRange(x) }
  const at = (el: Element) => { const x = document.createRange(); x.selectNodeContents(el); return measure(root, x) }
  /** Run `change` on each of these elements in the stretch; one it has no effect on is left as it is. */
  const each = (css: string, change: (el: HTMLElement, at: [number, number]) => void) => {
    const tried = new Set<string>()
    for (;;) {
      const now = rangeOf(root, span) // (measuring every heading of a whole book would take seconds)
      const next = [...root.querySelectorAll<HTMLElement>(css)].filter((el) => now.intersectsNode(el)).map((el) => ({ el, pos: at(el) }))
        .find(({ el, pos }) => pos[1] > pos[0] && pos[0] < span[1] && pos[1] > span[0] && !tried.has(el.tagName + pos))
      if (!next) return
      tried.add(next.el.tagName + next.pos)
      change(next.el, next.pos)
    }
  }
  each('h1,h2,h3,h4,h5,h6,pre', (_el, pos) => { select(rangeOf(root, pos)); document.execCommand('formatBlock', false, 'p') })
  each('blockquote', (el, pos) => {
    if (el.querySelector('li,table')) return // it would take the list apart instead
    select(rangeOf(root, pos))
    document.execCommand('outdent')
    if (!sel.anchorNode?.parentElement?.closest('p,li,h1,h2,h3,h4,h5,h6,pre,td')) document.execCommand('formatBlock', false, 'p')
  })
  select(rangeOf(root, span))
  document.execCommand('removeFormat')
  // The command doesn't know these (struck out, marked with a colour): taken out and put back without the tag.
  each('mark,del', (el, pos) => {
    const html = el.innerHTML
    select(rangeOf(root, pos))
    document.execCommand('delete')
    document.execCommand('insertHTML', false, html)
  })
  select(rangeOf(root, span))
  return true
}

const MAX_IMAGE_DIM = 1600
const SMALL_IMAGE_BYTES = 200 * 1024
const MAX_IMAGE_BYTES = 8 * 1024 * 1024
const IMAGE_EXT = /\.(?:png|jpe?g|gif|webp|bmp|avif|heic|svg)$/i

const isImageFile = (f: Blob): boolean =>
  f.type.startsWith('image/') || (f instanceof File && !f.type && IMAGE_EXT.test(f.name))

function readAsDataUrl(file: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader()
    r.onload = () => typeof r.result === 'string' ? resolve(r.result) : reject(new Error('无法读取图片'))
    r.onerror = () => reject(new Error('无法读取图片'))
    r.readAsDataURL(file)
  })
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image()
    img.onload = () => resolve(img)
    img.onerror = () => reject(new Error('图片格式不支持或已损坏'))
    img.src = src
  })
}

/** Read and (when large) resize/compress an image file into a data: URL ready to embed in the note HTML. */
export async function fileToImageDataUrl(file: Blob): Promise<string> {
  if (file.type === 'image/gif') {
    if (file.size > MAX_IMAGE_BYTES) throw new Error('GIF 图片超过 8 MB，无法插入')
    return readAsDataUrl(file)
  }
  const raw = await readAsDataUrl(file)
  const img = await loadImage(raw)
  const w = img.naturalWidth
  const h = img.naturalHeight
  if (!w || !h) throw new Error('图片格式不支持或已损坏')
  const isSvg = file.type === 'image/svg+xml' || raw.startsWith('data:image/svg+xml')
  const needsResize = w > MAX_IMAGE_DIM || h > MAX_IMAGE_DIM
  if (!isSvg && !needsResize && file.size <= SMALL_IMAGE_BYTES) return raw
  const scale = needsResize ? Math.min(MAX_IMAGE_DIM / w, MAX_IMAGE_DIM / h) : 1
  const cw = Math.max(1, Math.round(w * scale))
  const ch = Math.max(1, Math.round(h * scale))
  const canvas = document.createElement('canvas')
  canvas.width = cw
  canvas.height = ch
  const ctx = canvas.getContext('2d')
  if (!ctx) return raw
  ctx.drawImage(img, 0, 0, cw, ch)
  let out = canvas.toDataURL('image/webp', 0.85)
  if (!out.startsWith('data:image/webp')) out = canvas.toDataURL('image/jpeg', 0.85)
  if (!isSvg && !needsResize && raw.length < out.length) out = raw
  if (out.length > Math.ceil(MAX_IMAGE_BYTES * 1.4)) throw new Error('图片太大（超过 8 MB），无法插入')
  return out
}

function clipboardImages(dt: DataTransfer | null): Blob[] {
  if (!dt) return []
  const out: Blob[] = []
  for (const it of [...(dt.items ?? [])]) {
    if (it.kind === 'file' && it.type.startsWith('image/')) {
      const f = it.getAsFile()
      if (f) out.push(f)
    }
  }
  if (!out.length) {
    for (const f of [...(dt.files ?? [])]) if (isImageFile(f)) out.push(f)
  }
  return out
}

function caretAtPoint(x: number, y: number, root: HTMLElement): Range | undefined {
  const doc = document as Document & {
    caretRangeFromPoint?: (x: number, y: number) => Range | null
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null
  }
  let r: Range | undefined
  if (typeof doc.caretRangeFromPoint === 'function') {
    r = doc.caretRangeFromPoint(x, y) ?? undefined
  } else if (typeof doc.caretPositionFromPoint === 'function') {
    const pos = doc.caretPositionFromPoint(x, y)
    if (pos) {
      r = document.createRange()
      r.setStart(pos.offsetNode, pos.offset)
      r.collapse(true)
    }
  }
  return r && root.contains(r.commonAncestorContainer) ? r : undefined
}

/** Insert image files at the caret (or saved range / end of `root`). Dispatches `input` so callers mark dirty. */
export async function insertImageFiles(root: HTMLElement, files: Iterable<Blob>, opts?: {
  range?: Range; onChange?: () => void; onError?: (msg: string) => void
}): Promise<number> {
  const imgs = [...files].filter(isImageFile)
  if (!imgs.length) return 0
  const urls: string[] = []
  for (const f of imgs) {
    try { urls.push(await fileToImageDataUrl(f)) } catch (e) { opts?.onError?.(e instanceof Error ? e.message : String(e)) }
  }
  if (!urls.length) return 0
  root.focus({ preventScroll: true })
  const sel = getSelection()
  if (sel) {
    if (opts?.range && root.contains(opts.range.commonAncestorContainer)) {
      sel.removeAllRanges()
      sel.addRange(opts.range)
    } else if (!sel.rangeCount || !root.contains(sel.getRangeAt(0).commonAncestorContainer)) {
      const end = document.createRange()
      end.selectNodeContents(root)
      end.collapse(false)
      sel.removeAllRanges()
      sel.addRange(end)
    }
  }
  const beforeCount = root.querySelectorAll('img').length
  const html = urls.map((u) => `<p><img src="${u}"></p>`).join('') + '<p><br></p>'
  document.execCommand('insertHTML', false, html)
  if (root.querySelectorAll('img').length === beforeCount) {
    for (const u of urls) {
      const p = document.createElement('p')
      const im = document.createElement('img')
      im.src = u
      p.appendChild(im)
      root.appendChild(p)
    }
    const tail = document.createElement('p')
    tail.appendChild(document.createElement('br'))
    root.appendChild(tail)
    const r = document.createRange()
    r.setStart(tail, 0)
    r.collapse(true)
    sel?.removeAllRanges()
    sel?.addRange(r)
  }
  const inserted = root.querySelectorAll('img')
  inserted[inserted.length - 1]?.scrollIntoView({ block: 'nearest' })
  root.dispatchEvent(new Event('input', { bubbles: true }))
  opts?.onChange?.()
  return urls.length
}

/** Keep `data-empty="true"` in sync for CSS placeholders inside contentEditable elements. */
export function syncEmptyAttr(root: HTMLElement, title: HTMLElement) {
  const set = (el: HTMLElement, empty: boolean) => { if (empty) el.setAttribute('data-empty', 'true'); else el.removeAttribute('data-empty') }
  set(title, !title.textContent?.trim())
  set(root, !root.textContent?.trim() && !root.querySelector(MEDIA))
}

/** Typing, pasting (plain text or images), dragging images and clicking in the text while it is edited. `focus: false`: the reader taps where to start (on a phone the keyboard comes up then). Returns the clean-up. */
export function startEditing(root: HTMLElement, title: HTMLElement, onChange: () => void, onSave: () => void, focus = true, onError?: (msg: string) => void): () => void {
  document.execCommand('styleWithCSS', false, 'false')
  document.execCommand('defaultParagraphSeparator', false, 'p')
  const mark = () => { syncEmptyAttr(root, title); onChange() }
  syncEmptyAttr(root, title)
  const paste = (e: ClipboardEvent) => {
    const imgs = clipboardImages(e.clipboardData)
    const text = e.clipboardData?.getData('text/plain') ?? ''
    if (imgs.length && (e.currentTarget === root || !text.trim())) {
      e.preventDefault()
      void insertImageFiles(root, imgs, { onChange: mark, onError })
      return
    }
    // Words only: another page's fonts, boxes and remote pictures stay out.
    e.preventDefault()
    if (text) {
      document.execCommand('insertText', false, e.currentTarget === title ? text.replace(/\s+/g, ' ') : text.replace(/\r/g, '').replace(/\n{2,}/g, '\n'))
      syncEmptyAttr(root, title)
    }
  }
  const dragOver = (e: DragEvent) => {
    if (!e.dataTransfer?.types.includes('Files')) return
    e.preventDefault()
    e.dataTransfer.dropEffect = 'copy'
    root.setAttribute('data-drop-active', 'true')
  }
  const dragLeave = (e: DragEvent) => {
    if (e.relatedTarget == null) root.removeAttribute('data-drop-active')
  }
  const drop = (e: DragEvent) => {
    root.removeAttribute('data-drop-active')
    if (!e.dataTransfer?.types.includes('Files')) return
    e.preventDefault()
    const imgs = [...(e.dataTransfer.files ?? [])].filter(isImageFile)
    if (!imgs.length) return
    const range = caretAtPoint(e.clientX, e.clientY, root)
    void insertImageFiles(root, imgs, { range, onChange: mark, onError })
  }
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
    else if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(root); syncEmptyAttr(root, title) }
    else if (e.key === 'Enter' && e.target === title) { e.preventDefault(); if (!e.isComposing) root.focus() }
  }
  for (const el of [root, title]) { el.addEventListener('input', mark); el.addEventListener('paste', paste) }
  document.addEventListener('dragover', dragOver)
  document.addEventListener('dragleave', dragLeave)
  document.addEventListener('drop', drop)
  root.addEventListener('click', click)
  document.addEventListener('keydown', key)
  if (focus) {
    root.focus({ preventScroll: true })
    if (!root.textContent?.trim() && !root.querySelector(MEDIA) && root.firstElementChild?.tagName === 'P') {
      const r = document.createRange()
      r.setStart(root.firstElementChild, 0)
      r.collapse(true)
      getSelection()?.removeAllRanges()
      getSelection()?.addRange(r)
    }
  }
  return () => {
    for (const el of [root, title]) { el.removeEventListener('input', mark); el.removeEventListener('paste', paste); el.removeAttribute('data-empty') }
    root.removeAttribute('data-drop-active')
    document.removeEventListener('dragover', dragOver)
    document.removeEventListener('dragleave', dragLeave)
    document.removeEventListener('drop', drop)
    root.removeEventListener('click', click)
    document.removeEventListener('keydown', key)
  }
}
