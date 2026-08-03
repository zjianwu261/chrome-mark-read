import type { PromptAction } from '../../shared/types'

interface Props {
  x: number
  y: number
  actions: PromptAction[]
  onAction: (action: PromptAction) => void
}

/** Floating toolbar shown next to the current text selection. */
export function Toolbar({ x, y, actions, onAction }: Props) {
  const visible = actions.filter((a) => a.enabled)
  if (visible.length === 0) return null

  return (
    <div
      className="ie-toolbar"
      style={{ left: x, top: y }}
      onMouseDown={(e) => {
        // Keep the page selection alive so the user can still copy it.
        e.preventDefault()
        e.stopPropagation()
      }}
    >
      {visible.map((a, i) => (
        <span key={a.id} style={{ display: 'contents' }}>
          {i > 0 && <span className="ie-sep" />}
          <button
            onMouseDown={(e) => {
              e.preventDefault()
              e.stopPropagation()
              onAction(a)
            }}
          >
            {a.label}
          </button>
        </span>
      ))}
    </div>
  )
}
