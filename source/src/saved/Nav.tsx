import { useEffect, useRef, useState } from 'react'
import { setArchived, setDone, setStarred, toInbox } from '../shared/pageEdits'
import { DOCS_TAG, TAG_MAX, addTags, removeTag, renameTag } from '../shared/tags'

/** Where a page is: Inbox, 读完 or 归档; ★ picks the starred ones out of all three. */
export type View = 'inbox' | 'done' | 'star' | 'archive'
export const PAGE_DRAG_TYPE = 'application/x-markread-page'

interface Props {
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
  sorts: [string, string][]
  sort: string
  onSort: (sort: string) => void
}

/** Inbox / 读完 / ★ / 归档, and one button that opens the list of tags. Pages can be dropped onto all of them. */
export function Nav({ view, counts, tags, tag, onView, onTag, untagged, onAutoTag, tagging, sorts, sort, onSort }: Props) {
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
  const place = (v: View, label: string, title: string, act: (id: string) => void) => (
    <button data-view={v} aria-pressed={view === v} title={title} onClick={() => onView(v)} {...dropProps(v, act)} className={look(v, view === v)}>
      {label} <span className="text-[10.5px] tabular-nums opacity-60">{counts[v]}</span>
    </button>
  )
  const own = tag && tag !== DOCS_TAG ? tag : undefined
  const rename = async () => {
    const name = own && draft?.trim() ? await renameTag(own, draft) : undefined
    setDraft(undefined)
    if (name) onTag(name)
  }
  const shown = tags.filter(([t]) => t.toLowerCase().includes(filter.trim().toLowerCase()))

  return (
    <nav aria-label="Inbox、读完、星标、归档和标签" className="flex min-w-0 flex-1 items-center gap-[3px]">
      {place('inbox', 'Inbox', '还没读完的文章（把读完、归档的文章拖到这里放回）', (id) => void toInbox(id))}
      {place('done', '读完', '读到末尾的文章，自动进来（也可以把文章拖到这里）', (id) => void setDone([id], true))}
      {place('star', '★', '加了星标、想再读的文章，含已归档的（把文章拖到这里加星）', (id) => void setStarred(id, true))}
      {place('archive', '归档', '读完或暂时不看的（把文章拖到这里归档）', (id) => void setArchived([id], true))}
      <button data-tags aria-expanded={open} title="按标签筛选、排序、AI 打标签" className={`flex-none ${look('tags', !!tag)}`} onClick={() => setOpen(!open)}
        onDragEnter={(e) => { if (e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) setOpen(true) }}>标签</button>
      {open && (
        <>
          <div className="fixed inset-0 z-30" onClick={() => setOpen(false)} onDragOver={() => setOpen(false)} />
          <div ref={panel} data-tag-panel className="absolute inset-x-2 top-10 z-40 flex max-h-[60vh] flex-col gap-2 rounded-lg border border-gray-200 bg-white p-2 text-[12px] text-gray-700 shadow-lg">
            <div className="flex items-center gap-3 text-gray-500" role="radiogroup" aria-label="排序">
              <span className="text-gray-400">排序</span>
              {sorts.map(([k, label]) => <button key={k} role="radio" aria-checked={k === sort} className={k === sort ? 'font-semibold text-[#2563EB]' : 'hover:text-[#2563EB]'} onClick={() => { onSort(k); setOpen(false) }}>{label}</button>)}
            </div>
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
