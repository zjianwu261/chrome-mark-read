import { useEffect, useRef, useState } from 'react'

export type SortKey = 'added' | 'read' | 'title'
/** 最近阅读 (the usual order) goes by the reading position's timestamp. */
export const SORTS: Record<SortKey, string> = { read: '最近阅读', added: '最近添加', title: '标题' }
export const DEFAULT_SORT: SortKey = 'read'

/** ⇅ after 「标签」: the order of the list. The icon is blue unless it is the usual order. `large`: finger-sized (phone). */
export function SortMenu({ sort, onSort, large }: { sort: SortKey; onSort: (sort: SortKey) => void; large?: boolean }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    if (!open) return
    const close = () => setOpen(false)
    // A click elsewhere only closes the menu (it doesn't also open the article under it).
    const outside = (e: MouseEvent) => { if (!box.current?.contains(e.target as Node)) { e.preventDefault(); e.stopPropagation(); close() } }
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') close() }
    window.addEventListener('click', outside, true)
    window.addEventListener('keydown', esc)
    window.addEventListener('blur', close) // a click into the reader's frame
    window.addEventListener('scroll', close, { capture: true, passive: true })
    return () => { window.removeEventListener('click', outside, true); window.removeEventListener('keydown', esc); window.removeEventListener('blur', close); window.removeEventListener('scroll', close, true) }
  }, [open])
  const icon = large ? 18 : 14
  return (
    <div ref={box} className="relative flex-none">
      <button data-sort aria-haspopup="menu" aria-expanded={open} aria-label="排序" title={`排序：${SORTS[sort]}`} onClick={() => setOpen(!open)}
        className={`flex items-center justify-center rounded-md hover:bg-gray-200/70 ${large ? 'h-[30px] w-7' : 'h-[24px] w-5'} ${sort === DEFAULT_SORT ? 'text-gray-500 hover:text-gray-800' : 'text-[#2563EB]'}`}>
        <svg width={icon} height={icon} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" /></svg>
      </button>
      {open && (
        <div role="menu" aria-label="排序" className={`absolute right-0 z-40 flex flex-col rounded-lg border border-gray-200 bg-white p-1 text-gray-700 shadow-lg ${large ? 'top-9 w-36 text-[15px]' : 'top-8 w-28 text-[12px]'}`}>
          {(Object.keys(SORTS) as SortKey[]).map((k) => (
            <button key={k} role="menuitemradio" aria-checked={k === sort} onClick={() => { onSort(k); setOpen(false) }}
              className={`flex items-center justify-between rounded text-left hover:bg-gray-100 ${large ? 'px-3 py-2.5' : 'px-2 py-1'} ${k === sort ? 'font-semibold text-[#2563EB]' : ''}`}>{SORTS[k]}{k === sort && <span aria-hidden>✓</span>}</button>
          ))}
        </div>
      )}
    </div>
  )
}
