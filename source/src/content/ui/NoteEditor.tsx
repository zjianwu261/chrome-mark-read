import { useEffect, useRef, useState } from 'react'
import { NOTE_MAX, type ExplainEntry } from '../../shared/sync'
import { Markdown } from '../../shared/Markdown'

interface Props {
  x: number
  y: number
  initial: string
  onSave: (text: string) => void
  onCancel: () => void
  explains?: ExplainEntry[]
  onRemoveExplain?: (index: number) => Promise<void>
}

/** Small floating note editor. Ctrl/Cmd+Enter saves; Esc is handled by Root (cancels). */
export function NoteEditor({ x, y, initial, onSave, onCancel, explains, onRemoveExplain }: Props) {
  const [text, setText] = useState(initial)
  const [list, setList] = useState(explains ?? [])
  const area = useRef<HTMLTextAreaElement>(null)
  useEffect(() => {
    const el = area.current
    el?.focus({ preventScroll: true })
    el?.setSelectionRange(el.value.length, el.value.length)
  }, [])
  return (
    <div className="ie-note" style={{ left: x, top: y }}>
      <textarea ref={area} className="ie-note-input" value={text} maxLength={NOTE_MAX} rows={4} placeholder="写点笔记…"
        onChange={(e) => setText(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); onSave(text.trim()) }
          else if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); onCancel() }
        }} />
      {list.length > 0 && (
        <div className="ie-note-explains">
          {list.map((e, i) => (
            <details key={`${e.at}-${i}`} open className="ie-note-explain">
              <summary>
                <span>{e.action} · {new Date(e.at).toLocaleDateString('zh-CN')}</span>
                <button title="删除这条解释" onClick={(ev) => {
                  ev.preventDefault()
                  void onRemoveExplain?.(i).then(() => setList((l) => l.filter((_, j) => j !== i)))
                }}>✕</button>
              </summary>
              <Markdown text={e.text} />
            </details>
          ))}
        </div>
      )}
      <div className="ie-note-row">
        <span className="ie-note-count">{text.length}/{NOTE_MAX}</span>
        <span style={{ flex: 1 }} />
        <button className="ie-note-cancel" onClick={onCancel}>取消</button>
        <button className="ie-note-save" onClick={() => onSave(text.trim())}>保存</button>
      </div>
    </div>
  )
}
