import { useEffect, useState } from 'react'

const icon = (d: string) => (
  <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d={d} /></svg>
)
const ICONS = {
  archive: 'M3 5h18v4H3zM5 9v10h14V9M10 13h4',
  unarchive: 'M3 5h18v4H3zM5 9v10h14V9M12 17v-6M9.5 13.5 12 11l2.5 2.5',
  marks: 'M4 20h4L19 9l-4-4L4 16zM13.5 6.5l4 4',
  share: 'M12 3v12M8 7l4-4 4 4M5 12v7h14v-7',
  refetch: 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6',
  trash: 'M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3',
}

/**
 * Bottom dock while reading (like X): 归档 / 高亮 / 分享 / 删除. Slides away while scrolling down
 * through the text, comes back on scrolling up or at the end.
 */
export function Dock({ eink, onTurn, archived, marks, onMarks, shareUrl, title, onArchive, onDelete, onRefetch }: {
  eink: boolean; onTurn?: (dir: 1 | -1) => void; archived: boolean; marks?: number; onMarks: () => void; shareUrl?: string; title?: string; onArchive?: () => void; onDelete?: () => void; onRefetch?: () => void
}) {
  const [hidden, setHidden] = useState(false)
  useEffect(() => {
    let last = scrollY
    const onScroll = () => {
      const y = scrollY
      const atEnd = y + innerHeight >= document.documentElement.scrollHeight - 40
      if (atEnd || y < 60) setHidden(false)
      else if (Math.abs(y - last) > 8) setHidden(y > last)
      last = y
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => removeEventListener('scroll', onScroll)
  }, [])
  const share = async () => {
    if (!shareUrl) return
    if (navigator.share) { try { await navigator.share({ url: shareUrl, title }) } catch { /* cancelled */ } }
    else await navigator.clipboard?.writeText(shareUrl)
  }
  const item = 'flex flex-1 flex-col items-center gap-0.5 py-1.5 text-[11px] disabled:opacity-30'
  return (
    <nav className="bar dock fixed inset-x-0 bottom-0 z-20 border-t pb-[env(safe-area-inset-bottom)]"
      style={eink ? undefined : { transform: hidden ? 'translateY(100%)' : undefined, transition: 'transform .25s ease' }}>
      <div className="flex items-stretch">
      {/* 水墨屏: big ‹ › at the two ends of the bar turn pages. */}
      {onTurn && <button aria-label="上一页" onClick={() => onTurn(-1)} className="w-16 shrink-0 border-r" style={{ borderColor: 'var(--line)' }}><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="mx-auto" aria-hidden><path d="M15 4 7 12l8 8" /></svg></button>}
      <div className="mx-auto flex min-w-0 max-w-md flex-1 px-2">
        <button className={item} disabled={!onArchive} onClick={onArchive}>{icon(archived ? ICONS.unarchive : ICONS.archive)}{archived ? '取消归档' : '归档'}</button>
        <button className={item} disabled={marks == null} onClick={onMarks}>{icon(ICONS.marks)}{marks ? `高亮 ${marks}` : '高亮'}</button>
        <button className={item} disabled={!shareUrl} onClick={() => void share()}>{icon(ICONS.share)}分享</button>
        <button className={item} disabled={!onRefetch} onClick={onRefetch}>{icon(ICONS.refetch)}重新抓取</button>
        <button className={item + ' text-red-600'} disabled={!onDelete} onClick={onDelete}>{icon(ICONS.trash)}删除</button>
      </div>
      {onTurn && <button aria-label="下一页" onClick={() => onTurn(1)} className="w-16 shrink-0 border-l" style={{ borderColor: 'var(--line)' }}><svg viewBox="0 0 24 24" width="36" height="36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="mx-auto" aria-hidden><path d="m9 4 8 8-8 8" /></svg></button>}
      </div>
    </nav>
  )
}
