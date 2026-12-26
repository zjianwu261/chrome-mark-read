/**
 * The star: "I want to read this again"; a starred page is not in Inbox (places.ts). Kept in the record's `rating` as 5 (the former 1–5 stars: 5 = starred,
 * lower ratings are left in the records but mean nothing now), so older versions and the sync go on working.
 */
export const STARRED = 5
export const isStarred = (p: { rating?: number }) => p.rating === STARRED

export function StarIcon({ on, size = 14 }: { on: boolean; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden><path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.7 4.9 17.5 6 11.8 1.7 7.8l5.8-.7z"
      fill={on ? '#F59E0B' : 'none'} stroke={on ? '#F59E0B' : 'currentColor'} strokeWidth="1.5" strokeLinejoin="round" /></svg>
  )
}

/** Star on / off. */
export function StarButton({ on, onChange, size = 14, label = false, className = '', style }: {
  on: boolean; onChange: (on: boolean) => void; size?: number; label?: boolean; className?: string; style?: React.CSSProperties
}) {
  return (
    <button type="button" aria-pressed={on} aria-label="星标" title={on ? '取消星标' : '加星标：想反复读的，离开 Inbox，在「★ 星标」里找'} style={style}
      className={`inline-flex items-center gap-1 ${className}`} onClick={(e) => { e.stopPropagation(); onChange(!on) }}>
      <StarIcon on={on} size={size} />{label && (on ? '已加星' : '星标')}
    </button>
  )
}
