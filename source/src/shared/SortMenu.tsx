import { useRef, useState } from 'react'
import { useDismiss } from './useDismiss'

export type SortKey = 'added' | 'read' | 'title'
/** 最近阅读 (the usual order) goes by the reading position's timestamp. */
export const SORTS: Record<SortKey, string> = { read: '最近阅读', added: '最近添加', title: '标题' }
const SORT_SHORT: Record<SortKey, string> = { read: '阅读', added: '添加', title: '标题' }
export const DEFAULT_SORT: SortKey = 'read'

/** ⇅ + current sort mode after 「Inbox」: the order of the list. Blue unless it is the usual order. `large`: finger-sized (phone). */
export function SortMenu({ sort, onSort, large, compact = false }: { sort: SortKey; onSort: (sort: SortKey) => void; large?: boolean; compact?: boolean }) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(open, box, () => setOpen(false))
  const icon = large ? 18 : 14
  return (
    <div ref={box} className="relative flex-none">
      <button data-sort aria-haspopup="menu" aria-expanded={open} aria-label={`排序：${SORTS[sort]}`} title={`排序：${SORTS[sort]}`} onClick={() => setOpen(!open)}
        className={`flex items-center justify-center rounded-md hover:bg-gray-200/70 ${large ? 'h-10 gap-1 px-2 text-[13px]' : 'h-[24px] gap-0.5 px-1.5 text-[11.5px]'} ${sort === DEFAULT_SORT ? 'text-gray-500 hover:text-gray-800' : 'text-[#2563EB]'}`}>
        <svg width={icon} height={icon} className="flex-none" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M7 4v16M3 16l4 4 4-4M17 20V4M13 8l4-4 4 4" /></svg>
        <span className="whitespace-nowrap">{compact ? SORT_SHORT[sort] : SORTS[sort]}</span>
      </button>
      {open && (
        <div role="menu" aria-label="排序" className={`absolute z-40 flex flex-col rounded-lg border border-gray-200 bg-white p-1 text-gray-700 shadow-lg ${large ? 'right-0 top-11 w-36 text-[15px]' : 'left-0 top-8 w-28 text-[12px]'}`}>
          {(Object.keys(SORTS) as SortKey[]).map((k) => (
            <button key={k} role="menuitemradio" aria-checked={k === sort} onClick={() => { onSort(k); setOpen(false) }}
              className={`flex items-center justify-between rounded text-left hover:bg-gray-100 ${large ? 'px-3 py-2.5' : 'px-2 py-1'} ${k === sort ? 'font-semibold text-[#2563EB]' : ''}`}>{SORTS[k]}{k === sort && <span aria-hidden>✓</span>}</button>
          ))}
        </div>
      )}
    </div>
  )
}
