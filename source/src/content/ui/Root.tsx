import { useCallback, useEffect, useRef, useState } from 'react'
import type { PromptAction } from '../../shared/types'
import { getSettings, onSettingsChanged } from '../../shared/storage'
import type { AnkiAddRequest, AnkiResponse, ExplainSelectionRequest } from '../../shared/messages'
import { DEFAULT_ACTIONS, defaultActions } from '../../prompts'
import { Toolbar } from './Toolbar'
import { InlineExplanation } from './InlineExplanation'
import { NoteEditor } from './NoteEditor'
import type { ExplainEntry, ExplainMatch } from '../../shared/sync'
import { webHighlights } from '../webHighlights'
import { removeExtensionListener } from '../extensionContext'

const TOOLBAR_WIDTH = 350
const MIN_SELECTION_LEN = 1

/** The selection the toolbar / panel is currently attached to. */
export interface HighlightAction {
  label: string
  apply: () => Promise<void>
  /** Current note of the mark this selection sits in (if any). */
  note?: string
  /** Present when the host can store notes: saves the note, creating the mark if needed. */
  setNote?: (text: string) => Promise<void>
  /** Saved explanations on the mark, and ways to add (highlighting first if needed) / remove one. */
  explains?: ExplainEntry[]
  addExplain?: (entry: ExplainEntry) => Promise<void>
  removeExplain?: (match: ExplainMatch) => Promise<void>
  /** Set on a highlight found under a click: its full range, so the toolbar can attach to it. */
  range?: Range
}

declare global {
  interface Window {
    pdfHighlightAction?: (range: Range) => HighlightAction | undefined
    /** PDF reader: the highlight under a plain click (with its range). */
    pdfMarkAtPoint?: (x: number, y: number) => HighlightAction | undefined
  }
}

interface ActiveSelection {
  highlightAction?: HighlightAction
  id: number
  range: Range
  text: string
  context: string
}

interface Props {
  host: HTMLElement
  isPdf: boolean
  checkContext: () => boolean
  /**
   * Host-provided highlight action (the reading-mode side panel). When set, Root
   * does not run the page's own web highlighter.
   */
  getHighlightAction?: (range: Range) => HighlightAction | undefined
  /** Only selections for which this returns true get a toolbar. */
  acceptRange?: (range: Range) => boolean
  /** Highlight (and its action) under a plain click, for the reader view. Pages use the built-in one. */
  getMarkAtPoint?: (x: number, y: number) => HighlightAction | undefined
  /** Page the selection belongs to, for the lookup history (the reader shows an article, not its own URL). */
  getSource?: () => { url: string; title: string }
  /**
   * Selections the page can't see through `window.getSelection()` (an e-book inside frames): the host reports them.
   * `rects` gives where the passage is (viewport coordinates); `opened` = a click on an existing highlight.
   */
  subscribe?: (show: (s: ExternalSelection | null) => void) => () => void
}

export interface ExternalSelection {
  text: string
  context: string
  rects: () => DOMRect[]
  highlightAction?: HighlightAction
  opened?: boolean
}

/** Stand-in Range for a selection living in another document: only what the toolbar / panel read. */
function pseudoRange(text: string, rects: () => DOMRect[]): Range {
  const fake = {
    getClientRects: () => rects(),
    getBoundingClientRect: () => {
      const r = rects()
      if (!r.length) return new DOMRect()
      const left = Math.min(...r.map((x) => x.left)), top = Math.min(...r.map((x) => x.top))
      return new DOMRect(left, top, Math.max(...r.map((x) => x.right)) - left, Math.max(...r.map((x) => x.bottom)) - top)
    },
    toString: () => text,
    commonAncestorContainer: document.body,
    cloneRange: () => fake,
  }
  return fake as unknown as Range
}

/** Don't hijack selections made inside inputs / editors. */
function isEditableTarget(node: Node | null): boolean {
  let el: Element | null =
    node && node.nodeType === Node.TEXT_NODE ? node.parentElement : (node as Element | null)
  while (el) {
    const tag = el.tagName
    if (tag === 'INPUT' || tag === 'TEXTAREA' || (el as HTMLElement).isContentEditable) return true
    el = el.parentElement
  }
  return false
}

/** Get surrounding text from the range's container for AI context. */
function extractSurroundingContext(range: Range): string {
  try {
    let node: Node | null = range.commonAncestorContainer
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement
    const blockTags = ['P', 'DIV', 'SECTION', 'ARTICLE', 'LI', 'TD', 'TH', 'BLOCKQUOTE', 'PRE', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'MAIN', 'ASIDE', 'FOOTER', 'HEADER']
    let el = node as Element | null
    while (el && !blockTags.includes(el.tagName)) el = el.parentElement
    if (!el) return ''
    const before = document.createRange()
    before.selectNodeContents(el)
    before.setEnd(range.startContainer, range.startOffset)
    const after = document.createRange()
    after.selectNodeContents(el)
    after.setStart(range.endContainer, range.endOffset)
    const read = (part: Range) => {
      if (!el.closest('.textLayer')) return part.toString()
      const fragment = part.cloneContents()
      fragment.querySelectorAll('br').forEach((br) => br.replaceWith('\n'))
      return fragment.textContent ?? ''
    }
    const prefix = read(before)
    const suffix = read(after)
    return [
      prefix.length > 1000 ? '…' + prefix.slice(-1000) : prefix,
      read(range),
      suffix.length > 1000 ? suffix.slice(0, 1000) + '…' : suffix,
    ].join('').trim()
  } catch {
    return ''
  }
}

/** Rects of a range, filtered to drop zero-size fragments. */
function usableRects(range: Range): DOMRect[] {
  try {
    return Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0)
  } catch {
    return []
  }
}

/** Toolbar position (page coords), clamped to the viewport. */
/** Toolbar position: below the selection, or above it when a panel is about to open below. */
function rangeMenuPos(range: Range, place: 'below' | 'above' = 'below'): { x: number; y: number } {
  const rects = usableRects(range)
  if (rects.length === 0) {
    return { x: window.scrollX + 32, y: window.scrollY + 120 }
  }
  const last = rects[rects.length - 1]
  const first = rects[0]
  const maxX = window.scrollX + window.innerWidth - TOOLBAR_WIDTH - 12
  const anchor = place === 'above' ? first : last
  const x = Math.max(window.scrollX + 8, Math.min((anchor.left + anchor.right) / 2 + window.scrollX - TOOLBAR_WIDTH / 2, maxX))
  if (place === 'above' && first.top > 52) return { x, y: first.top + window.scrollY - 46 }
  return { x, y: last.bottom + window.scrollY + 8 }
}

export function Root({ host, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint, getSource, subscribe }: Props) {
  const [selection, setSelection] = useState<ActiveSelection | null>(null)
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null)
  const [explanation, setExplanation] = useState<PromptAction | null>(null)
  const [noteEdit, setNoteEdit] = useState<{ x: number; y: number; action: HighlightAction } | null>(null)
  const [actions, setActions] = useState<PromptAction[]>(defaultActions)
  const idRef = useRef(0)
  const [status, setStatus] = useState('')
  const webInk = useRef<ReturnType<typeof webHighlights>>(undefined)
  useEffect(() => {
    if (isPdf || getHighlightAction || !checkContext()) return
    webInk.current = webHighlights()
    return () => webInk.current?.dispose()
  }, [isPdf, checkContext, getHighlightAction])
  const explain = actions.find((action) => action.id === 'explain') ?? DEFAULT_ACTIONS[0]
  /** The toolbar button a saved explanation came from (matched by label), for reopening it. */
  const actionForSavedRef = useRef<(label: string) => PromptAction>(() => explain)
  actionForSavedRef.current = (label) => {
    if (label === '解释') return { ...explain, label: '解释', mode: 'run', kind: undefined }
    return actions.find((a) => a.label === label && a.kind !== 'anki')
      ?? { ...explain, id: `saved:${label}`, label, mode: 'run', kind: undefined }
  }

  // ---- Toolbar buttons come from settings, and follow edits live ----
  useEffect(() => {
    if (!checkContext()) return
    let alive = true
    getSettings()
      .then((s) => { if (alive) setActions(s.actions) })
      .catch(() => { /* keep defaults */ })
    const off = onSettingsChanged((s) => setActions(s.actions))
    return () => {
      alive = false
      removeExtensionListener(off)
    }
  }, [checkContext])

  const dismiss = useCallback(() => {
    ++idRef.current
    setMenuPos(null)
    setExplanation(null)
    setSelection(null)
    setNoteEdit(null)
  }, [])

  useEffect(() => {
    if (!checkContext()) return
    const onExplain = (msg: ExplainSelectionRequest, _sender: chrome.runtime.MessageSender,
      respond: (result: { opened: boolean }) => void) => {
      if (msg?.type !== 'EXPLAIN_SELECTION') return
      const sel = window.getSelection()
      const range = sel?.rangeCount && sel.toString().trim() === msg.text
        ? sel.getRangeAt(0).cloneRange() : null
      if (!host.isConnected || document.contentType === 'application/pdf' || !range || !usableRects(range).length) {
        respond({ opened: false })
        return
      }
      setSelection({
        id: ++idRef.current,
        range,
        text: msg.text,
        context: !isEditableTarget(range.commonAncestorContainer) ? extractSurroundingContext(range) : '',
        highlightAction: isPdf ? undefined : getHighlightAction ? getHighlightAction(range) : webInk.current?.action(range),
      })
      setMenuPos(null)
      setExplanation({ ...explain, label: '解释', mode: 'run', kind: undefined })
      respond({ opened: true })
    }
    chrome.runtime.onMessage.addListener(onExplain)
    return () => removeExtensionListener(() => chrome.runtime.onMessage.removeListener(onExplain))
  }, [explain, host, checkContext, isPdf, getHighlightAction])

  // ---- Selection handling ----
  useEffect(() => {
    const onMouseUp = (e: MouseEvent) => {
      // Clicks inside our own UI never count as "clicking elsewhere".
      if (e.button !== 0) return
      if (e.composedPath().includes(host)) return
      const { clientX, clientY, pageX, pageY } = e
      const target = e.target as Element | null

      // Let the browser settle the selection before reading it.
      setTimeout(() => {
        if (!checkContext()) return
        const sel = window.getSelection()
        const text = sel?.toString().trim() ?? ''

        // Selected some text → show the toolbar next to it.
        // NOTE: the selection is deliberately left intact so the page's own
        // copy / right-click / drag behaviour keeps working.
        if (sel && !sel.isCollapsed && text.length >= MIN_SELECTION_LEN && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0).cloneRange()
          if (usableRects(range).length === 0) return
          if (isEditableTarget(range.commonAncestorContainer)) return
          if (acceptRange && !acceptRange(range)) { dismiss(); return }

          setSelection({
            id: ++idRef.current,
            range,
            text,
            context: extractSurroundingContext(range),
            highlightAction: isPdf ? window.pdfHighlightAction?.(range)
              : getHighlightAction ? getHighlightAction(range) : webInk.current?.action(range),
          })
          setStatus('')
          setMenuPos(rangeMenuPos(range))
          setExplanation(null)
          return
        }

        // Plain click on a highlight → the toolbar for that highlight (取消高亮 / 笔记 / 解释 / 词典 / Anki …).
        const hit = !target?.closest?.('a,button,input,textarea,select,summary')
          ? (isPdf ? window.pdfMarkAtPoint : getMarkAtPoint ?? webInk.current?.at)?.(clientX, clientY) : undefined
        // Clicked elsewhere → put everything away.
        dismiss()
        if (hit?.range && usableRects(hit.range).length) {
          const range = hit.range.cloneRange()
          setSelection({
            id: ++idRef.current,
            range,
            text: range.toString().trim(),
            context: extractSurroundingContext(range),
            highlightAction: hit,
          })
          setStatus('')
          // Looked up before: open the latest saved result right away (no API call), toolbar goes above it.
          const latest = hit.explains?.[hit.explains.length - 1]
          setMenuPos(rangeMenuPos(range, latest ? 'above' : 'below'))
          if (latest) setExplanation(actionForSavedRef.current(latest.action))
        } else if (hit?.setNote) {
          setNoteEdit({ x: pageX - 20, y: pageY + 12, action: hit })
        }
      }, 0)
    }

    document.addEventListener('mouseup', onMouseUp, true)
    return () => document.removeEventListener('mouseup', onMouseUp, true)
  }, [host, dismiss, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint])

  // ---- Selections reported by the host (e-book frames) ----
  useEffect(() => {
    if (!subscribe) return
    return subscribe((s) => {
      if (!s) { dismiss(); return }
      const range = pseudoRange(s.text, s.rects)
      if (!usableRects(range).length) return
      dismiss()
      setSelection({ id: ++idRef.current, range, text: s.text, context: s.context, highlightAction: s.highlightAction })
      setStatus('')
      // A click on a highlight looked up before: open the latest saved result at once, toolbar above it.
      const latest = s.opened ? s.highlightAction?.explains?.[s.highlightAction.explains.length - 1] : undefined
      setMenuPos(rangeMenuPos(range, latest ? 'above' : 'below'))
      if (latest) setExplanation(actionForSavedRef.current(latest.action))
    })
  }, [subscribe, dismiss])

  // ---- Keyboard ----
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Esc peels one layer off: note editor / panel first, then the toolbar.
      if (noteEdit) setNoteEdit(null)
      else if (explanation) setExplanation(null)
      else dismiss()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [explanation, noteEdit, dismiss])

  /** 「Anki」 button: highlight the selection (if not already), then add a card. Result shows in the toolbar. */
  const addToAnki = async (sel: ActiveSelection) => {
    const id = idRef.current
    setStatus('正在加入 Anki…')
    try {
      if (sel.highlightAction?.label === '高亮') await sel.highlightAction.apply()
    } catch { /* the card matters more than the highlight */ }
    const src = getSource?.() ?? { url: location.href, title: document.title }
    let res: AnkiResponse | undefined
    try {
      res = await chrome.runtime.sendMessage({ type: 'ANKI_ADD', text: sel.text, context: sel.context, url: src.url, title: src.title } satisfies AnkiAddRequest)
    } catch {
      res = { ok: false, error: '扩展已更新，请刷新页面后重试。' }
    }
    if (id !== idRef.current) return // the user moved on
    if (res?.ok) {
      setStatus(res.message ?? '已加入 Anki ✓')
      setTimeout(() => {
        if (id !== idRef.current) return
        window.getSelection()?.removeAllRanges()
        dismiss()
      }, 1500)
    } else {
      setStatus(res?.error ?? '加入 Anki 失败')
    }
  }

  return (
    <>
      {menuPos && selection && (
        <Toolbar x={menuPos.x} y={menuPos.y} status={status} actions={actions}
          savedLabels={new Set((selection.highlightAction?.explains ?? []).map((e) => e.action))}
          onAction={(action) => {
            if (action.kind === 'anki') { void addToAnki(selection); return }
            setMenuPos(null)
            setExplanation(action)
          }}
          onExplain={() => {
            setMenuPos(null)
            setExplanation({ ...explain, label: '解释', mode: 'run', kind: undefined })
          }}
          onCopy={async () => {
            const text = selection.range.toString() || selection.text
            let ok = false
            try { await navigator.clipboard.writeText(text); ok = true } catch {
              // Clipboard API blocked (insecure page, no focus): copy the live selection the old way.
              try {
                const sel = window.getSelection()
                sel?.removeAllRanges(); sel?.addRange(selection.range)
                ok = document.execCommand('copy')
              } catch { /* reported below */ }
            }
            setStatus(ok ? '已复制' : '复制失败，请用 Ctrl/Cmd+C')
            // Close shortly after, unless a new selection has replaced this one meanwhile.
            const id = idRef.current
            if (ok) setTimeout(() => { if (idRef.current === id) dismiss() }, 700)
          }}
          highlightLabel={selection.highlightAction?.label}
          onNote={selection.highlightAction?.setNote ? () => {
            setNoteEdit({ x: menuPos.x, y: menuPos.y, action: selection.highlightAction! })
            setMenuPos(null)
          } : undefined}
          onHighlight={async () => {
            try {
              await selection.highlightAction?.apply()
              window.getSelection()?.removeAllRanges()
              dismiss()
            } catch {
              setStatus('未能保存高亮，请重试。')
            }
          }}
        />
      )}

      {noteEdit && (
        <NoteEditor key={`${noteEdit.x}-${noteEdit.y}`} explains={noteEdit.action.explains} onRemoveExplain={noteEdit.action.removeExplain} x={noteEdit.x} y={noteEdit.y} initial={noteEdit.action.note ?? ''}
          onCancel={() => setNoteEdit(null)}
          onSave={async (text) => {
            try {
              await noteEdit.action.setNote?.(text)
              window.getSelection()?.removeAllRanges()
              dismiss()
            } catch {
              setStatus('未能保存笔记，请重试。')
            }
          }} />
      )}

      {explanation && selection && (
        <InlineExplanation
          key={`${selection.id}-${explanation.id}`}
          highlight={{ ...selection, action: explanation }}
          onSave={selection.highlightAction?.addExplain}
          saved={selection.highlightAction?.explains}
          onRemoveSaved={selection.highlightAction?.removeExplain}
          note={selection.highlightAction?.note}
          onSaveNote={selection.highlightAction?.setNote}
          source={getSource?.()}
          checkContext={checkContext}
          onClose={() => setExplanation(null)}
        />
      )}
    </>
  )
}
