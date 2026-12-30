import { useEffect, useRef, useState } from 'react'
import { askAndDelete } from './deletePage'
import { onAltKey, onPlainKey } from './keys'
import { SAVED_PAGES_KEY, type SavedPageEntry } from './messages'
import { setArchived, setDone, setStarred } from './pageEdits'
import { listPages } from './pages'
import { isDone } from './readPos'
import { SHELVES_KEY, SHELF_MAX, addShelf, matchShelf, setShelf, shelfNames, shelfOf, type EmptyShelves } from './shelves'
import { StarButton, isStarred } from './Star'
import { DOCS_TAG, countTags, setTags, tagsOf } from './tags'
import { useDismiss } from './useDismiss'
import { isGoogleDriveFile } from './webdav'

/** Shown on the right of the 稍后阅读 page (not in a tab of its own). */
export const inListPage = () => window.parent !== window

/** Button in the bar above articles, e-books and PDFs to create a new text / image note. */
export function NewNoteButton({ brief = false, className = '' }: { brief?: boolean; className?: string }) {
  const open = () => {
    if (inListPage()) window.parent.postMessage({ source: 'markread-reader', type: 'new-note' }, location.origin)
    else window.open(chrome.runtime.getURL('reader/index.html?new=1'), '_blank')
  }
  return (
    <button type="button" data-new-note className={className} title="新建笔记：简单的文字和贴图笔记（保存在稍后阅读，随 Google Drive 同步）" onClick={open}>
      {brief ? '＋ 笔记' : '＋ 新建笔记'}
    </button>
  )
}

/** The record of the page being read, kept up to date, and all the others. */
export function useSavedPage(id: string): { page?: SavedPageEntry; pages: SavedPageEntry[] } {
  const [pages, setPages] = useState<SavedPageEntry[]>([])
  useEffect(() => {
    if (!id) return setPages([])
    let alive = true
    const look = () => void listPages().then((l) => { if (alive) setPages(l.filter((p) => !p.deleted)) })
    look()
    const listener = (c: Record<string, chrome.storage.StorageChange>, area: string) => { if (area === 'local' && c[SAVED_PAGES_KEY]) look() }
    chrome.storage.onChanged.addListener(listener)
    return () => { alive = false; chrome.storage.onChanged.removeListener(listener) }
  }, [id])
  return { page: pages.find((p) => p.id === id), pages }
}

const split = (s: string) => tagsOf({ tags: s.split(/[,，、\s#＃]+/) })

/** Colours come from the page around it (--bg, --fg, --line, --muted, --link). Own CSS: the PDF page has no Tailwind. */
const CSS_TEXT = `
.pa-box { display: inline-flex; flex: none; }
.pa-pop { position: fixed; z-index: 60; box-sizing: border-box; width: 270px; overflow-y: auto; padding: 8px; border: 1px solid var(--line, #d0d5dd); border-radius: 8px;
  background: var(--bg, #fff); color: var(--fg, #192432); font-size: 13px; font-weight: 400; line-height: 1.5; white-space: normal; box-shadow: 0 8px 24px rgb(0 0 0 / 18%); }
.pa-pop input { box-sizing: border-box; width: 100%; padding: 3px 8px; border: 1px solid var(--link, #2563eb); border-radius: 6px; background: transparent; color: inherit; font: inherit; outline: none; }
.pa-pop button { display: block; width: 100%; padding: 4px 8px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pa-pop button:hover { background: color-mix(in srgb, var(--link, #2563eb) 12%, transparent); color: var(--link, #2563eb); }
.pa-pop .pa-tags { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; max-height: 130px; overflow-y: auto; }
.pa-pop .pa-tags button { width: auto; max-width: 100%; padding: 0 6px; border: 1px solid var(--line, #d0d5dd); color: var(--muted, #6b7280); font-size: 12px; }
.pa-pop .pa-save { width: auto; margin-left: auto; padding: 3px 14px; background: var(--link, #2563eb); color: var(--bg, #fff); }
.pa-pop .pa-save:hover { background: var(--link, #2563eb); color: var(--bg, #fff); opacity: .85; }
.pa-pop .pa-head { padding: 2px 8px; color: var(--muted, #6b7280); font-size: 12px; }
.pa-pop hr { margin: 6px 0; border: 0; border-top: 1px solid var(--line, #d0d5dd); }
`

/** What can be done with a saved page, in the bar above it (article, e-book and PDF alike). What is needed less often is in 「⋯」. */
export function PageActions({ page: p, pages, brief = false, className = '', onDeleted, lead, original, refetch }: {
  page: SavedPageEntry; pages: SavedPageEntry[]
  /** Little room: short labels. */
  brief?: boolean
  className?: string
  /** (In the 稍后阅读 page the list goes on to the next one by itself.) */
  onDeleted?: () => void
  /** Comes first (articles: 编辑). */
  lead?: React.ReactNode
  /** Address of the page it was saved from. */
  original?: string
  refetch?: { run: () => void; busy: boolean }
}) {
  const [open, setOpen] = useState<'tags' | 'more'>()
  const [at, setAt] = useState({ left: 0, top: 0 })
  const [draft, setDraft] = useState('')
  const [naming, setNaming] = useState<string>()
  const [empty, setEmpty] = useState<EmptyShelves>({})
  const box = useRef<HTMLSpanElement>(null)
  const more = useRef<HTMLSpanElement>(null)
  const close = () => { setOpen(undefined); setNaming(undefined) }
  useDismiss(open === 'tags', box, close)
  useDismiss(open === 'more', more, close)

  // Keys of the list page, also while the text has the focus: R 刷新, Alt+V shows this page's place in the list, Alt(+Shift)+Q goes to the next (previous) list.
  useEffect(() => {
    if (!inListPage()) return
    const tell = (type: string) => () => window.parent.postMessage({ source: 'markread-reader', type }, location.origin)
    const offs = [onPlainKey('R', tell('refresh'), true), onAltKey('V', tell('locate')), onAltKey('Q', tell('next-view')), onAltKey('Q', tell('prev-view'), true)]
    return () => offs.forEach((off) => off())
  }, [])

  const done = isDone(p)
  const tags = tagsOf(p)
  const shelf = shelfOf(p)
  const toggle = (what: 'tags' | 'more') => (e: React.MouseEvent) => {
    if (open) return close()
    const r = e.currentTarget.getBoundingClientRect()
    setAt({ left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 278)), top: r.bottom + 4 })
    setDraft(tags.join('，'))
    if (what === 'more') void chrome.storage.local.get(SHELVES_KEY).then((d) => setEmpty((d[SHELVES_KEY] ?? {}) as EmptyShelves))
    setOpen(what)
  }
  const pop = { ...at, maxHeight: `calc(100vh - ${at.top + 8}px)` }
  const act = (f: () => void) => () => { close(); f() }
  const saveTags = act(() => void setTags({ [p.id]: split(draft) }))

  const convertible = inListPage() && (p.kind === 'pdf' || (p.kind === 'ebook' && p.format !== 'cbz'))
  const ocrConvertible = inListPage() && p.kind === 'pdf'
  const hasGoogleFile = isGoogleDriveFile(p.driveFileId)
  const other = !!original || !!refetch || convertible || ocrConvertible || hasGoogleFile
  const foldable = isStarred(p) || !!p.archived
  const shelves = shelfNames(pages, [...(empty.star ?? []), ...(empty.archive ?? [])])
  const newShelf = () => {
    const name = matchShelf(naming ?? '', shelves)
    close()
    if (name) void addShelf(p.archived ? 'archive' : 'star', name).then(() => setShelf(p.id, name))
  }
  const given = split(draft)
  return (
    <>
      <style>{CSS_TEXT}</style>
      {lead}
      <button type="button" data-delete className={className} title="从稍后阅读里删除（Google Drive 上的文件移到回收站）"
        onClick={() => void askAndDelete(p).then((ok) => { if (ok) onDeleted?.() })}>{brief ? '删除' : '🗑 删除'}</button>
      <button type="button" data-done className={className} onClick={() => void setDone([p.id], !done)}
        title={done ? '改回没读完（没加星、没归档的回到 Inbox）' : '标为读完，离开 Inbox（读到末尾会自动标）'}>{done ? '✓ 已读完' : '读完'}</button>
      <StarButton on={isStarred(p)} size={15} label={!brief} className={className} onChange={(v) => void setStarred(p.id, v)} />
      <span ref={box} className="pa-box">
        <button type="button" data-tags aria-expanded={open === 'tags'} className={className} title={tags.length ? `标签：${tags.join('、')}（点开修改）` : '加标签'} onClick={toggle('tags')}>标签{tags.length ? ` ${tags.length}` : ''}</button>
        {open === 'tags' && (
          <div className="pa-pop" data-tag-editor style={pop}>
            <input autoFocus value={draft} onChange={(e) => setDraft(e.target.value)} aria-label="标签" placeholder="标签，用逗号分开"
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) saveTags() }} />
            {/* mousedown keeps the field focused */}
            <div className="pa-tags" onMouseDown={(e) => e.preventDefault()}>
              {countTags(pages).map(([t]) => t).filter((t) => t !== DOCS_TAG && !given.includes(t)).slice(0, 40)
                .map((t) => <button type="button" key={t} onClick={() => setDraft([...given, t].join('，'))}>#{t}</button>)}
            </div>
            <button type="button" className="pa-save" onClick={saveTags}>保存</button>
          </div>
        )}
      </span>
      <button type="button" data-archive className={className} onClick={() => void setArchived([p.id], !p.archived)}
        title={p.archived ? `放回${isStarred(p) ? '「★ 星标」' : done ? '「读完」' : ' Inbox'}` : '归档：读完了、觉得还有用的。离开 Inbox 和「读完」，在「归档」里能找到'}>
        {p.archived ? '取消归档' : brief ? '归档' : '🗄 归档'}
      </button>
      {refetch?.busy && <span role="status" style={{ color: 'var(--link, #2563eb)', whiteSpace: 'nowrap' }}>正在抓取…</span>}
      {(foldable || shelf || other) && (
        <span ref={more} className="pa-box">
          <button type="button" data-more aria-expanded={open === 'more'} aria-label="更多操作" className={className} onClick={toggle('more')}
            title={[original && '打开原网页', refetch && '重新抓取', convertible && '转成网页', hasGoogleFile && '在 Google Drive 中打开', (foldable || shelf) && '放进文件夹'].filter(Boolean).join('、')}>⋯</button>
          {open === 'more' && (
            <div className="pa-pop" data-more-menu style={pop}>
              {original && <button type="button" data-original onClick={act(() => void chrome.tabs.create({ url: original }))}>打开原网页 ↗</button>}
              {refetch && <button type="button" data-refetch disabled={refetch.busy} title="重新打开原网页提取正文，覆盖保存的内容（标签、阅读位置、高亮保留）" onClick={act(refetch.run)}>重新抓取</button>}
              {convertible && <button type="button" data-convert onClick={act(() => window.parent.postMessage({ source: 'markread-reader', type: 'convert', id: p.id }, location.origin))}>{p.kind === 'pdf' ? '转成网页（本地纯文字）' : '转成网页'}</button>}
              {ocrConvertible && <button type="button" data-convert-ocr title="使用已配置的 Mistral OCR 或 MinerU API 高还原转成 HTML 文章（保留高清插图、表格与数学公式）" onClick={act(() => window.parent.postMessage({ source: 'markread-reader', type: 'convert-ocr', id: p.id }, location.origin))}>OCR 转网页（高还原）</button>}
              {hasGoogleFile && <button type="button" data-drive onClick={act(() => void window.open(`https://drive.google.com/file/d/${p.driveFileId}/view`, '_blank', 'noreferrer'))}>在 Google Drive 中打开 ↗</button>}
              {(foldable || shelf) && <>
                {other && <hr />}
                <div className="pa-head">{shelf ? `在文件夹「${shelf}」里，换到：` : '放进文件夹：'}</div>
                {foldable && shelves.filter((s) => s !== shelf).map((s) => <button type="button" key={s} data-to-shelf={s} title={s} onClick={act(() => void setShelf(p.id, s))}>📁 {s}</button>)}
                {foldable && (naming == null ? <button type="button" data-to-new-shelf onClick={() => setNaming('')}>＋ 新建文件夹…</button>
                  : <input autoFocus value={naming} maxLength={SHELF_MAX} aria-label="新文件夹的名称" placeholder="名称，回车确定" onChange={(e) => setNaming(e.target.value)}
                    onKeyDown={(e) => { if (e.key === 'Enter' && !e.nativeEvent.isComposing) newShelf() }} />)}
                {shelf && <button type="button" data-no-shelf onClick={act(() => void setShelf(p.id, undefined))}>移出「{shelf}」</button>}
              </>}
            </div>
          )}
        </span>
      )}
    </>
  )
}
