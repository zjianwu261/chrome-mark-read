/**
 * 水墨屏: big ‹ › buttons on the left / right edge, vertically centred, to turn pages with one tap.
 * Inline styles (the phone app's Tailwind build doesn't scan shared/).
 */
export function PageArrows({ onTurn, top = 0, bottom = 0 }: { onTurn: (dir: -1 | 1) => void; top?: number; bottom?: number }) {
  const btn = (dir: -1 | 1) => (
    <button aria-label={dir < 0 ? '上一页' : '下一页'} onClick={(e) => { e.stopPropagation(); onTurn(dir) }}
      onPointerDown={(e) => e.preventDefault()}
      style={{
        position: 'fixed', [dir < 0 ? 'left' : 'right']: 2, top: `calc(${top}px + (100% - ${top + bottom}px) / 2)`, transform: 'translateY(-50%)',
        zIndex: 16, width: 34, height: 96, display: 'flex', alignItems: 'center', justifyContent: 'center',
        background: 'rgba(255,255,255,.85)', color: '#000', border: '2px solid #000', borderRadius: 10,
        fontSize: 36, lineHeight: 1, padding: 0, touchAction: 'manipulation',
      }}>{dir < 0 ? '‹' : '›'}</button>
  )
  return <>{btn(-1)}{btn(1)}</>
}
