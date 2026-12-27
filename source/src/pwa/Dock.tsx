import { useScrolledAway } from './useScrolledAway'

const icon = (d: string, width = 1.8) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth={width} strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
)
const ICONS = {
  archive: 'M3 5h18v4H3zM5 9v10h14V9M10 13h4',
  unarchive: 'M3 5h18v4H3zM5 9v10h14V9M12 17v-6M9.5 13.5 12 11l2.5 2.5',
  done: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18M8 12.5l3 3 5.5-6.5',
  edit: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  marks: 'M4 20h16M7 15.5V12l7.5-7.5 4 4L11 16H7.5zM12 7l4 4',
  more: 'M5 12h.01M12 12h.01M19 12h.01',
}

/**
 * Bottom dock while reading (like X): 读完 / 编辑 / 归档 / 高亮 / 更多. Slides away while scrolling down
 * through the text, comes back on scrolling up or at the end. What a PDF or e-book can't have isn't shown.
 */
export function Dock({ eink, onTurn, archived, done, marks, onMarks, onArchive, onDone, onEdit, onMore }: {
  eink: boolean; onTurn?: (dir: 1 | -1) => void; archived: boolean; done: boolean; marks?: number; onMarks: () => void
  onArchive?: () => void; onDone?: () => void; onEdit?: () => void; onMore?: () => void
}) {
  const hidden = useScrolledAway()
  const item = 'flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] disabled:opacity-30'
  return (
    <nav className="bar dock fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)]"
      style={eink ? undefined : { transform: hidden ? 'translateY(100%)' : undefined, transition: 'transform .25s ease' }}>
      <div className="flex items-stretch">
      {/* 水墨屏: big ‹ › at the two ends of the bar turn pages. */}
      {onTurn && <button aria-label="上一页" onClick={() => onTurn(-1)} className="w-16 shrink-0 border-r" style={{ borderColor: 'var(--line)' }}><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="mx-auto" aria-hidden><path d="M15 4 7 12l8 8" /></svg></button>}
      <div className="mx-auto flex min-w-0 max-w-md flex-1 px-2">
        <button data-done aria-pressed={done} className={item} style={done ? { color: '#16a34a' } : undefined} disabled={!onDone} onClick={onDone}>{icon(ICONS.done)}{done ? '已读完' : '读完'}</button>
        {onEdit && <button data-edit className={item} onClick={onEdit}>{icon(ICONS.edit)}编辑</button>}
        <button data-archive className={item} disabled={!onArchive} onClick={onArchive}>{icon(archived ? ICONS.unarchive : ICONS.archive)}{archived ? '取消归档' : '归档'}</button>
        {marks != null && <button data-marks className={item} onClick={onMarks}>{icon(ICONS.marks)}{marks ? `高亮 ${marks}` : '高亮'}</button>}
        <button data-more className={item} disabled={!onMore} onClick={onMore}>{icon(ICONS.more, 3.2)}更多</button>
      </div>
      {onTurn && <button aria-label="下一页" onClick={() => onTurn(1)} className="w-16 shrink-0 border-l" style={{ borderColor: 'var(--line)' }}><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="mx-auto" aria-hidden><path d="m9 4 8 8-8 8" /></svg></button>}
      </div>
    </nav>
  )
}
