/**
 * List row with swipe actions (like Mail): swipe right → archive, swipe left → delete.
 * `touch-action: pan-y` leaves vertical scrolling to the browser and hands horizontal drags to us;
 * once the browser starts scrolling it cancels the pointer, so a scroll never turns into a swipe.
 */
import { useRef, useState, type ReactNode } from 'react'

export interface SwipeAction { label: string; color: string; run: () => void }

const START = 10 // px before a drag counts as a swipe
const COMMIT = 0.35 // fraction of the row width that triggers the action on release

export function SwipeRow({ left, right, children }: { left?: SwipeAction; right?: SwipeAction; children: ReactNode }) {
  const [dx, setDx] = useState(0)
  const [anim, setAnim] = useState(false)
  const row = useRef<HTMLDivElement>(null)
  const drag = useRef<{ x: number; y: number; id: number; on: boolean } | undefined>(undefined)
  const swallowClick = useRef(false)

  const width = () => row.current?.offsetWidth ?? 360
  const settle = (to: number, then?: () => void) => {
    setAnim(true)
    setDx(to)
    setTimeout(() => { setAnim(false); then?.() }, 200)
  }
  const end = (cancel: boolean) => {
    const d = drag.current
    drag.current = undefined
    if (!d?.on) return
    swallowClick.current = true
    setTimeout(() => { swallowClick.current = false }, 50)
    const act = dx > 0 ? right : left
    if (!cancel && act && Math.abs(dx) > width() * COMMIT) settle(Math.sign(dx) * width(), () => { act.run(); setDx(0) })
    else settle(0)
  }

  // Which action shows under the row, and whether letting go now would do it.
  const act = dx > 0 ? right : dx < 0 ? left : undefined
  const armed = !!act && Math.abs(dx) > width() * COMMIT

  return (
    <div ref={row} className="relative overflow-hidden" style={{ touchAction: 'pan-y' }}
      onPointerDown={(e) => { if (e.pointerType !== 'mouse') drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId, on: false } }}
      onPointerMove={(e) => {
        const d = drag.current
        if (!d || d.id !== e.pointerId) return
        const mx = e.clientX - d.x
        if (!d.on) {
          if (Math.abs(mx) < START || Math.abs(mx) < Math.abs(e.clientY - d.y)) return
          d.on = true
          row.current?.setPointerCapture(e.pointerId)
        }
        // No action that way: resist instead of sliding freely.
        const allowed = (mx > 0 && right) || (mx < 0 && left)
        setDx(allowed ? mx : mx / 6)
      }}
      onPointerUp={() => end(false)}
      onPointerCancel={() => end(true)}
      onClickCapture={(e) => { if (swallowClick.current) { e.preventDefault(); e.stopPropagation() } }}>
      {act && (
        <div className={`absolute inset-0 flex items-center px-5 text-[15px] font-medium text-white ${dx > 0 ? 'justify-start' : 'justify-end'}`}
          style={{ background: act.color, opacity: armed ? 1 : 0.75 }}>
          <span style={{ transform: `scale(${armed ? 1.1 : 1})`, transition: 'transform .15s' }}>{act.label}</span>
        </div>
      )}
      <div className="relative bg-white" style={{ transform: `translateX(${dx}px)`, transition: anim ? 'transform .2s ease-out' : undefined }}>
        {children}
      </div>
    </div>
  )
}

/** Bottom message with an optional 撤销. */
export function Toast({ text, undo, onUndo }: { text: string; undo?: boolean; onUndo?: () => void }) {
  return (
    <div className="fixed inset-x-0 bottom-[calc(env(safe-area-inset-bottom)+72px)] z-50 flex justify-center px-4">
      <div className="flex items-center gap-4 rounded-full bg-black/85 px-4 py-2.5 text-sm text-white shadow-lg">
        <span>{text}</span>
        {undo && <button onClick={onUndo} className="font-medium text-[#7ab4ff]">撤销</button>}
      </div>
    </div>
  )
}
