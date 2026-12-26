import { useRef, useState } from 'react'
import { useDismiss } from '../shared/useDismiss'

export type View = 'inbox' | 'done' | 'star' | 'archive'
const PLACES: [View, string][] = [['inbox', 'Inbox'], ['done', '读完'], ['star', '★ 星标'], ['archive', '归档']]

/** One button for what the list shows (「Inbox 34 ▾」, or just the tag: there's no room for both); it opens the places and, below them, the tags of the current one. The menu hangs from the header. */
export function PlaceMenu({ view, counts, tags, tag, tagged, onView, onTag }: {
  view: View; counts: Record<View, number>; tags: [string, number][]; tag?: string; /** How many pages here have the chosen tag. */ tagged: number
  onView: (view: View) => void; onTag: (tag: string | undefined) => void
}) {
  const [open, setOpen] = useState(false)
  const box = useRef<HTMLDivElement>(null)
  useDismiss(open, box, () => setOpen(false))
  const pick = (act: () => void) => { setOpen(false); act() }
  const name = PLACES.find(([v]) => v === view)![1]
  return (
    <div ref={box} className="min-w-0">
      <div className="flex h-8 items-center rounded-full border border-[#2563EB] bg-blue-50 text-[14px] text-[#2563EB]">
        <button data-place aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)} className="flex h-full min-w-0 items-center gap-1 px-2.5">
          <span className="truncate">{tag ? `#${tag}` : name}</span>
          <span className="shrink-0 text-[12px] tabular-nums opacity-70">{tag ? tagged : counts[view]}</span>
          <span className="shrink-0 text-[11px]" aria-hidden>{open ? '▴' : '▾'}</span>
        </button>
        {tag && <button onClick={() => onTag(undefined)} aria-label={`取消标签 ${tag}`} className="h-full shrink-0 pr-2.5 pl-1">✕</button>}
      </div>
      {open && (
        <div role="menu" aria-label="Inbox、读完、星标、归档和标签" className="absolute inset-x-4 top-[calc(env(safe-area-inset-top)+48px)] z-40 flex max-h-[70vh] max-w-sm flex-col rounded-xl border border-gray-200 bg-white p-1 text-[15px] text-gray-700 shadow-lg">
          {PLACES.map(([v, label]) => (
            <button key={v} data-view={v} role="menuitemradio" aria-checked={v === view} onClick={() => pick(() => onView(v))}
              className={`flex shrink-0 items-center rounded-lg px-3 py-2.5 text-left active:bg-gray-100 ${v === view ? 'bg-blue-50 font-semibold text-[#2563EB]' : ''}`}>
              <span className="flex-1">{label}</span><span className="text-[13px] font-normal tabular-nums text-gray-400">{counts[v]}</span>
            </button>
          ))}
          <div className="mt-1 min-h-0 overflow-y-auto border-t border-gray-100 px-2 pb-2 pt-2" data-tag-panel>
            <p className="mb-1.5 px-1 text-xs text-gray-400">{tags.length ? `「${name}」里的标签` : '这里的文章还没有标签。标签由电脑上的插件打：保存新文章时自动打，或在电脑上点「Inbox ▼」一次打完。'}</p>
            <div className="flex flex-wrap gap-1.5">
              {tags.map(([t, n]) => (
                <button key={t} aria-pressed={t === tag} onClick={() => pick(() => onTag(t === tag ? undefined : t))}
                  className={`rounded-full border px-2.5 py-1 text-[13px] ${t === tag ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]' : 'border-gray-200 text-gray-600'}`}>#{t} <span className="text-gray-400">{n}</span></button>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
