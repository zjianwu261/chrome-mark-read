export type ToolbarAction = 'explain' | 'translate' | 'summary' | 'ask'

const BUTTONS: { action: ToolbarAction; label: string }[] = [
  { action: 'explain', label: '解释' },
  { action: 'translate', label: '翻译' },
  { action: 'summary', label: '总结' },
  { action: 'ask', label: '问 AI' },
]

interface Props {
  x: number
  y: number
  onAction: (action: ToolbarAction) => void
}

/** Small floating toolbar shown next to the current text selection. */
export function Toolbar({ x, y, onAction }: Props) {
  return (
    <div className="ie-toolbar" style={{ left: x, top: y }}>
      {BUTTONS.map((b, i) => (
        <span key={b.action} style={{ display: 'contents' }}>
          {i > 0 && <span className="ie-sep" />}
          <button
            onMouseDown={(e) => {
              // keep the selection alive; act on mousedown before it clears
              e.preventDefault()
              e.stopPropagation()
              onAction(b.action)
            }}
          >
            {b.label}
          </button>
        </span>
      ))}
    </div>
  )
}
