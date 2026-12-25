import { useEffect, useRef, useState } from 'react'
import { FOLDER_MAX, createFolder, deleteFolder, moveToFolder, renameFolder, setArchived, setRating } from '../shared/folders'

/** What the list shows: ALL everything, UNFILED (Inbox) pages without a folder (files: DOCS), one of the categories below, or a folder's name. */
export const ALL = '*'
export const UNFILED = ''
/** Categories: names no real folder can have. */
export const ARCHIVE = '\u0000archive'
/** 5-star pages (archived ones included). */
export const FIVE = '\u0000five'
/** PDFs and e-books without a folder. */
export const DOCS = '\u0000docs'
export const CATEGORIES = [UNFILED, ALL, DOCS, FIVE, ARCHIVE]
export const isFolderName = (v: string | undefined): v is string => !!v && !CATEGORIES.includes(v)

export const PAGE_DRAG_TYPE = 'application/x-markread-page'
/** Also set while dragging a PDF / book: out of a folder it goes back to 「PDF·书」, an article to Inbox. */
export const DOC_DRAG_TYPE = 'application/x-markread-doc'

interface Props {
  folders: string[]
  /** Pages per category and folder. */
  counts: Record<string, number>
  selected: string
  onSelect: (view: string) => void
}

/** Categories and folders as one compact group of chips. Pages can be dropped onto most of them; ⋯ on the selected folder renames / deletes it. */
export function Nav({ folders, counts, selected, onSelect }: Props) {
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState('')
  const [menu, setMenu] = useState<{ x: number; y: number }>()
  const [dropOver, setDropOver] = useState<string>()
  const box = useRef<HTMLElement>(null)
  useEffect(() => { setRenaming(false); setMenu(undefined); box.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: 'nearest' }) }, [selected])

  const accepts = (target: string, types: readonly string[]) => types.includes(PAGE_DRAG_TYPE)
    && (target === UNFILED ? !types.includes(DOC_DRAG_TYPE) : target === DOCS ? types.includes(DOC_DRAG_TYPE) : true)
  const dropProps = (target: string) => ({
    onDragOver: (e: React.DragEvent) => { if (accepts(target, e.dataTransfer.types)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropOver(target) } },
    onDragLeave: () => setDropOver((d) => (d === target ? undefined : d)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setDropOver(undefined)
      const id = e.dataTransfer.getData(PAGE_DRAG_TYPE)
      if (id) void (target === FIVE ? setRating(id, 5) : target === ARCHIVE ? setArchived([id], true) : moveToFolder([id], isFolderName(target) ? target : undefined))
    },
  })

  const finish = async (save: boolean) => {
    const name = !save || !draft.trim() ? undefined : creating ? await createFolder(draft) : await renameFolder(selected, draft)
    setCreating(false)
    setRenaming(false)
    setDraft('')
    if (name) onSelect(name)
  }
  const remove = async () => {
    const n = counts[selected] ?? 0
    setMenu(undefined)
    if (!confirm(`删除文件夹「${selected}」？${n ? `里面的 ${n} 篇回到「Inbox」或「PDF·书」，不会被删除。` : ''}`)) return
    await deleteFolder(selected)
    onSelect(UNFILED)
  }
  const input = (
    <input key="name" autoFocus value={draft} maxLength={FOLDER_MAX} placeholder="文件夹名称" aria-label="文件夹名称"
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') void finish(true); else if (e.key === 'Escape') void finish(false) }}
      onBlur={() => void finish(true)}
      className="w-24 rounded-md border border-[#2563EB] bg-white px-1.5 py-0.5 text-[12px] outline-none" />
  )

  const chip = (v: string, label: string, title: string, drop = true) => {
    const on = selected === v
    return (
      <span key={v} className={`inline-flex max-w-full items-center rounded-md border text-[12px] ${dropOver === v ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
        : on ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`}>
        <button data-view={label} aria-pressed={on} title={title} onClick={() => onSelect(v)} {...(drop ? dropProps(v) : {})}
          className="flex min-w-0 items-baseline gap-1 px-1.5 py-0.5">
          <span className="min-w-0 truncate">{label}</span>
          <span className="flex-none text-[10.5px] tabular-nums opacity-60">{counts[v] ?? 0}</span>
        </button>
        {on && isFolderName(v) && (
          <button aria-label="文件夹操作" title="重命名 / 删除文件夹" className="flex-none py-0.5 pr-1.5 leading-none opacity-80 hover:opacity-100"
            onClick={(e) => { const r = e.currentTarget.getBoundingClientRect(); setMenu(menu ? undefined : { x: Math.max(8, r.right - 96), y: r.bottom + 4 }) }}>⋯</button>
        )}
      </span>
    )
  }

  return (
    <nav ref={box} aria-label="分类和文件夹" className="flex max-h-[80px] flex-wrap items-center gap-1 overflow-y-auto">
      {chip(UNFILED, 'Inbox', '还没放进文件夹的文章')}
      {chip(ALL, '全部', '所有没有归档的文章', false)}
      {chip(DOCS, 'PDF·书', '还没放进文件夹的 PDF 和电子书，以及转成网页的版本。在 ⚙ 设置里导入')}
      {folders.map((f) => renaming && f === selected ? input : chip(f, f, `文件夹「${f}」（可把文章拖到这里）`))}
      {creating ? input : (
        <button onClick={() => { setDraft(''); setRenaming(false); setCreating(true) }} title="新建文件夹" aria-label="新建文件夹"
          className="rounded-md border border-dashed border-gray-300 px-1.5 py-0.5 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]">＋</button>
      )}
      {chip(FIVE, '★', '打了五星的文章（含已归档的；可把文章拖到这里打五星）')}
      {chip(ARCHIVE, '归档', '归档的文章不在「全部」和文件夹里显示（可把文章拖到这里归档）')}
      {menu && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setMenu(undefined)} />
          <div role="menu" className="fixed z-50 w-24 rounded-lg border border-gray-200 bg-white py-1 text-[12px] text-gray-700 shadow-lg" style={{ left: menu.x, top: menu.y }}>
            <button role="menuitem" className="block w-full px-3 py-1 text-left hover:bg-gray-100" onClick={() => { setMenu(undefined); setDraft(selected); setRenaming(true) }}>重命名</button>
            <button role="menuitem" className="block w-full px-3 py-1 text-left hover:bg-gray-100 hover:text-red-600" onClick={() => void remove()}>删除文件夹</button>
          </div>
        </>
      )}
    </nav>
  )
}
