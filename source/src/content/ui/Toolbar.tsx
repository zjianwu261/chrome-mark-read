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

export function Toolbar(props: Props) {
  const mark = (label: string) => !!props.savedLabels?.has(label)
  const dot = (label: string) => mark(label) ? <span className="ie-saved-dot" aria-label="已保存" /> : null
  const others = props.actions.filter((a) => a.enabled && a.id !== 'explain' && a.kind !== 'dictionary')

  return (
    <div className="ie-toolbar" style={{ left: props.x, top: props.y }}
      onMouseDown={(event) => event.preventDefault()}>
      <button onClick={props.onExplain} title={mark('解释') ? '已保存过：点击直接查看' : undefined}>解释{dot('解释')}</button>
      {/* A new selection offers no 「高亮」 button (marks come with 解释); an existing mark keeps 「取消高亮」. */}
      {props.highlightLabel && props.highlightLabel !== '高亮' && <button onClick={props.onHighlight}>{props.highlightLabel}</button>}
      {/* 笔记 lives in the explanation panel (write after reading); an existing mark can still edit its note here. */}
      {props.highlightLabel === '取消高亮' && props.onNote && <button onClick={props.onNote}>笔记</button>}
      {others.map((action) => (
        <button key={action.id} onClick={() => props.onAction(action)}
          title={action.kind === 'anki' ? '加入 Anki（需要打开 Anki 并安装 AnkiConnect）' : mark(action.label) ? '已保存过：点击直接查看' : undefined}>{action.label}{action.kind !== 'anki' && dot(action.label)}</button>
      ))}
      <button onClick={props.onCopy} title="复制选中的文字">复制</button>
      {props.status && <div className="ie-toolbar-status" role="status">{props.status}</div>}
    </div>
  )
}
