import { useState } from 'react'
import { fileBadge, isDocEntry, isFileEntry } from '../shared/books'
import { setArchived, setDone, setStarred } from '../shared/pageEdits'
import type { SavedPageEntry } from '../shared/messages'
import { READ_DONE, isDone } from '../shared/readPos'
import { setShelf, shelfOf } from '../shared/shelves'
import { StarButton, StarIcon, isStarred } from '../shared/Star'
import { countTags, setTags, tagsOf } from '../shared/tags'
import { PAGE_DRAG_TYPE } from './Nav'

const day = (iso: string) => new Date(iso).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })
const full = (iso: string) => new Date(iso).toLocaleString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })
export function formatSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

interface Props {
  page: SavedPageEntry
  /** Being read on the right. */
  active: boolean
  /** Tags in use, for completion. */
  knownTags: ReturnType<typeof countTags>
  onTag: (tag: string) => void
  /** Folders to put it into (only in 「★ 星标」 and 「归档」); picking a new one asks for its name. */
  shelves?: string[]
  onNewShelf?: () => void
  /** Fraction read (0–1), and when it was last read (shown instead of the date when sorting by that). */
  progress: number
  readAt?: number
  /** Its text is kept on this computer. */
  local: boolean
  connected: boolean
  /** Progress or failure of 重新抓取 / 转成网页. */
  task?: string
  onOpen: () => void
  onDelete: () => void
  onRefetch: () => void
  onConvert: () => void
}

/** One entry of the list: title, one line of facts; the actions float over that line on hover, so nothing moves. */
export function PageCard({ page: p, active, knownTags, onTag, shelves, onNewShelf, progress, readAt, local, connected, task, onOpen, onDelete, onRefetch, onConvert }: Props) {
  const btn = 'whitespace-nowrap rounded px-1.5 py-0.5 hover:bg-gray-100'
  const done = isDone(p, progress)
  const busy = !!task && !task.includes('失败')
  const tags = tagsOf(p)
  const [draft, setDraft] = useState<string>()
  const saveTags = () => { if (draft != null) void setTags({ [p.id]: draft.split(/[,，、\s#＃]+/) }); setDraft(undefined) }
  const more = (v: string) => {
    if (v === 'refetch') onRefetch()
    else if (v === 'convert') onConvert()
    else if (v === 'new-shelf') onNewShelf?.()
    else if (v === 'no-shelf') void setShelf(p.id, undefined)
    else if (v.startsWith('shelf:')) void setShelf(p.id, v.slice(6))
    else if (v === 'drive') window.open(`https://drive.google.com/file/d/${p.driveFileId}/view`, '_blank', 'noreferrer')
  }
  return (
    <li data-page={p.id} onClick={onOpen} aria-current={active || undefined}
      draggable onDragStart={(e) => { e.dataTransfer.setData(PAGE_DRAG_TYPE, p.id); e.dataTransfer.effectAllowed = 'move' }}
      className={`relative cursor-pointer scroll-my-1 overflow-hidden rounded-lg border px-2.5 py-1.5 ${active ? 'border-[#2563EB] bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
      {active && <div className="absolute bottom-0 left-0 top-0 w-1 bg-[#2563EB]" aria-hidden />}
      {progress > 0.01 && (
        <div className={`absolute bottom-0 left-0 h-[2px] ${progress >= READ_DONE ? 'bg-emerald-400' : 'bg-[#2563EB]/60'}`} style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }} aria-hidden />
      )}
      <div className={`line-clamp-2 text-[13px] font-semibold leading-snug ${active ? 'text-[#2563EB]' : ''}`} title={p.title}>{p.title}</div>
      <div className="mt-0.5 flex h-[18px] items-center gap-x-2 overflow-hidden whitespace-nowrap text-[11px] text-gray-500">
        {active && <span className="rounded bg-[#2563EB] px-1 font-medium text-white">正在读</span>}
        {isDocEntry(p) && <span className="rounded bg-red-50 px-1 font-medium text-red-600">{fileBadge(p)}</span>}
        {tags.slice(0, 2).map((t) => <button key={t} title={`只看标签「${t}」`} className="max-w-[90px] flex-none truncate text-[#2563EB] hover:underline" onClick={(e) => { e.stopPropagation(); onTag(t) }}>#{t}</button>)}
        {tags.length > 2 && <span className="flex-none text-gray-400" title={tags.slice(2).join('、')}>+{tags.length - 2}</span>}
        {p.pending && <span className="rounded bg-amber-50 px-1 text-amber-700" title={connected ? (p.uploadError ? `上传失败，会自动重试：${p.uploadError}` : '等待下次同步上传') : '还没连接 Google Drive，正文只存在这台电脑上；连接后自动上传'}>待上传</span>}
        {isStarred(p) && <span className="flex-none" title="已加星"><StarIcon on size={12} /></span>}
        {done ? <span className="text-emerald-600">已读完</span>
          : progress > 0.01 ? <span className="text-[#2563EB]">{Math.round(progress * 100)}%</span> : null}
        <span title={`保存于 ${full(p.savedAt)}${p.size ? `，${formatSize(p.size)}` : ''}${p.driveFileId ? '，已上传到 Google Drive' : ''}`}>{readAt ? `读于 ${day(new Date(readAt).toISOString())}` : day(p.savedAt)}</span>
        {p.siteName && <span className="min-w-0 truncate">{p.siteName}</span>}
        {!local && p.driveFileId && <span className="rounded bg-gray-100 px-1" title="正文在 Google Drive 上，打开时下载到这台电脑">未下载</span>}
        {!p.driveFileId && !p.pending && !isFileEntry(p) && <span className="rounded bg-gray-100 px-1" title="Drive 上没有这篇的文件，打开时会重新读取原网页">仅原网页</span>}
      </div>
      {draft != null && (
        <div onClick={(e) => e.stopPropagation()} className="mt-1" data-tag-editor>
          <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="标签" placeholder="标签，用逗号分开"
            onKeyDown={(e) => { if (e.key === 'Enter') saveTags(); else if (e.key === 'Escape') setDraft(undefined) }}
            className="w-full rounded-md border border-[#2563EB] bg-white px-2 py-0.5 text-[12px] outline-none" />
          {/* mousedown keeps the field focused */}
          <div className="mt-1 flex max-h-[44px] flex-wrap gap-1 overflow-hidden text-[11px]" onMouseDown={(e) => e.preventDefault()}>
            {knownTags.map(([t]) => t).filter((t) => !tagsOf({ tags: draft.split(/[,，、\s#＃]+/) }).includes(t)).slice(0, 12).map((t) => (
              <button key={t} className="rounded border border-gray-200 px-1 text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]" onClick={() => setDraft([...tagsOf({ tags: draft.split(/[,，、\s#＃]+/) }), t].join('，'))}>#{t}</button>
            ))}
            <button className="ml-auto rounded bg-[#2563EB] px-2 text-white" onClick={saveTags}>保存</button>
          </div>
        </div>
      )}
      <div hidden={draft != null} onClick={(e) => e.stopPropagation()} data-card-actions
        className="absolute bottom-1 right-1 card-actions items-center gap-0.5 rounded-md border border-gray-200 bg-white px-1 text-[11px] text-gray-500 shadow-sm">
        <StarButton on={isStarred(p)} size={13} className={btn} onChange={(v) => void setStarred(p.id, v)} />
        <button onClick={() => void setDone([p.id], !done)} className={btn} title={done ? '改回没读完（没加星、没归档的回到 Inbox）' : '标为读完，离开 Inbox'}>{done ? '未读完' : '读完'}</button>
        <button onClick={() => void setArchived([p.id], !p.archived)} className={btn}
          title={p.archived ? '取消归档' : '归档后离开 Inbox，在「归档」里能找到'}>{p.archived ? '取消归档' : '归档'}</button>
        <button onClick={onDelete} className={btn + ' hover:text-red-600'}>删除</button>
        <button onClick={() => setDraft(tags.join('，'))} className={btn} title="改标签">标签</button>
        <select value="" onChange={(e) => more(e.target.value)} aria-label="更多操作" title={shelves ? '放进文件夹、重新抓取、转成网页…' : '重新抓取、转成网页…'} className="w-[26px] rounded bg-white py-0.5 text-[11px] outline-none hover:bg-gray-100">
          <option value="" hidden>⋯</option>
          {!isFileEntry(p) && /^https?:/i.test(p.url) && <option value="refetch" disabled={busy}>重新抓取</option>}
          {(p.kind === 'pdf' || (p.kind === 'ebook' && p.format !== 'cbz')) && <option value="convert" disabled={busy}>转成网页</option>}
          {p.driveFileId && <option value="drive">在 Google Drive 中打开</option>}
          {shelves && <optgroup label="放进文件夹">
            {shelves.filter((s) => s !== shelfOf(p)).map((s) => <option key={s} value={'shelf:' + s}>📁 {s}</option>)}
            <option value="new-shelf">＋ 新建文件夹…</option>
            {shelfOf(p) && <option value="no-shelf">移出「{shelfOf(p)}」</option>}
          </optgroup>}
        </select>
      </div>
      {task && <p className={`mt-0.5 text-[11px] ${busy ? 'text-[#2563EB]' : 'text-red-600'}`}>{task}</p>}
    </li>
  )
}
