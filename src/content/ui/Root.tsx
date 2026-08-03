import { useCallback, useEffect, useRef, useState } from 'react'
import type { PromptAction } from '../../shared/types'
import { getSettings, onSettingsChanged } from '../../shared/storage'
import { defaultActions } from '../../prompts'
import { Toolbar } from './Toolbar'
import { InlineExplanation } from './InlineExplanation'

const TOOLBAR_WIDTH = 260
const MIN_SELECTION_LEN = 1

/** The selection the toolbar / panel is currently attached to. */
interface ActiveSelection {
  id: number
  range: Range
  text: string
  context: string
}

interface Props {
  host: HTMLElement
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
    const fullText = el?.textContent ?? ''
    if (fullText.length <= 2000) return fullText.trim()
    return fullText.slice(0, 2000).trim() + '…'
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
function rangeMenuPos(range: Range): { x: number; y: number } {
  const rects = usableRects(range)
  if (rects.length === 0) {
    return { x: window.scrollX + 32, y: window.scrollY + 120 }
  }
  const last = rects[rects.length - 1]
  const maxX = window.scrollX + window.innerWidth - TOOLBAR_WIDTH - 12
  return {
    x: Math.max(window.scrollX + 8, Math.min((last.left + last.right) / 2 + window.scrollX - TOOLBAR_WIDTH / 2, maxX)),
    y: last.bottom + window.scrollY + 8,
  }
}

export function Root({ host }: Props) {
  const [selection, setSelection] = useState<ActiveSelection | null>(null)
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null)
  const [explanation, setExplanation] = useState<PromptAction | null>(null)
  const [actions, setActions] = useState<PromptAction[]>(defaultActions)
  const idRef = useRef(0)
  // Set when a toolbar button is pressed, so the mouseup that follows is ignored.
  const skipNextMouseUpRef = useRef(false)

  // ---- Toolbar buttons come from settings, and follow edits live ----
  useEffect(() => {
    let alive = true
    getSettings()
      .then((s) => { if (alive) setActions(s.actions) })
      .catch(() => { /* keep defaults */ })
    const off = onSettingsChanged((s) => setActions(s.actions))
    return () => { alive = false; off() }
  }, [])

  const dismiss = useCallback(() => {
    setMenuPos(null)
    setExplanation(null)
    setSelection(null)
  }, [])

  // ---- Selection handling ----
  useEffect(() => {
    const onMouseUp = (e: MouseEvent) => {
      // Clicks inside our own UI never count as "clicking elsewhere".
      if (e.composedPath().includes(host)) return
      if (skipNextMouseUpRef.current) {
        skipNextMouseUpRef.current = false
        return
      }

      // Let the browser settle the selection before reading it.
      setTimeout(() => {
        const sel = window.getSelection()
        const text = sel?.toString().trim() ?? ''

        // Selected some text → show the toolbar next to it.
        // NOTE: the selection is deliberately left intact so the page's own
        // copy / right-click / drag behaviour keeps working.
        if (sel && !sel.isCollapsed && text.length >= MIN_SELECTION_LEN && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0).cloneRange()
          if (usableRects(range).length === 0) return
          if (isEditableTarget(range.commonAncestorContainer)) return

          setSelection({
            id: ++idRef.current,
            range,
            text,
            context: extractSurroundingContext(range),
          })
          setMenuPos(rangeMenuPos(range))
          setExplanation(null)
          return
        }

        // Clicked elsewhere → put everything away.
        dismiss()
      }, 0)
    }

    document.addEventListener('mouseup', onMouseUp, true)
    return () => document.removeEventListener('mouseup', onMouseUp, true)
  }, [host, dismiss])

  // ---- Keyboard ----
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      // Esc peels one layer off: panel first, then the toolbar.
      if (explanation) setExplanation(null)
      else dismiss()
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [explanation, dismiss])

  const onAction = useCallback((action: PromptAction) => {
    skipNextMouseUpRef.current = true
    setMenuPos(null)
    setExplanation(action)
  }, [])

  return (
    <>
      {menuPos && selection && (
        <Toolbar x={menuPos.x} y={menuPos.y} actions={actions} onAction={onAction} />
      )}

      {explanation && selection && (
        <InlineExplanation
          key={`${selection.id}-${explanation.id}`}
          highlight={{ ...selection, action: explanation }}
          onClose={() => setExplanation(null)}
        />
      )}
    </>
  )
}
