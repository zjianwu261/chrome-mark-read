import type { CSSProperties } from 'react'

interface Props {
  width: number
  min: number
  max: number
  defaultWidth: number
  /** Which edge of the panel the handle sits on: 'right' grows to the right, 'left' grows to the left. */
  edge: 'left' | 'right'
  /** Called continuously while dragging. */
  onChange: (width: number) => void
  /** Called once when the drag ends (or on double-click reset) — persist here. */
  onCommit: (width: number) => void
  style?: CSSProperties
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, Math.round(v)))

/** A thin vertical drag strip that resizes a side panel. Double-click restores the default width. */
export function ResizeHandle({ width, min, max, defaultWidth, edge, onChange, onCommit, style }: Props) {
  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.button !== 0) return
    e.preventDefault()
    const el = e.currentTarget
    el.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startW = width
    let last = width
    // Iframes would swallow pointer events mid-drag; switch them off until the drag ends.
    const frames = [...document.querySelectorAll('iframe')]
    frames.forEach((f) => { f.style.pointerEvents = 'none' })
    const prevCursor = document.body.style.cursor
    const prevSelect = document.body.style.userSelect
    document.body.style.cursor = 'col-resize'
    document.body.style.userSelect = 'none'
    const move = (ev: PointerEvent) => {
      const dx = ev.clientX - startX
      last = clamp(startW + (edge === 'right' ? dx : -dx), min, max)
      onChange(last)
    }
    const up = () => {
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerup', up)
      el.removeEventListener('pointercancel', up)
      frames.forEach((f) => { f.style.pointerEvents = '' })
      document.body.style.cursor = prevCursor
      document.body.style.userSelect = prevSelect
      onCommit(last)
    }
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerup', up)
    el.addEventListener('pointercancel', up)
  }

  return (
    <div role="separator" aria-orientation="vertical" title="拖动调整宽度，双击恢复默认"
      onPointerDown={onPointerDown}
      onDoubleClick={() => { onChange(defaultWidth); onCommit(defaultWidth) }}
      className="group absolute top-0 z-30 h-full w-2 cursor-col-resize"
      style={{ [edge === 'right' ? 'right' : 'left']: -4, ...style }}>
      <div className="mx-auto h-full w-0.5 bg-transparent transition-colors group-hover:bg-[#2563EB]/60" />
    </div>
  )
}
