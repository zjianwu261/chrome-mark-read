import { useEffect, useRef, useState } from 'react'
import { setArchived, setDone, setStarred, toInbox } from '../shared/pageEdits'
import { SortMenu, type SortKey } from '../shared/SortMenu'
import { DOCS_TAG, TAG_MAX, addTags, removeTag, renameTag } from '../shared/tags'

/** Where a page is: Inbox, 读完 or 归档; ★ picks the starred ones out of all three. */
export type View = 'inbox' | 'done' | 'star' | 'archive'
export const PAGE_DRAG_TYPE = 'application/x-markread-page'

interface Props {
  /** The column is wide enough for the word next to the 刷新 icon. */
  roomy: boolean
  /** How many pages here have the chosen tag. */
  tagged: number
  syncing: boolean
  onRefresh: () => void
  view: View
  counts: Record<View, number>
  /** Tags of the pages in this view, most used first. */
  tags: [string, number][]
  tag?: string
  onView: (view: View) => void
  onTag: (tag: string | undefined) => void
  /** AI 打标签 for the pages here that have none. */
  untagged: number
  onAutoTag: () => void
  tagging: string
  sort: SortKey
  onSort: (sort: SortKey) => void
}

/** One button for what the list shows (「Inbox 34 ▼」: opens the places and the tags of the current one; pages can be dropped onto all of them), the order, and 刷新. */
export function Nav({ roomy, tagged, syncing, onRefresh, view, counts, tags, tag, onView, onTag, untagged, onAutoTag, tagging, sort, onSort }: Props) {
  const [open, setOpen] = useState(false)
  const [filter, setFilter] = useState('')
  const [draft, setDraft] = useState<string>()
  const [over, setOver] = useState<string>()
  const panel = useRef<HTMLDivElement>(null)
  useEffect(() => { setDraft(undefined); setFilter('') }, [open, tag])
  useEffect(() => {
    if (!open) return
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false) }
    addEventListener('keydown', esc)
    return () => removeEventListener('keydown', esc)
  }, [open])

  const dropProps = (key: string, act: (id: string) => void) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(key) } },
    onDragLeave: () => setOver((o) => (o === key ? undefined : o)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setOver(undefined)
      setOpen(false)
      const id = e.dataTransfer.getData(PAGE_DRAG_TYPE)
      if (id) act(id)
    },
  })
  const look = (key: string, on: boolean) => `rounded-md border px-1 py-0.5 text-[12px] whitespace-nowrap ${over === key ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
    : on ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`
  const PLACES: [View, string, string, (id: string) => void][] = [
    ['inbox', 'Inbox', '还没读完的文章', (id) => void toInbox(id)],
    ['done', '读完', '读到末尾的文章，自动进来', (id) => void setDone([id], true)],
    ['star', '★ 星标', '加了星标、想再读的文章，含已归档的', (id) => void setStarred(id, true)],
    ['archive', '归档', '暂时不看的', (id) => void setArchived([id], true)],
  ]
  const name = PLACES.find(([v]) => v === view)![1]
  const own = tag && tag !== DOCS_TAG ? tag : undefined
  const rename = async () => {
    const name = own && draft?.trim() ? await renameTag(own, draft) : undefined
    setDraft(undefined)
    if (name) onTag(name)
  }
  const shown = tags.filter(([t]) => t.toLowerCase().includes(filter.trim().toLowerCase()))

  return (
    <nav aria-label="Inbox、读完、星标、归档和标签" className="flex min-w-0 flex-1 items-center gap-1">
      <div className="flex h-[26px] min-w-0 items-center rounded-md border border-[#2563EB] bg-blue-50 text-[13px] text-[#2563EB]">
        <button data-place aria-expanded={open} title="切换 Inbox、读完、星标、归档，或按标签筛选（也可以把文章拖到这里再放进某一项）" onClick={() => setOpen(!open)}
          onDragEnter={(e) => { if (e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) setOpen(true) }} className="flex h-full min-w-0 items-center gap-1.5 px-2 font-medium">
          <span className="truncate">{name}{tag && ` · #${tag}`}</span>
          <span className="flex-none text-[11px] font-normal tabular-nums opacity-70">{tag ? tagged : counts[view]}</span>
          <span className="flex-none text-[9px]" aria-hidden>{open ? '▲' : '▼'}</span>
        </button>
        {tag && <button aria-label="取消标签筛选" title="取消标签筛选" className="h-full flex-none pl-0.5 pr-2 text-[11px]" onClick={() => onTag(undefined)}>✕</button>}
      </div>
      <SortMenu sort={sort} onSort={onSort} />
      <span className="flex-1" />
      <button data-refresh onClick={onRefresh} disabled={syncing} aria-label="刷新" title="刷新：马上和 Google Drive 同步" className="flex h-7 flex-none items-center gap-1 rounded-md px-1.5 text-[12px] hover:bg-gray-200/70 hover:text-gray-800">
        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className={syncing ? 'animate-spin' : ''} aria-hidden><path d="M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6" /></svg>
        {roomy && (syncing ? '同步中…' : '刷新')}
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} onDragOver={() => setOpen(false)} />
          <div ref={panel} data-tag-panel className="absolute inset-x-2 top-10 z-40 flex max-h-[75vh] max-w-[340px] flex-col gap-2 rounded-lg border border-gray-200 bg-white p-2 text-[12px] text-gray-700 shadow-lg">
            <div className="flex-none text-[13px]">
              {PLACES.map(([v, label, title, act]) => (
                <button key={v} data-view={v} aria-pressed={view === v} title={title} onClick={() => { onView(v); setOpen(false) }} {...dropProps(v, act)}
                  className={`flex w-full items-center rounded-md px-2 py-1.5 text-left ${over === v ? 'bg-blue-50 text-[#2563EB] outline outline-1 outline-[#2563EB]' : view === v ? 'bg-blue-50 font-semibold text-[#2563EB]' : 'hover:bg-gray-100'}`}>
                  <span className="flex-1">{label}</span><span className="text-[11px] font-normal tabular-nums text-gray-400">{counts[v]}</span>
                </button>
              ))}
            </div>
            <div className="-mb-1 flex-none border-t border-gray-200 px-1 pt-2 text-[11px] text-gray-400">「{name}」里的标签</div>
            {tags.length > 12 && (
              <input type="search" autoFocus value={filter} onChange={(e) => setFilter(e.target.value)} placeholder="找标签…" aria-label="找标签"
                onKeyDown={(e) => { if (e.key === 'Enter' && shown[0]) { onTag(shown[0][0]); setOpen(false) } }}
                className="rounded-md border border-gray-200 bg-white px-2 py-1 outline-none focus:border-[#2563EB]" />
            )}
            <div className="flex min-h-0 flex-wrap gap-1 overflow-y-auto">
              {shown.map(([t, n]) => (
                <button key={t} data-tag={t} aria-pressed={t === tag} className={look('tag:' + t, t === tag)}
                  {...(t === DOCS_TAG ? {} : dropProps('tag:' + t, (id) => void addTags({ [id]: [t] })))}
                  onClick={() => { onTag(t === tag ? undefined : t); setOpen(false) }}>#{t} <span className="text-[10.5px] tabular-nums opacity-60">{n}</span></button>
              ))}
              {!shown.length && <span className="px-1 text-gray-400">{tags.length ? '没有匹配的标签' : '这里的文章还没有标签。'}</span>}
            </div>
            <div className="flex items-center gap-3 border-t border-gray-200 pt-1.5 text-gray-500">
              {draft != null ? (
                <input autoFocus value={draft} maxLength={TAG_MAX} aria-label="标签新名称" onChange={(e) => setDraft(e.target.value)}
                  onKeyDown={(e) => { if (e.key === 'Enter') void rename(); else if (e.key === 'Escape') { e.stopPropagation(); setDraft(undefined) } }}
                  className="min-w-0 flex-1 rounded-md border border-[#2563EB] bg-white px-2 py-0.5 outline-none" />
              ) : (
                <button className="min-w-0 truncate text-[#2563EB] hover:underline disabled:text-gray-400 disabled:no-underline" disabled={!!tagging || !untagged} onClick={() => { setOpen(false); onAutoTag() }}
                  title="按标题和开头判断主题，优先用已有的标签">{tagging || (untagged ? `✨ 给 ${untagged} 篇没有标签的打标签` : '✨ 这里的文章都有标签了')}</button>
              )}
              {own && draft == null && <>
                <span className="flex-1" />
                <button className="flex-none hover:text-[#2563EB]" title="改成已有的名称就是合并" onClick={() => setDraft(own)}>重命名</button>
                <button className="flex-none hover:text-red-600" onClick={() => { if (confirm(`从所有文章上去掉标签「${own}」？文章不会被删除。`)) { setOpen(false); onTag(undefined); void removeTag(own) } }}>删除标签</button>
              </>}
            </div>
          </div>
        </>
      )}
    </nav>
  )
}
