interface Point {
  path: number[]
  offset: number
}

interface Mark {
  start: Point
  end: Point
  text: string
  prefix?: string
  note?: string
  explain?: { action: string; text: string; at: string }[]
}

function anchor(node: Node, offset: number): Point | undefined {
  const path: number[] = []
  while (node !== document.body) {
    const parent = node.parentNode
    if (!parent) return
    path.unshift(Array.prototype.indexOf.call(parent.childNodes, node))
    node = parent
  }
  return { path, offset }
}

function resolve(point: Point): Node | undefined {
  return point.path.reduce<Node | undefined>(
    (node, index) => node?.childNodes[index],
    document.body,
  )
}

export function webHighlights() {
  if (typeof Highlight !== 'function' || !CSS.highlights || !document.body) return
  const key = 'web-highlights:' + location.href.split('#')[0]
  const ink = new Highlight()
  CSS.highlights.set('insta-web-mark', ink)
  const noteInk = new Highlight()
  CSS.highlights.set('insta-web-mark-note', noteInk)
  let marks: Record<string, Mark> = {}

  const painted = new Map<string, Range>()

  function paint(saved: Record<string, Mark>) {
    marks = saved
    ink.clear()
    noteInk.clear()
    painted.clear()
    for (const [id, mark] of Object.entries(marks)) {
      let range: Range | null = null
      const start = resolve(mark.start)
      const end = resolve(mark.end)
      if (start && end) {
        try {
          const r = document.createRange()
          r.setStart(start, mark.start.offset)
          r.setEnd(end, mark.end.offset)
          if (r.toString() === mark.text) range = r
        } catch { /* The page changed since this mark was saved. */ }
      }
      // Text-anchored marks (made in the side panel / saved view) and marks whose DOM
      // anchors went stale are located by their text instead.
      range ??= findTextRange(document.body, mark.text, mark.prefix)
      if (range) {
        ink.add(range)
        if (mark.note || mark.explain?.length) noteInk.add(range)
        painted.set(id, range)
      }
    }
  }

  let changed = false
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== 'local' || !changes[key]) return
    changed = true
    paint(changes[key].newValue ?? {})
  }
  chrome.storage.onChanged.addListener(listener)
  void chrome.storage.local.get(key).then((data) => {
    if (!changed) paint(data[key] ?? {})
  }).catch((error) => {
    if (!isContextInvalidated(error)) console.error(error)
  })

  const action = (range: Range) => {
    const start = anchor(range.startContainer, range.startOffset)
    const end = anchor(range.endContainer, range.endOffset)
    if (!start || !end) return
    const mark: Mark = { start, end, text: range.toString() }
    const newId = JSON.stringify([start, end])
    // An existing mark that contains the selection (fully) is the one we act on.
    let existing: string | undefined = Object.prototype.hasOwnProperty.call(marks, newId) ? newId : undefined
    for (const [other, r] of painted) {
      if (existing) break
      if (r.compareBoundaryPoints(Range.START_TO_START, range) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, range) >= 0) existing = other
    }
    // Explanations belong to exactly the selected text: a word picked inside a longer highlight gets its own
    // mark for them (else it would show / save the longer passage's explanation).
    const sameText = (a: string | undefined, b: string) => (a ?? '').replace(/\s+/g, ' ').trim() === b.replace(/\s+/g, ' ').trim()
    const exact = existing && sameText(marks[existing]?.text, mark.text) ? existing : undefined
    const edit = (change: (saved: Record<string, Mark>) => void) =>
      editHighlights(key.slice('web-highlights:'.length), change as unknown as (saved: HighlightRecord) => void)
    return {
      label: existing ? '取消高亮' : '高亮',
      apply: () => edit((saved) => { if (existing) delete saved[existing]; else saved[newId] = mark }),
      note: existing ? marks[existing]?.note : undefined,
      setNote: (text: string) => edit((saved) => {
        const target = (existing && saved[existing]) || (saved[newId] ??= mark)
        if (text) target.note = text
        else delete target.note
        // A highlight is there for its explanations (and note): nothing left -> no highlight.
        if (!target.note && !target.explain?.length) delete saved[existing && saved[existing] ? existing : newId]
      }),
      explains: exact ? marks[exact]?.explain : marks[newId]?.explain,
      addExplain: (entry: { action: string; text: string; at: string }) => edit((saved) => {
        const target = (exact && saved[exact]) || (saved[newId] ??= mark)
        target.explain = pushExplain(target.explain, entry)
      }),
      removeExplain: (match: ExplainMatch) => edit((saved) => {
        const id = exact || newId
        const target = saved[id]
        if (!target) return
        const left = dropExplain(target.explain, match)
        if (left) target.explain = left
        else delete target.explain
        // Highlights go with their explanations: none left (and no note) -> the highlight goes too.
        if (!target.note && !target.explain) delete saved[id]
      }),
    }
  }

  /** The highlight under a plain click, as an action (edit note / remove). */
  const at = (x: number, y: number) => {
    const hit = rangeAtPoint(painted, x, y)
    const act = hit && action(hit[1])
    return act ? { ...act, range: hit[1] } : undefined
  }

  // The reading-mode side panel asks the page to highlight a passage it shows.
  const onMessage = (msg: HighlightTextRequest, _sender: chrome.runtime.MessageSender,
    respond: (res: HighlightTextResponse) => void) => {
    if (msg?.type !== 'HIGHLIGHT_TEXT') return
    const range = findTextRange(document.body, msg.text, msg.prefix)
    const act = range && action(range)
    if (!act) {
      respond({ ok: false, error: '在网页原文里没找到这段文字，请直接在网页上划线高亮。' })
      return
    }
    if (act.label === '取消高亮') {
      respond({ ok: true })
      return
    }
    act.apply().then(() => respond({ ok: true }), (e) => respond({ ok: false, error: String(e) }))
    return true
  }
  chrome.runtime.onMessage.addListener(onMessage)

  return {
    dispose: () => {
      removeExtensionListener(() => chrome.storage.onChanged.removeListener(listener))
      removeExtensionListener(() => chrome.runtime.onMessage.removeListener(onMessage))
      if (CSS.highlights.get('insta-web-mark') === ink) CSS.highlights.delete('insta-web-mark')
      if (CSS.highlights.get('insta-web-mark-note') === noteInk) CSS.highlights.delete('insta-web-mark-note')
    },
    action,
    at,
  }
}
import { isContextInvalidated, removeExtensionListener } from './extensionContext'
import { dropExplain, editHighlights, type ExplainMatch, type HighlightRecord, pushExplain } from '../shared/sync'
import { rangeAtPoint } from '../shared/caret'
import { findTextRange } from '../shared/findText'
import type { HighlightTextRequest, HighlightTextResponse } from '../shared/messages'

