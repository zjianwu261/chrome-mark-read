import { fileBadge, isDocEntry, isFileEntry } from '../shared/books'
import type { SavedPageEntry } from '../shared/messages'
import { NOTE_SITE_NAME, isNoteEntry } from '../shared/notes'
import { isDavFile } from '../shared/webdav'
import { READ_DONE, isDone } from '../shared/readPos'
import { StarIcon, isStarred } from '../shared/Star'
import { tagsOf } from '../shared/tags'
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
  onTag: (tag: string) => void
  /** Fraction read (0–1), and when it was last read (shown instead of the date when sorting by that). */
  progress: number
  readAt?: number
  /** Its text is kept on this computer. */
  local: boolean
  connected: boolean
  /** Progress or failure of 转成网页. */
  task?: string
  onOpen: () => void
}

/** One entry of the list: title, one line of facts. What can be done with it is in the bar above its text (shared/PageActions.tsx). */
export function PageCard({ page: p, active, onTag, progress, readAt, local, connected, task, onOpen }: Props) {
  const done = isDone(p, progress)
  const busy = !!task && !task.includes('失败')
  const tags = tagsOf(p)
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
        {isNoteEntry(p) && <span className="rounded bg-emerald-50 px-1 font-medium text-emerald-700">笔记</span>}
        {tags.slice(0, 2).map((t) => <button key={t} title={`只看标签「${t}」`} className="max-w-[90px] flex-none truncate text-[#2563EB] hover:underline" onClick={(e) => { e.stopPropagation(); onTag(t) }}>#{t}</button>)}
        {tags.length > 2 && <span className="flex-none text-gray-400" title={tags.slice(2).join('、')}>+{tags.length - 2}</span>}
        {p.pending && <span className="rounded bg-amber-50 px-1 text-amber-700" title={connected ? (p.uploadError ? `上传失败，会自动重试：${p.uploadError}` : '等待下次同步上传') : '还没连接云同步，正文只存在这台电脑上；连接后自动上传'}>待上传</span>}
        {isStarred(p) && <span className="flex-none" title="已加星"><StarIcon on size={12} /></span>}
        {done ? <span className="text-emerald-600">已读完</span>
          : progress > 0.01 ? <span className="text-[#2563EB]">{Math.round(progress * 100)}%</span> : null}
        <span title={`保存于 ${full(p.savedAt)}${p.size ? `，${formatSize(p.size)}` : ''}${p.driveFileId ? `，已上传到${isDavFile(p.driveFileId) ? '坚果云' : ' Google Drive'}` : ''}`}>{readAt ? `读于 ${day(new Date(readAt).toISOString())}` : day(p.savedAt)}</span>
        {p.siteName && !(isNoteEntry(p) && p.siteName === NOTE_SITE_NAME) && <span className="min-w-0 truncate">{p.siteName}</span>}
        {!local && p.driveFileId && <span className="rounded bg-gray-100 px-1" title="正文在云端，打开时下载到这台电脑">未下载</span>}
        {!p.driveFileId && !p.pending && !isFileEntry(p) && <span className="rounded bg-gray-100 px-1" title="云端没有这篇的文件，打开时会重新读取原网页">仅原网页</span>}
      </div>
      {task && <p className={`mt-0.5 text-[11px] ${busy ? 'text-[#2563EB]' : 'text-red-600'}`}>{task}</p>}
    </li>
  )
}
