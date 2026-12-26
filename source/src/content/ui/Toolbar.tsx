import { useEffect, useRef } from 'react'
import type { PromptAction } from '../../shared/types'

interface Props {
  x: number
  y: number
  highlightLabel?: string
  status: string
  actions: PromptAction[]
  onAction: (action: PromptAction) => void
  onExplain: () => void
  onHighlight: () => void
  /** Shown when the host can store notes. */
  onNote?: () => void
  /** Copies the selected text (always the last button). */
  onCopy: () => void
  /** Buttons (by label) with a saved result on this highlight: marked, and they reopen it without an API call. */
  savedLabels?: Set<string>
}

interface Button { id: string; label: string; /** Pressed on its own while the toolbar is open. */ hotkey?: string; title: string; saved?: boolean; run: () => void }

const isField = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
/** H / 1 …, also while a Chinese input method is on (the key is then reported as 'Process'). */
const keyOf = (e: KeyboardEvent) => e.key.length === 1 ? e.key.toUpperCase() : /^(?:Key|Digit)(.)$/.exec(e.code)?.[1]

export function Toolbar(props: Props) {
  const others = props.actions.filter((a) => a.enabled && a.id !== 'explain' && a.kind !== 'dictionary')
  let n = 0
  const buttons: Button[] = [
    { id: 'explain', label: '解释', hotkey: 'E', title: '解释', saved: props.savedLabels?.has('解释'), run: props.onExplain },
    ...(props.highlightLabel ? [{ id: 'highlight', label: props.highlightLabel, hotkey: 'H', title: props.highlightLabel, run: props.onHighlight }] : []),
    // 笔记 lives in the explanation panel (write after reading); an existing mark can still edit its note here.
    ...(props.highlightLabel === '取消高亮' && props.onNote ? [{ id: 'note', label: '笔记', hotkey: 'N', title: '写笔记', run: props.onNote }] : []),
    // The user's own buttons: 1, 2, 3 … in their order.
    ...others.map((action): Button => {
      const anki = action.kind === 'anki'
      return {
        id: action.id, label: action.label, hotkey: anki ? 'A' : ++n < 10 ? String(n) : undefined, saved: !anki && props.savedLabels?.has(action.label),
        title: anki ? '高亮并加入 Anki（需要打开 Anki 并安装 AnkiConnect）' : action.label, run: () => props.onAction(action),
      }
    }),
    { id: 'copy', label: '复制', hotkey: 'C', title: '复制选中的文字', run: props.onCopy },
  ]

  const current = useRef(buttons)
  current.current = buttons
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || isField(e.composedPath()[0])) return
      const key = keyOf(e)
      const hit = key && current.current.find((b) => b.hotkey === key)
      if (!hit) return
      // The page's own single-key shortcuts must not run as well.
      e.preventDefault()
      e.stopImmediatePropagation()
      hit.run()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

  return (
    <div className="ie-toolbar" style={{ left: props.x, top: props.y }}
      onMouseDown={(event) => event.preventDefault()}>
      {buttons.map((b) => (
        <button key={b.id} onClick={b.run} aria-keyshortcuts={b.hotkey} title={(b.saved ? '已保存过：直接查看' : b.title) + (b.hotkey ? `（按 ${b.hotkey}）` : '')}>
          {b.label}{b.saved && <span className="ie-saved-dot" aria-label="已保存" />}{b.hotkey && <kbd className="ie-key" aria-hidden>{b.hotkey}</kbd>}
        </button>
      ))}
      {props.status && <div className="ie-toolbar-status" role="status">{props.status}</div>}
    </div>
  )
}
