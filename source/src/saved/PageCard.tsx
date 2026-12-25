import { fileBadge, isDocEntry, isFileEntry } from '../shared/books'
import { moveToFolder, setArchived, setRating } from '../shared/folders'
import type { SavedPageEntry } from '../shared/messages'
import { READ_DONE } from '../shared/readPos'
import { Stars } from '../shared/Stars'
import { ALL, DOC_DRAG_TYPE, PAGE_DRAG_TYPE } from './Nav'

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
  /** The view it is listed in (folder names are shown in 全部 only). */
  view: string
  folders: string[]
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
export function PageCard({ page: p, active, view, folders, progress, readAt, local, connected, task, onOpen, onDelete, onRefetch, onConvert }: Props) {
  const btn = 'whitespace-nowrap rounded px-1.5 py-0.5 hover:bg-gray-100'
  const busy = !!task && !task.includes('失败')
  const more = (v: string) => {
    if (v === 'refetch') onRefetch()
    else if (v === 'convert') onConvert()
    else if (v === 'drive') window.open(`https://drive.google.com/file/d/${p.driveFileId}/view`, '_blank', 'noreferrer')
    else if (v.startsWith('folder:')) void moveToFolder([p.id], v.slice(7) || undefined)
  }
  return (
    <li data-page={p.id} onClick={onOpen} aria-current={active || undefined}
      draggable onDragStart={(e) => { e.dataTransfer.setData(PAGE_DRAG_TYPE, p.id); if (isDocEntry(p)) e.dataTransfer.setData(DOC_DRAG_TYPE, '1'); e.dataTransfer.effectAllowed = 'move' }}
      className={`relative cursor-pointer scroll-my-1 overflow-hidden rounded-lg border px-2.5 py-1.5 ${active ? 'border-[#2563EB] bg-blue-50' : 'border-gray-200 bg-white hover:border-gray-300'}`}>
      {active && <div className="absolute bottom-0 left-0 top-0 w-1 bg-[#2563EB]" aria-hidden />}
      {progress > 0.01 && (
        <div className={`absolute bottom-0 left-0 h-[2px] ${progress >= READ_DONE ? 'bg-emerald-400' : 'bg-[#2563EB]/60'}`} style={{ width: `${Math.min(100, Math.round(progress * 100))}%` }} aria-hidden />
      )}
      <div className={`line-clamp-2 text-[13px] font-semibold leading-snug ${active ? 'text-[#2563EB]' : ''}`} title={p.title}>{p.title}</div>
      <div className="mt-0.5 flex h-[18px] items-center gap-x-2 overflow-hidden whitespace-nowrap text-[11px] text-gray-500">
        {active && <span className="rounded bg-[#2563EB] px-1 font-medium text-white">正在读</span>}
        {isDocEntry(p) && <span className="rounded bg-red-50 px-1 font-medium text-red-600">{fileBadge(p)}</span>}
        {view === ALL && p.folder && <span className="max-w-[100px] truncate rounded bg-blue-50 px-1 text-[#2563EB]" title="所在文件夹">{p.folder}</span>}
        {p.pending && <span className="rounded bg-amber-50 px-1 text-amber-700" title={connected ? (p.uploadError ? `上传失败，会自动重试：${p.uploadError}` : '等待下次同步上传') : '还没连接 Google Drive，正文只存在这台电脑上；连接后自动上传'}>待上传</span>}
        {p.rating ? <span className="text-amber-500" title={`${p.rating} 星`}>{'★'.repeat(p.rating)}</span> : null}
        {progress >= READ_DONE ? <span className="text-emerald-600">已读完</span>
          : progress > 0.01 ? <span className="text-[#2563EB]">{Math.round(progress * 100)}%</span> : null}
        <span title={`保存于 ${full(p.savedAt)}${p.size ? `，${formatSize(p.size)}` : ''}${p.driveFileId ? '，已上传到 Google Drive' : ''}`}>{readAt ? `读于 ${day(new Date(readAt).toISOString())}` : day(p.savedAt)}</span>
        {p.siteName && <span className="min-w-0 truncate">{p.siteName}</span>}
        {!local && p.driveFileId && <span className="rounded bg-gray-100 px-1" title="正文在 Google Drive 上，打开时下载到这台电脑">未下载</span>}
        {!p.driveFileId && !p.pending && !isFileEntry(p) && <span className="rounded bg-gray-100 px-1" title="Drive 上没有这篇的文件，打开时会重新读取原网页">仅原网页</span>}
      </div>
      <div onClick={(e) => e.stopPropagation()} data-card-actions
        className="absolute bottom-1 right-1 card-actions items-center gap-0.5 rounded-md border border-gray-200 bg-white px-1 text-[11px] text-gray-500 shadow-sm">
        <span className="px-0.5 text-gray-400"><Stars value={p.rating} size={12} onChange={(v) => void setRating(p.id, v)} /></span>
        <button onClick={() => void setArchived([p.id], !p.archived)} className={btn}
          title={p.archived ? '放回「全部」（保留原文件夹）' : '归档后不在「全部」和文件夹里显示，在「归档」里能找到'}>{p.archived ? '取消归档' : '归档'}</button>
        <button onClick={onDelete} className={btn + ' hover:text-red-600'}>删除</button>
        <select value="" onChange={(e) => more(e.target.value)} aria-label="更多操作" title="移到文件夹、重新抓取…" className="w-[58px] rounded bg-white py-0.5 text-[11px] outline-none hover:bg-gray-100">
          <option value="" hidden>更多…</option>
          <optgroup label="移到文件夹">
            {p.folder && <option value="folder:">{isDocEntry(p) ? 'PDF·书' : 'Inbox'}（移出文件夹）</option>}
            {folders.filter((f) => f !== p.folder).map((f) => <option key={f} value={`folder:${f}`}>{f}</option>)}
          </optgroup>
          <optgroup label="其他">
            {!isFileEntry(p) && /^https?:/i.test(p.url) && <option value="refetch" disabled={busy}>重新抓取</option>}
            {(p.kind === 'pdf' || (p.kind === 'ebook' && p.format !== 'cbz')) && <option value="convert" disabled={busy}>转成网页</option>}
            {p.driveFileId && <option value="drive">在 Google Drive 中打开</option>}
          </optgroup>
        </select>
      </div>
      {task && <p className={`mt-0.5 text-[11px] ${busy ? 'text-[#2563EB]' : 'text-red-600'}`}>{task}</p>}
    </li>
  )
}
