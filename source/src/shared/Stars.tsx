/** 1–5 star rating of an article. Clicking the current rating again clears it. Read-only without onChange. */
export function Stars({ value, onChange, size = 14, className = '' }: { value?: number; onChange?: (v: number | undefined) => void; size?: number; className?: string }) {
  const v = value ?? 0
  return (
    <span className={`inline-flex items-center ${className}`} role={onChange ? 'radiogroup' : 'img'} aria-label={v ? `${v} 星` : '未评分'}
      onClick={(e) => e.stopPropagation()}>
      {[1, 2, 3, 4, 5].map((n) => {
        const on = n <= v
        const star = <svg width={size} height={size} viewBox="0 0 20 20" aria-hidden><path d="M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.7 4.9 17.5 6 11.8 1.7 7.8l5.8-.7z"
          fill={on ? '#F59E0B' : 'none'} stroke={on ? '#F59E0B' : 'currentColor'} strokeOpacity={on ? 1 : 0.45} strokeWidth="1.4" strokeLinejoin="round" /></svg>
        return onChange
          ? <button key={n} type="button" role="radio" aria-checked={n === v} aria-label={`${n} 星`} title={n === v ? '再点一次清除评分' : `${n} 星`}
              className="p-[1px] leading-none" onClick={() => onChange(n === v ? undefined : n)}>{star}</button>
          : <span key={n} className="p-[1px] leading-none">{star}</span>
      })}
    </span>
  )
}
