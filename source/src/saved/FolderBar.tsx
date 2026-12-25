import { useState } from 'react'
import { FOLDER_MAX, createFolder, deleteFolder, moveToFolder, renameFolder, setArchived, setRating } from '../shared/folders'

/** Folder filter values: ALL shows everything, UNFILED pages without a folder, anything else a folder name. */
export const ALL = '*'
export const UNFILED = ''
/** Pseudo-folder for archived pages (a name no real folder can have). */
export const ARCHIVE = '\u0000archive'
/** Pseudo-folder for 5-star pages (archived ones included). */
export const FIVE = '\u0000five'
/** Pseudo-folder for local PDFs and e-books. */
export const DOCS = '\u0000docs'
export const PAGE_DRAG_TYPE = 'application/x-markread-page'

interface Props {
  folders: string[]
  counts: Record<string, number>
  total: number
  archivedCount: number
  fiveCount: number
  docsCount: number
  selected: string
  onSelect: (folder: string) => void
}

/** Chips for 全部 / Inbox / folders, plus create / rename / delete. Pages can be dropped onto a chip. */
export function FolderBar({ folders, counts, total, archivedCount, fiveCount, docsCount, selected, onSelect }: Props) {
  const [creating, setCreating] = useState(false)
  const [renaming, setRenaming] = useState(false)
  const [draft, setDraft] = useState('')
  const [dropOver, setDropOver] = useState<string>()

  const chip = (on: boolean, over: boolean) =>
    `max-w-full truncate rounded-full border px-2.5 py-0.5 text-[12px] ${over ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
      : on ? 'border-[#2563EB] bg-[#2563EB] text-white' : 'border-gray-200 bg-white text-gray-600 hover:border-gray-300'}`

  const dropProps = (target: string) => target === ALL || target === DOCS ? {} : {
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropOver(target) } },
    onDragLeave: () => setDropOver((d) => (d === target ? undefined : d)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setDropOver(undefined)
      const id = e.dataTransfer.getData(PAGE_DRAG_TYPE)
      if (id) void (target === FIVE ? setRating(id, 5) : target === ARCHIVE ? setArchived([id], true) : moveToFolder([id], target || undefined))
    },
  }

  const submitCreate = async () => {
    const name = await createFolder(draft)
    setCreating(false)
    setDraft('')
    if (name) onSelect(name)
  }
  const submitRename = async () => {
    const name = await renameFolder(selected, draft)
    setRenaming(false)
    setDraft('')
    if (name) onSelect(name)
  }
  const remove = async () => {
    const n = counts[selected] ?? 0
    if (!confirm(`删除文件夹「${selected}」？${n ? `里面的 ${n} 篇会移到「Inbox」，不会被删除。` : ''}`)) return
    await deleteFolder(selected)
    onSelect(ALL)
  }

  const input = (onSubmit: () => void, onCancel: () => void, placeholder: string) => (
    <input autoFocus value={draft} maxLength={FOLDER_MAX} placeholder={placeholder}
      onChange={(e) => setDraft(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') onSubmit(); else if (e.key === 'Escape') onCancel() }}
      onBlur={() => (draft.trim() ? onSubmit() : onCancel())}
      className="w-28 rounded-full border border-[#2563EB] bg-white px-2.5 py-0.5 text-[12px] outline-none" />
  )

  const isFolder = selected !== ALL && selected !== UNFILED && selected !== ARCHIVE && selected !== FIVE && selected !== DOCS
  return (
    <div className="mb-2">
      <div className="flex flex-wrap items-center gap-1.5">
        <button className={chip(selected === ALL, false)} onClick={() => onSelect(ALL)}>全部 {total}</button>
        {(folders.length > 0 || (counts[UNFILED] ?? 0) < total) && (
          <button className={chip(selected === UNFILED, dropOver === UNFILED)} onClick={() => onSelect(UNFILED)} {...dropProps(UNFILED)}
            title="还没归类（没有放进文件夹）的文章">Inbox {counts[UNFILED] ?? 0}</button>
        )}
        {folders.map((f) => (
          renaming && f === selected
            ? <span key={f}>{input(() => void submitRename(), () => { setRenaming(false); setDraft('') }, '新名称')}</span>
            : <button key={f} className={chip(selected === f, dropOver === f)} onClick={() => onSelect(f)} {...dropProps(f)}
                onDoubleClick={() => { onSelect(f); setDraft(f); setRenaming(true) }} title={`${f}（双击重命名，可把文章拖到这里）`}>
                {f} {counts[f] ?? 0}
              </button>
        ))}
        <button className={chip(selected === DOCS, false)} onClick={() => onSelect(DOCS)}
          title="导入的 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ），以及转成网页的版本">📚 PDF / 电子书 {docsCount}</button>
        <button className={chip(selected === FIVE, dropOver === FIVE)} onClick={() => onSelect(FIVE)} {...dropProps(FIVE)}
          title="打了五星的文章（含已归档的；可把文章拖到这里打五星）">★ 五星 {fiveCount}</button>
        <button className={chip(selected === ARCHIVE, dropOver === ARCHIVE)} onClick={() => onSelect(ARCHIVE)} {...dropProps(ARCHIVE)}
          title="归档的文章不在「全部」和文件夹里显示（可把文章拖到这里归档）">🗄 归档 {archivedCount}</button>
        {creating
          ? input(() => void submitCreate(), () => { setCreating(false); setDraft('') }, '文件夹名称')
          : <button className="rounded-full border border-dashed border-gray-300 px-2.5 py-0.5 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]"
              onClick={() => { setDraft(''); setCreating(true) }}>＋ 文件夹</button>}
      </div>
      {isFolder && !renaming && (
        <div className="mt-1.5 flex gap-3 text-[11px] text-gray-500">
          <button className="hover:text-[#2563EB]" onClick={() => { setDraft(selected); setRenaming(true) }}>重命名</button>
          <button className="hover:text-red-600" onClick={() => void remove()}>删除文件夹</button>
        </div>
      )}
    </div>
  )
}
