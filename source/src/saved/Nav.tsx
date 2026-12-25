import { useState } from 'react'
import { FOLDER_MAX, createFolder, moveToFolder, setArchived, setRating } from '../shared/folders'

/** What the left column shows: ALL everything, UNFILED (Inbox) pages without a folder, one of the categories below, or a folder's name. */
export const ALL = '*'
export const UNFILED = ''
/** Categories: names no real folder can have. */
export const ARCHIVE = '\u0000archive'
/** 5-star pages (archived ones included). */
export const FIVE = '\u0000five'
/** Local PDFs and e-books. */
export const DOCS = '\u0000docs'
/** Not pages: highlights and explanations, the lookup history. */
export const MARKS = '\u0000marks'
export const HISTORY = '\u0000history'
export const CATEGORIES = [UNFILED, ALL, DOCS, FIVE, ARCHIVE, MARKS, HISTORY]
export const isFolderName = (v: string | undefined): v is string => !!v && !CATEGORIES.includes(v)

export const PAGE_DRAG_TYPE = 'application/x-markread-page'

/** The name shown above the list. */
export const viewName = (v: string) =>
  ({ [ALL]: '全部', [UNFILED]: 'Inbox', [DOCS]: 'PDF / 电子书', [FIVE]: '五星', [ARCHIVE]: '归档', [MARKS]: '高亮与解释', [HISTORY]: '查询记录' })[v] ?? v

interface Props {
  folders: string[]
  /** Pages per folder, plus one entry per category that has a count. */
  counts: Record<string, number>
  selected: string
  onSelect: (view: string) => void
}

/** Left column navigation: the fixed categories in a grid, the folders below. Pages can be dropped onto most of them. */
export function Nav({ folders, counts, selected, onSelect }: Props) {
  const [draft, setDraft] = useState<string>()
  const [dropOver, setDropOver] = useState<string>()

  const dropProps = (target: string) => ({
    onDragOver: (e: React.DragEvent) => { if (e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) { e.preventDefault(); e.dataTransfer.dropEffect = 'move'; setDropOver(target) } },
    onDragLeave: () => setDropOver((d) => (d === target ? undefined : d)),
    onDrop: (e: React.DragEvent) => {
      e.preventDefault()
      setDropOver(undefined)
      const id = e.dataTransfer.getData(PAGE_DRAG_TYPE)
      if (id) void (target === FIVE ? setRating(id, 5) : target === ARCHIVE ? setArchived([id], true) : moveToFolder([id], target || undefined))
    },
  })
  const look = (v: string) => dropOver === v ? 'border-[#2563EB] bg-blue-50 text-[#2563EB]'
    : selected === v ? 'border-[#2563EB] bg-white font-medium text-[#2563EB] shadow-sm' : 'border-transparent text-gray-600 hover:bg-gray-200/70'

  const category = (v: string, label: string, title: string, drop = false) => (
    <button key={v} data-view={label} aria-pressed={selected === v} title={title} onClick={() => onSelect(v)} {...(drop ? dropProps(v) : {})}
      className={`flex min-w-0 items-baseline justify-center gap-1 rounded-lg border px-1 py-1.5 text-[13px] ${look(v)}`}>
      <span className="min-w-0 truncate">{label}</span>
      {counts[v] != null && <span className="flex-none text-[11px] font-normal tabular-nums text-gray-400">{counts[v]}</span>}
    </button>
  )

  const create = async () => {
    const name = await createFolder(draft ?? '')
    setDraft(undefined)
    if (name) onSelect(name)
  }

  return (
    <nav aria-label="分类和文件夹">
      <div className="grid gap-0.5" style={{ gridTemplateColumns: 'repeat(auto-fill, minmax(72px, 1fr))' }}>
        {category(UNFILED, 'Inbox', '还没归类（没有放进文件夹）的文章', true)}
        {category(ALL, '全部', '所有没有归档的文章')}
        {category(DOCS, 'PDF·书', '导入的 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ），以及转成网页的版本。在设置里导入')}
        {category(FIVE, '★ 五星', '打了五星的文章（含已归档的；可把文章拖到这里打五星）', true)}
        {category(ARCHIVE, '归档', '归档的文章不在「全部」和文件夹里显示（可把文章拖到这里归档）', true)}
        {category(MARKS, '高亮', '划线、笔记和保存的解释')}
        {category(HISTORY, '查询记录', '查过的词和 AI 解释')}
      </div>
      <div className="mt-1.5 flex max-h-[92px] flex-wrap items-center gap-1 overflow-y-auto border-t border-gray-200 pt-1.5">
        {folders.map((f) => (
          <button key={f} aria-pressed={selected === f} onClick={() => onSelect(f)} {...dropProps(f)} title={`${f}（可把文章拖到这里）`}
            className={`flex max-w-full items-center gap-1 rounded-lg border px-2 py-1 text-[12.5px] ${look(f)}`}>
            <span aria-hidden>📁</span>
            <span className="min-w-0 truncate">{f}</span>
            <span className="flex-none text-[11px] font-normal tabular-nums text-gray-400">{counts[f] ?? 0}</span>
          </button>
        ))}
        {draft != null ? (
          <input autoFocus value={draft} maxLength={FOLDER_MAX} placeholder="文件夹名称"
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') void create(); else if (e.key === 'Escape') setDraft(undefined) }}
            onBlur={() => (draft.trim() ? void create() : setDraft(undefined))}
            className="w-28 rounded-lg border border-[#2563EB] bg-white px-2 py-1 text-[12.5px] outline-none" />
        ) : (
          <button onClick={() => setDraft('')} title="新建文件夹"
            className="rounded-lg px-2 py-1 text-[12.5px] text-gray-400 hover:bg-gray-200/70 hover:text-gray-700">＋ 新建文件夹</button>
        )}
      </div>
    </nav>
  )
}
