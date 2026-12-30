import { useState } from 'react'
import type { SavedPageEntry } from '../shared/messages'
import { SHELF_MAX, matchShelf, shelfNames, shelfOf } from '../shared/shelves'
import { isStarred } from '../shared/Star'
import { DOCS_TAG, countTags, tagsOf } from '../shared/tags'
import { isGoogleDriveFile } from '../shared/webdav'

const split = (s: string) => tagsOf({ tags: s.split(/[,，、\s#＃]+/) })

export interface MoreActions {
  onTags?: (tags: string[]) => void; onShelf?: (shelf: string | undefined) => void; onRefetch?: () => void; onDelete?: () => void; onVocab?: () => void
}

/** Whatever is inside opens the phone's own picker: the folders, a new one, out of the folder. */
export function ShelfPicker({ page: p, pages, onShelf, className = '', style, children }: {
  page: SavedPageEntry; pages: SavedPageEntry[]; onShelf: (shelf: string | undefined) => void; className?: string; style?: React.CSSProperties; children: React.ReactNode
}) {
  const shelf = shelfOf(p)
  const names = shelfNames(pages)
  const pick = (v: string) => {
    if (v === 'none') return onShelf(undefined)
    const name = v === 'new' ? matchShelf(prompt(`新文件夹的名称（最多 ${SHELF_MAX} 个字）`) ?? '', names) : v.slice(6)
    if (name) onShelf(name)
  }
  return (
    <label className={`relative ${className}`} style={style}>
      {children}
      <select data-to-shelf value="" aria-label="移动到文件夹" onChange={(e) => pick(e.target.value)} className="absolute inset-0 w-full opacity-0">
        <option value="" hidden>📁</option>
        {/* (Folders are shown in 星标 and 归档.) */}
        <optgroup label={p.archived || isStarred(p) ? '移动到文件夹' : '归档到文件夹'}>
          {names.filter((n) => n !== shelf).map((n) => <option key={n} value={'shelf:' + n}>📁 {n}</option>)}
          <option value="new">＋ 新建文件夹…</option>
        </optgroup>
        {shelf && <option value="none">移出「{shelf}」</option>}
      </select>
    </label>
  )
}

/** 「更多」 of the dock: what is needed less often than 读完 / 归档 / 编辑. */
export function MoreSheet({ page: p, pages, shareUrl, title, onTags, onShelf, onRefetch, onDelete, onVocab, onClose }: MoreActions & {
  page: SavedPageEntry; pages: SavedPageEntry[]; shareUrl?: string; title?: string; onClose: () => void
}) {
  const [draft, setDraft] = useState<string>()
  const act = (f?: () => void) => f && (() => { onClose(); f() })
  const share = async () => {
    if (navigator.share) { try { await navigator.share({ url: shareUrl, title }) } catch { /* cancelled */ } }
    else await navigator.clipboard?.writeText(shareUrl!)
  }
  const row = 'flex w-full items-center gap-3 border-b px-5 py-3.5 text-left text-[15px]'
  const line = { borderColor: 'var(--line)' }
  const tags = tagsOf(p)
  const given = split(draft ?? '')
  return (
    <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/30" onClick={onClose}>
      <div data-more-sheet className="sheet mx-auto max-h-[85vh] w-full max-w-md overflow-y-auto rounded-t-2xl pb-[env(safe-area-inset-bottom)] shadow-xl" onClick={(e) => e.stopPropagation()}>
        {draft != null ? (
          <form className="p-4" data-tag-editor onSubmit={(e) => { e.preventDefault(); act(() => onTags?.(given))!() }}>
            <div className="mb-3 flex items-center"><h2 className="flex-1 font-semibold">标签</h2><button type="button" onClick={() => setDraft(undefined)} className="muted px-2 text-sm">返回</button></div>
            <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="用逗号分开" aria-label="标签" enterKeyHint="done"
              className="w-full rounded-xl px-3 py-2.5 text-[16px] outline-none" style={{ background: 'var(--panel)', color: 'var(--fg)' }} />
            <div className="my-3 flex max-h-40 flex-wrap gap-2 overflow-y-auto">
              {countTags(pages).map(([t]) => t).filter((t) => t !== DOCS_TAG && !given.includes(t)).slice(0, 40)
                .map((t) => <button type="button" key={t} className="chip rounded-lg px-2.5 py-1 text-sm" onClick={() => setDraft([...given, t].join('，'))}>#{t}</button>)}
            </div>
            <button className="w-full rounded-xl bg-[#2563EB] px-4 py-3 font-medium text-white">保存</button>
          </form>
        ) : <>
          {onVocab && <button className={row} style={line} onClick={act(onVocab)}>英文重点词汇标注<span className="muted flex-1 text-right text-sm">一键标黄释义</span></button>}
          {onTags && <button className={row} style={line} onClick={() => setDraft(tags.join('，'))}>标签<span className="muted min-w-0 flex-1 truncate text-right text-sm">{tags.map((t) => '#' + t).join(' ') || '还没有'}</span></button>}
          {onShelf && (
            <ShelfPicker page={p} pages={pages} className={row} style={line} onShelf={(v) => act(() => onShelf(v))!()}>
              移动到文件夹<span className="muted min-w-0 flex-1 truncate text-right text-sm">{shelfOf(p) ? `📁 ${shelfOf(p)}` : '未放进文件夹'}</span>
            </ShelfPicker>
          )}
          {shareUrl && <button className={row} style={line} onClick={act(() => void share())}>分享</button>}
          {shareUrl && <a className={row} style={line} href={shareUrl} target="_blank" rel="noreferrer noopener" onClick={onClose}>打开原网页</a>}
          {isGoogleDriveFile(p.driveFileId) && <a className={row} style={line} href={`https://drive.google.com/file/d/${p.driveFileId}/view`} target="_blank" rel="noreferrer noopener" onClick={onClose}>在 Google Drive 中打开</a>}
          {onRefetch && <button className={row} style={line} onClick={act(onRefetch)}>重新抓取<span className="muted flex-1 text-right text-sm">由电脑完成</span></button>}
          {onDelete && <button className={`${row} text-red-600`} style={line} onClick={act(onDelete)}>删除</button>}
          <button className="muted w-full py-3.5 text-center text-[15px]" onClick={onClose}>取消</button>
        </>}
      </div>
    </div>
  )
}
