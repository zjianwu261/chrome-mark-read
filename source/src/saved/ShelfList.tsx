import { useState } from 'react'
import type { SavedPageEntry } from '../shared/messages'
import { SHELF_MAX, type groupByShelf } from '../shared/shelves'
import { PAGE_DRAG_TYPE } from './Nav'

interface Props {
  groups: ReturnType<typeof groupByShelf>
  /** The page being read: its folder is marked, also while closed. */
  current?: string
  open: string[]
  onOpen: (open: string[]) => void
  /** The name field is open: for a new folder, or one to put this page into. */
  naming?: { page?: string }
  onNaming: (naming: { page?: string } | undefined) => void
  onCreate: (name: string) => void
  onRename: (from: string, to: string) => void
  onRemove: (name: string) => void
  onDropPage: (id: string, shelf: string | undefined) => void
  card: (p: SavedPageEntry) => React.ReactNode
}

function NameField({ initial = '', label, onDone }: { initial?: string; label: string; onDone: (name?: string) => void }) {
  const [v, setV] = useState(initial)
  return (
    <input autoFocus value={v} maxLength={SHELF_MAX} placeholder={label} aria-label={label} onChange={(e) => setV(e.target.value)} onBlur={() => onDone()}
      onKeyDown={(e) => { if (e.nativeEvent.isComposing) return; if (e.key === 'Enter') onDone(v.trim() || undefined); else if (e.key === 'Escape') onDone() }}
      className="h-6 min-w-0 flex-1 rounded-md border border-[#2563EB] bg-white px-2 text-[12px] text-gray-800 outline-none" />
  )
}

/** 「★ 星标」 and 「归档」: folders that open and close, then the pages in none. Pages can be dragged onto either. */
export function ShelfList({ groups, current, open, onOpen, naming, onNaming, onCreate, onRename, onRemove, onDropPage, card }: Props) {
  const [renaming, setRenaming] = useState<string>()
  const [over, setOver] = useState<string>()
  const { shelves, loose } = groups
  const names = shelves.map(([n]) => n)
  const allOpen = names.every((n) => open.includes(n))
  const drop = (key: string, shelf: string | undefined) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setOver(key) } },
    onDragLeave: (e: React.DragEvent) => { if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setOver((o) => (o === key ? undefined : o)) },
    onDrop: (e: React.DragEvent) => {
      const id = e.dataTransfer.getData(PAGE_DRAG_TYPE)
      setOver(undefined)
      if (id) { e.preventDefault(); onDropPage(id, shelf) }
    },
  })
  const ring = (key: string) => over === key ? 'bg-blue-50 outline outline-1 outline-[#2563EB]' : ''
  const small = 'flex-none rounded px-1 text-[11px] text-gray-500 hover:text-[#2563EB]'
  return (
    <>
      <div className="mb-1 flex h-6 items-center gap-2">
        {naming ? <NameField key={naming.page ?? ''} label={naming.page ? '放进新文件夹：输入名称，回车' : '新文件夹的名称，回车确定'} onDone={(n) => { onNaming(undefined); if (n) onCreate(n) }} />
          : <button data-new-shelf className={small} onClick={() => onNaming({})}>＋ 新建文件夹</button>}
        {!naming && <span className="flex-1" />}
        {names.length > 1 && !naming && <button data-all-shelves className={small} onClick={() => onOpen(allOpen ? open.filter((n) => !names.includes(n)) : [...new Set([...open, ...names])])}>{allOpen ? '全部收起' : '全部展开'}</button>}
      </div>
      {shelves.map(([name, pages]) => {
        const isOpen = open.includes(name)
        const here = !!current && pages.some((p) => p.id === current)
        return (
          <section key={name} data-shelf={name} className={`mb-1 rounded-lg ${ring('f:' + name)}`} {...drop('f:' + name, name)}>
            <div className="group flex h-8 items-center gap-1 rounded-lg border border-gray-200 bg-white pr-1 text-[13px] hover:border-gray-300">
              {renaming === name ? <span className="flex min-w-0 flex-1 px-1"><NameField initial={name} label="文件夹名称" onDone={(n) => { setRenaming(undefined); if (n && n !== name) onRename(name, n) }} /></span> : <>
                <button aria-expanded={isOpen} title={here ? `「${name}」：正在读的文章在这里` : name} onClick={() => onOpen(isOpen ? open.filter((n) => n !== name) : [...open, name])}
                  className={`flex h-full min-w-0 flex-1 items-center gap-1.5 px-2 text-left font-medium ${here ? 'text-[#2563EB]' : ''}`}>
                  <span className="w-2.5 flex-none text-[9px] text-gray-400" aria-hidden>{isOpen ? '▼' : '▶'}</span>
                  <span className="truncate">📁 {name}</span>
                  <span className="flex-none text-[11px] font-normal tabular-nums text-gray-400">{pages.length}</span>
                </button>
                <span className="hidden flex-none group-focus-within:block group-hover:block">
                  <button className={small} title="改成已有的名称就是合并" onClick={() => setRenaming(name)}>改名</button>
                  <button className={`${small} hover:!text-red-600`} title="只删文件夹，里面的文章不会被删除" onClick={() => onRemove(name)}>删除</button>
                </span>
              </>}
            </div>
            {isOpen && (pages.length ? <ul className="ml-2 mt-1 space-y-1 border-l-2 border-gray-200 pb-1 pl-2">{pages.map(card)}</ul>
              : <p className="px-4 py-2 text-[11.5px] text-gray-400">空的。把文章拖进来，或点文章上的「⋯」选这个文件夹。</p>)}
          </section>
        )
      })}
      {/* Stays there while empty: the place to drag a page out of its folder. */}
      <section data-shelf="" className={`rounded-lg ${ring('loose')}`} {...drop('loose', undefined)}>
        {!!shelves.length && <p className="px-1 pb-1 pt-1.5 text-[11px] text-gray-400">未放进文件夹 {loose.length}</p>}
        <ul className="space-y-1">{loose.map(card)}</ul>
      </section>
    </>
  )
}
