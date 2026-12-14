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
}

export function Toolbar(props: Props) {
  const dictionary = props.actions.filter((a) => a.enabled && a.kind === 'dictionary')
  const others = props.actions.filter((a) => a.enabled && a.id !== 'explain' && a.kind !== 'dictionary')

  return (
    <div className="ie-toolbar" style={{ left: props.x, top: props.y }}
      onMouseDown={(event) => event.preventDefault()}>
      <button onClick={props.onExplain}>解释</button>
      {props.highlightLabel && <button onClick={props.onHighlight}>{props.highlightLabel}</button>}
      {props.highlightLabel && props.onNote && <button onClick={props.onNote}>笔记</button>}
      {dictionary.map((action) => (
        <button key={action.id} onClick={() => props.onAction(action)} title="查词典（不需要 API Key）">
          {action.label}
        </button>
      ))}
      {others.map((action) => (
        <button key={action.id} onClick={() => props.onAction(action)}
          title={action.kind === 'anki' ? '高亮并加入 Anki（需要打开 Anki 并安装 AnkiConnect）' : undefined}>{action.label}</button>
      ))}
      {props.status && <div className="ie-toolbar-status" role="status">{props.status}</div>}
    </div>
  )
}
