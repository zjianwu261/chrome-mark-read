import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { parsePageHtml } from '../background/pageHtml'
import { isFileEntry } from '../shared/books'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import type { SavedPageEntry } from '../shared/messages'
import { SIZE, THEMES, WIDTHS, type Prefs, type Theme, type Width } from '../shared/readerPrefs'
import { EditBar } from '../reader/EditBar'
import { editedHtml, isEmptyHtml, startEditing } from '../reader/editText'
import { isNoteEntry } from '../shared/notes'
import { isGoogleDriveFile } from '../shared/webdav'
import { isDone } from '../shared/readPos'
import { jumpToBookAnchor, sanitize } from '../shared/sanitize'
import { StarButton, isStarred } from '../shared/Star'
import { setTouchLog as setTouchLogOn, touchLogOn } from '../shared/touchLog'
import { countVocabMarks, isEnglishArticle } from '../shared/vocab'
import { Annotator, MarksList } from './Annotate'
import { VocabBar } from './VocabBar'
import { contentVersion, delKv, getCachedArticle, getKv, putCachedArticle, setKv, type CachedArticle, type Draft } from './cache'
import { Dock } from './Dock'
import { FullscreenButton } from './FullscreenButton'
import { ChangedElsewhere, fetchBlob, fetchText, hasToken, NeedAuth } from './google'
import { shelfOf } from '../shared/shelves'
import { MoreSheet, ShelfPicker, type MoreActions } from './MoreSheet'
import { loadMarks, markUrl, marksFor, onMarks } from './marks'
import { getPos, loadArrows, loadMargin, MARGIN, pushReading, READ_DONE, saveArrows, saveMargin, setPos, touchRead } from './prefs'
import { takeSharePos, useShareReturn } from './shareReturn'
import { useEinkPaging } from './useEinkPaging'
import { slideUp, useScrolledAway } from './useScrolledAway'
import { usePinchSize } from './usePinchSize'
import { APP_VERSION } from './version'

/** The e-book engine is only loaded when a book is opened. */
const BookPane = lazy(() => import('./BookPane').then((m) => ({ default: m.BookPane }),
  () => ({ default: () => <p className="py-16 text-center text-sm text-red-600">阅读组件没有加载出来：检查网络，或回到列表双击版本号更新后再试。</p> })))

interface ReaderProps extends MoreActions { id: string; page?: SavedPageEntry; pages: SavedPageEntry[]; prefs: Prefs; setPrefs: (p: Prefs) => void; eink: boolean; setEink: (on: boolean) => void; onBack: () => void; onCached: (id: string) => void; onSettings: () => void; listReady: boolean
  onArchive?: () => void; onStar?: (on: boolean) => void; onDone?: (done: boolean) => void
  /** Put an edited text on Drive; `from`: the version it was made from (another one there now: ChangedElsewhere, unless `overwrite`). */
  onSaveText?: (art: CachedArticle, from: number | undefined, overwrite: boolean) => Promise<CachedArticle>
  /** Sign in again and come back to this article. */
  onSignIn: () => void }

export function Reader({ id, page, pages, prefs, setPrefs, eink, setEink, onBack, onCached, onSettings, listReady, onArchive, onDelete, onRefetch, onStar, onDone, onTags, onShelf, onSaveText, onSignIn }: ReaderProps) {
  const [article, setArticle] = useState<CachedArticle>()
  const [error, setError] = useState<string>()
  const [showPrefs, setShowPrefs] = useState(false)
  const [margin, setMarginState] = useState(loadMargin)
  // The Aa panel closes on a tap anywhere else; that tap only closes it (no link / highlight opens underneath).
  const prefsPanel = useRef<HTMLDivElement>(null)
  const prefsButton = useRef<HTMLButtonElement>(null)
  useEffect(() => {
    if (!showPrefs) return
    const onClick = (e: MouseEvent) => {
      const t = e.target as Node
      if (prefsPanel.current?.contains(t) || prefsButton.current?.contains(t)) return
      e.preventDefault()
      e.stopPropagation()
      setShowPrefs(false)
    }
    document.addEventListener('click', onClick, true)
    return () => document.removeEventListener('click', onClick, true)
  }, [showPrefs])
  const setMargin = (v: number) => { const m = Math.min(MARGIN.max, Math.max(MARGIN.min, v)); setMarginState(m); saveMargin(m) }
  const [toast, setToast] = useState<string>()
  const html = useMemo(() => article ? sanitize(article.content) : '', [article])
  // A converted e-book's 目录 / in-book links (#mrb-…): scroll there (the URL hash holds the app's own state).
  useEffect(() => {
    const f = (e: MouseEvent) => { if (!editingRef.current) jumpToBookAnchor(e, document.querySelector('.reader > header')?.getBoundingClientRect().bottom ?? 0) }
    document.addEventListener('click', f, true)
    return () => document.removeEventListener('click', f, true)
  }, [])
  const restored = useRef(false)
  useEffect(() => { touchRead(id); return () => { if (navigator.onLine && hasToken()) void pushReading() } }, [id])
  const content = useRef<HTMLDivElement>(null)
  const [showMarks, setShowMarks] = useState(false)
  const [showMore, setShowMore] = useState(false)
  const [showVocabSheet, setShowVocabSheet] = useState(false)

  // ---- 编辑: change the text itself, as on the computer. What isn't saved yet is kept on this device (the app may be
  // closed, the sign-in may run out): opening the article again offers to go on with it.
  const [edit, setEdit] = useState<{ dirty: boolean; busy?: boolean; error?: string; signIn?: boolean }>()
  const editing = !!edit
  const editingRef = useRef(false)
  editingRef.current = editing
  const titleEl = useRef<HTMLHeadingElement>(null)
  const draftKey = 'draft:' + id
  const [draft, setDraft] = useState<Draft>()
  useEffect(() => { void getKv<Draft>(draftKey).then(setDraft, () => {}) }, [draftKey])
  /** What the editing starts from: the draft, else the article as it is. */
  const resume = useRef<Draft>()
  const base = useRef<number>()
  /** Saved or given up: nothing to keep. */
  const settled = useRef(false)
  const keepDraft = useRef<() => Promise<unknown>>(async () => {})
  const startEdit = (from?: Draft) => {
    resume.current = from
    base.current = from ? from.ver : article?.ver
    settled.current = false
    setShowPrefs(false)
    setEdit({ dirty: !!from })
  }
  const endEdit = () => { settled.current = true; setDraft(undefined); setEdit(undefined); return delKv(draftKey) }
  const saveText = async (overwrite = false) => {
    const root = content.current
    if (!root || !article || !onSaveText || !edit || edit.busy) return
    if (!edit.dirty) return void endEdit() // nothing changed: just done
    setEdit({ dirty: true, busy: true })
    try {
      const text = editedHtml(root)
      const title = titleEl.current?.textContent?.replace(/\s+/g, ' ').trim() || article.title
      if (isEmptyHtml(text) && !(isNoteEntry(article) && title)) throw new Error('正文是空的')
      const clean = isEmptyHtml(text) ? '' : text
      const saved = await onSaveText({ ...article, title, content: clean }, base.current, overwrite)
      setArticle(saved)
      await endEdit()
      setToast('已保存')
      setTimeout(() => setToast(undefined), 2000)
    } catch (e) {
      if (e instanceof ChangedElsewhere) {
        setEdit({ dirty: true })
        if (confirm('这篇的正文在别的设备上也改过或重新抓取过。用这里改的覆盖它？')) await saveText(true)
        return
      }
      setEdit({ dirty: true, signIn: e instanceof NeedAuth, error: e instanceof NeedAuth ? '登录已过期，还没有保存。重新登录后回到这里接着改，改动不会丢。'
        : !navigator.onLine ? '没有网络，还没有保存。改动先留在这台设备上。' : `没有保存：${e instanceof Error ? e.message : String(e)}` })
    }
  }
  const saveRef = useRef(saveText)
  saveRef.current = saveText
  useEffect(() => {
    const root = content.current, title = titleEl.current
    if (!editing || !root || !title) return
    if (resume.current) { root.innerHTML = sanitize(resume.current.html); title.textContent = resume.current.title }
    let timer: ReturnType<typeof setTimeout> | undefined
    let changed = false
    const keep = async () => {
      clearTimeout(timer)
      if (!changed || settled.current) return
      changed = false
      const d: Draft = { title: title.textContent ?? '', html: root.innerHTML, ver: base.current }
      await setKv(draftKey, d).catch(() => {})
    }
    keepDraft.current = keep
    const stop = startEditing(root, title, () => {
      changed = true
      setEdit((e) => e && (e.dirty && !e.error ? e : { dirty: true }))
      clearTimeout(timer)
      timer = setTimeout(() => void keep(), 1500)
    }, () => void saveRef.current(), false, (msg) => setEdit((e) => e ? { ...e, error: msg } : e))
    const hide = () => { if (document.visibilityState === 'hidden') void keep() }
    document.addEventListener('visibilitychange', hide)
    addEventListener('pagehide', hide)
    // The keyboard makes the visible part smaller and moves it: the tools stay at its top.
    const bar = document.querySelector<HTMLElement>('.reader > header')
    const vv = window.visualViewport
    const follow = () => { if (bar && vv) bar.style.transform = vv.offsetTop > 1 && vv.scale < 1.01 ? `translateY(${vv.offsetTop}px)` : '' }
    vv?.addEventListener('resize', follow)
    vv?.addEventListener('scroll', follow)
    return () => {
      stop()
      void keep()
      document.removeEventListener('visibilitychange', hide)
      removeEventListener('pagehide', hide)
      vv?.removeEventListener('resize', follow)
      vv?.removeEventListener('scroll', follow)
      if (bar) bar.style.transform = ''
    }
  }, [editing, draftKey])
  const url = markUrl(page?.url || article?.url || '')
  const [markCount, setMarkCount] = useState(0)
  const [vocabCount, setVocabCount] = useState(0)
  useEffect(() => {
    if (!url) return
    const count = () => {
      const m = marksFor(url)
      setMarkCount(Object.keys(m).length)
      setVocabCount(countVocabMarks(Object.values(m)))
    }
    void loadMarks().then(count)
    return onMarks(count)
  }, [url])
  const isEnglish = useMemo(() => (html && !isNoteEntry(article ?? page ?? {}) ? isEnglishArticle(html.replace(/<[^>]+>/g, ' ')) : false), [html, article, page])
  const showToast = (msg: string) => { setToast(msg); setTimeout(() => setToast(undefined), 3000) }

  useEffect(() => {
    if (editingRef.current) return // the text on screen is being changed
    let alive = true
    setError(undefined)
    void (async () => {
      try {
        const cached = await getCachedArticle(id)
        // Show the offline copy at once; if the record changed since (re-fetched on the computer), quietly swap in Drive's copy.
        const stale = !!cached && !!page?.driveFileId && !isFileEntry(page) && cached.ver !== contentVersion(page) && navigator.onLine
        if (cached) {
          if (alive) setArticle(cached)
          if (!stale) return
          try {
            const fresh = parsePageHtml(await fetchText(page!.driveFileId!))
            if (!fresh) return
            const a: CachedArticle = { ...fresh, id, ver: contentVersion(page!) }
            await putCachedArticle(a)
            if (alive && fresh.content !== cached.content && !editingRef.current) setArticle(a)
          } catch { /* keep the offline copy */ }
          return
        }
        // Opened from a link before the list has loaded: wait for it (this effect runs again then).
        if (!page?.driveFileId && !listReady) return
        if (!page?.driveFileId) throw new Error('列表里找不到这篇文章，回到列表刷新一下。')
        if (isFileEntry(page)) return
        const parsed = parsePageHtml(await fetchText(page.driveFileId))
        if (!parsed) throw new Error('无法解析 Drive 上的文件。')
        const a: CachedArticle = { ...parsed, id, ver: contentVersion(page) }
        await putCachedArticle(a)
        onCached(id)
        if (alive) setArticle(a)
      } catch (e) {
        if (!alive) return
        setError(e instanceof NeedAuth ? '登录已过期：回到列表点「刷新」重新登录后再打开。'
          : !navigator.onLine ? '没有网络，这篇文章还没有缓存到这台设备。' : e instanceof Error ? e.message : String(e))
      }
    })()
    return () => { alive = false }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, page?.driveFileId, page?.kind, listReady, page?.updatedAt])

  // Reading position: restore once the article is on screen, then remember it while scrolling.
  useEffect(() => {
    if (!article || restored.current) return
    restored.current = true
    const ratio = getPos(id)
    const shared = takeSharePos(id) // the tab was reloaded while 「Anki」 had the share sheet open: back to the exact spot
    if (shared != null) requestAnimationFrame(() => scrollTo(0, shared))
    else if (ratio && ratio > 0.02 && ratio < READ_DONE) {
      requestAnimationFrame(() => {
        const max = document.documentElement.scrollHeight - innerHeight
        scrollTo(0, ratio * max)
        setToast('已回到上次读到的位置')
        setTimeout(() => setToast(undefined), 2500)
      })
    }
    let t: ReturnType<typeof setTimeout> | undefined
    const onScroll = () => {
      clearTimeout(t)
      t = setTimeout(() => {
        const max = document.documentElement.scrollHeight - innerHeight
        if (max > 0) setPos(id, Math.min(1, scrollY / max))
      }, 300)
    }
    addEventListener('scroll', onScroll, { passive: true })
    return () => { removeEventListener('scroll', onScroll); clearTimeout(t) }
  }, [article, id])

  useShareReturn(article ? id : undefined)

  const pinchSize = usePinchSize(prefs, setPrefs)
  const bookTurn = useRef<(dir: 1 | -1) => void>()
  const [arrows, setArrowsState] = useState(loadArrows)
  const setArrows = (on: boolean) => { setArrowsState(on); saveArrows(on) }
  const [touchLog, setTouchLogState] = useState(touchLogOn)
  const { pageInfo, pageMask, turnRef } = useEinkPaging(eink && !editing, article, `${prefs.size} ${prefs.font} ${prefs.width} ${margin}`)

  // 水墨屏模式 turns whole pages, measured from under the header: there it stays.
  const away = useScrolledAway() && !showPrefs && !eink && !editing
  const done = !!page && isDone(page, getPos(id))
  const shareUrl = [article?.url, page?.url].find((u) => u && /^https?:/i.test(u))

  const theme = prefs.theme
  return (
    <div className="reader min-h-screen" data-theme={theme}>
      <div className="fixed inset-x-0 top-0 z-[11] h-[env(safe-area-inset-top)]" style={{ background: 'var(--bg)' }} />
      <header style={editing ? undefined : slideUp(away)} className="bar sticky top-0 z-10 flex items-center gap-2 border-b px-2 pb-2 pt-[calc(env(safe-area-inset-top)+8px)]">
        {edit ? <EditBar touch root={() => content.current} dirty={edit.dirty} busy={!!edit.busy} error={edit.error}
          onImageError={(msg) => setEdit((e) => e ? { ...e, error: msg } : e)} onSave={() => void saveText()}
          onCancel={() => { if (!edit.dirty || confirm('放弃这次的改动？')) void endEdit() }}>
          {edit.signIn && <button className="rounded-md bg-[#2563EB] px-3 py-1 text-[14px] text-white" onClick={() => void keepDraft.current().then(onSignIn)}>重新登录</button>}
        </EditBar> : <>
        <button onClick={onBack} className="px-2 py-1 text-[15px] text-[var(--link)]">‹ 列表</button>
        <div className="muted min-w-0 flex-1 truncate text-center text-sm">{article?.siteName || page?.siteName}{pageInfo && <span className="ml-2 tabular-nums">{pageInfo}</span>}</div>
        {onStar && page && <StarButton on={isStarred(page)} size={21} className="px-2 py-1" onChange={onStar} />}
        <FullscreenButton />
        <button ref={prefsButton} onClick={() => setShowPrefs((v) => !v)} className="px-3 py-1 text-[15px]" aria-pressed={showPrefs}>Aa</button>
        </>}
      </header>

      {showPrefs && (
        <div ref={prefsPanel} className="bar sticky top-[calc(env(safe-area-inset-top)+45px)] z-10 space-y-3 border-b px-4 py-3 text-sm">
          <div className="flex items-center gap-2">
            <span className="muted w-10">字号</span>
            <button className="chip rounded-lg px-3 py-1" disabled={prefs.size <= SIZE.min} onClick={() => setPrefs({ ...prefs, size: prefs.size - 1 })}>A−</button>
            <span className="w-8 text-center">{prefs.size}</span>
            <button className="chip rounded-lg px-3 py-1" disabled={prefs.size >= SIZE.max} onClick={() => setPrefs({ ...prefs, size: prefs.size + 1 })}>A+</button>
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">边距</span>
            <button className="chip rounded-lg px-3 py-1" disabled={margin <= MARGIN.min} onClick={() => setMargin(margin - MARGIN.step)} aria-label="边距减小">−</button>
            <span className="w-8 text-center">{margin}</span>
            <button className="chip rounded-lg px-3 py-1" disabled={margin >= MARGIN.max} onClick={() => setMargin(margin + MARGIN.step)} aria-label="边距增大">+</button>
            {margin !== MARGIN.def && <button className="muted px-2 py-1 text-xs" onClick={() => setMargin(MARGIN.def)}>默认</button>}
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">宽度</span>
            {(Object.keys(WIDTHS) as Width[]).map((w) => (
              <button key={w} className="chip rounded-lg px-3 py-1" aria-pressed={prefs.width === w} onClick={() => setPrefs({ ...prefs, width: w })}>{WIDTHS[w].label}</button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">字体</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={prefs.font === 'sans'} onClick={() => setPrefs({ ...prefs, font: 'sans' })}>黑体</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={prefs.font === 'serif'} onClick={() => setPrefs({ ...prefs, font: 'serif' })}>宋体</button>
          </div>
          <div className="flex items-center gap-2">
            <span className="muted w-10">水墨屏</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={!eink} onClick={() => setEink(false)}>关</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={eink} onClick={() => setEink(true)}>开</button>
            <span className="muted text-xs">按页翻、黑白、无动画</span>
          </div>
          {eink && <div className="flex items-center gap-2">
            <span className="muted w-10 shrink-0 text-xs leading-tight">翻页箭头</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={!arrows} onClick={() => setArrows(false)}>关</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={arrows} onClick={() => setArrows(true)}>开</button>
            <span className="muted text-xs">底部按钮栏两头的大号 ‹ › ，点一下翻页</span>
          </div>}
          {eink && <div className="flex items-center gap-2">
            <span className="muted w-10 shrink-0 text-xs leading-tight">触摸日志</span>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={!touchLog} onClick={() => { setTouchLogOn(false); setTouchLogState(false) }}>关</button>
            <button className="chip rounded-lg px-3 py-1" aria-pressed={touchLog} onClick={() => { setTouchLogOn(true); setTouchLogState(true) }}>开</button>
            <span className="muted text-xs">排查选字问题时打开，屏幕上方显示触摸记录</span>
          </div>}
          {!eink && <div className="flex items-center gap-2">
            <span className="muted w-10">配色</span>
            {(Object.keys(THEMES) as Theme[]).map((t) => (
              <button key={t} className="chip rounded-lg px-3 py-1" aria-pressed={theme === t} onClick={() => setPrefs({ ...prefs, theme: t })}>
                <span className="mr-1 inline-block h-3 w-3 rounded-full border align-[-1px]" style={{ background: THEMES[t].swatch }} />{THEMES[t].label}
              </button>
            ))}
          </div>}
          <p className="muted text-right text-[11px]">MarkRead {APP_VERSION}</p>
          {eink && <p className="muted text-xs leading-relaxed">点屏幕右边 / 往左或往上滑：下一页；点左边三分之一 / 反方向滑：上一页。翻页键、PageDown、方向键也能翻。</p>}
        </div>
      )}

      <main className={`pt-5 ${editing ? 'pb-[60vh]' : 'pb-[calc(env(safe-area-inset-bottom)+96px)]'}`}
        style={{ paddingLeft: `max(${margin}px, env(safe-area-inset-left))`, paddingRight: `max(${margin}px, env(safe-area-inset-right))` }}>
        {page?.kind === 'pdf' ? (
          <PdfNotice page={page} />
        ) : page?.kind === 'ebook' ? (
          <Suspense fallback={<p className="muted py-16 text-center text-sm">正在打开…</p>}>
            <BookPane page={page} prefs={prefs} eink={eink} margin={margin} turnRef={bookTurn} onCached={onCached} onNeedSettings={onSettings} />
          </Suspense>
        ) : error ? (
          <p className="py-16 text-center text-sm text-red-600">{error}</p>
        ) : !article ? (
          <p className="muted py-16 text-center text-sm">正在从云端下载…</p>
        ) : (
          <article className="reader-article mx-auto" data-font={prefs.font} style={{ fontSize: prefs.size, maxWidth: WIDTHS[prefs.width]?.max ?? 800 }}>
            {draft && !editing && onSaveText && (
              <div data-draft className="mb-5 rounded-xl border p-3 text-sm" style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
                <p className="!m-0">上次编辑的改动还没有保存。</p>
                <div className="mt-2 flex gap-2">
                  <button className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white" onClick={() => startEdit(draft)}>继续编辑</button>
                  <button className="chip rounded-lg px-3 py-1.5" onClick={() => { if (confirm('丢弃没保存的改动？')) void endEdit() }}>丢弃</button>
                </div>
              </div>
            )}
            {/* Editing gets fresh elements (no highlight marks inside); so does reading afterwards. */}
            <h1 key={editing ? 'te' : 't'} ref={titleEl} contentEditable={editing && !edit?.busy || undefined} suppressContentEditableWarning>{article.title}</h1>
            <p className="muted !mt-0 text-[0.8em]">
              {[article.byline, article.siteName, new Date(article.savedAt).toLocaleDateString('zh-CN')].filter(Boolean).join(' · ')}
              {/^https?:/i.test(article.url) && <> · <a href={article.url} target="_blank" rel="noreferrer noopener">原网页</a></>}
            </p>
            {!editing && url && (isEnglish || vocabCount > 0) && (
              <VocabBar content={content} url={url} title={article.title} vocabCount={vocabCount}
                sheetOpen={showVocabSheet} setSheetOpen={setShowVocabSheet} onNeedSettings={onSettings} onToast={showToast} />
            )}
            <div key={editing ? 'ce' : 'c'} ref={content} data-article-text contentEditable={editing && !edit?.busy || undefined} suppressContentEditableWarning spellCheck={false} dangerouslySetInnerHTML={{ __html: html }} />
            {onShelf && page && !editing && (
              <div className="mt-10 border-t pt-6 text-center" style={{ borderColor: 'var(--line)' }}>
                <ShelfPicker page={page} pages={pages} onShelf={onShelf} className="chip inline-flex max-w-full items-center gap-2 rounded-lg px-4 py-2 text-[15px]">
                  <span className="min-w-0 truncate">📁 {shelfOf(page) ?? '移动到文件夹'}</span><span className="muted text-[10px]" aria-hidden>▼</span>
                </ShelfPicker>
              </div>
            )}
          </article>
        )}
      </main>
      <style>{MARKDOWN_CSS}</style>
      {pageMask != null && <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[15]" style={{ top: pageMask, background: 'var(--bg)' }} />}
      {pinchSize != null && <div className="pointer-events-none fixed left-1/2 top-1/3 z-50 -translate-x-1/2 rounded-2xl bg-black/75 px-5 py-3 text-lg text-white">字号 {pinchSize}</div>}
      {article && url && !editing && <Annotator root={content} url={url} html={html} title={article.title} onNeedSettings={onSettings} />}
      {showMarks && url && <MarksList root={content} url={url} onClose={() => setShowMarks(false)} />}
      {!editing && <Dock eink={eink} onTurn={eink && arrows && (article || page?.kind === 'ebook') ? (d) => article ? turnRef.current?.(d) : bookTurn.current?.(d) : undefined}
        archived={!!page?.archived} done={done} marks={article ? markCount : undefined} onMarks={() => setShowMarks(true)} onArchive={onArchive} onDone={onDone && (() => onDone(!done))}
        onEdit={article && onSaveText ? () => startEdit(draft) : undefined} onMore={page && (() => setShowMore(true))} />}
      {showMore && page && <MoreSheet page={page} pages={pages} shareUrl={shareUrl} title={article?.title || page.title} onTags={onTags} onShelf={onShelf} onDelete={onDelete}
        onVocab={article && url && (isEnglish || vocabCount > 0) ? () => setShowVocabSheet(true) : undefined}
        onRefetch={/^https?:/i.test(page.url) ? onRefetch : undefined} onClose={() => setShowMore(false)} />}
      {toast && <div className="fixed bottom-[calc(env(safe-area-inset-bottom)+76px)] left-1/2 -translate-x-1/2 rounded-full bg-black/75 px-4 py-2 text-sm text-white">{toast}</div>}
    </div>
  )
}

/** PDFs open in the system viewer (full pages, zoom, search) via a downloaded copy. */
function PdfNotice({ page }: { page: SavedPageEntry }) {
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  const openPdf = async () => {
    setBusy(true)
    setErr(undefined)
    // Open the tab inside the tap (pop-up rules), then point it at the file once downloaded.
    const tab = window.open('', '_blank')
    try {
      const blob = new Blob([await fetchBlob(page.driveFileId!)], { type: 'application/pdf' })
      const url = URL.createObjectURL(blob)
      if (tab) tab.location.href = url
      else location.href = url
    } catch (e) {
      tab?.close()
      setErr(e instanceof NeedAuth ? '登录已过期：回到列表点「刷新」后再试。' : e instanceof Error ? e.message : String(e))
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="mx-auto max-w-md py-12 text-center">
      <h1 className="mb-2 text-lg font-semibold">{page.title}</h1>
      <p className="muted mb-6 text-sm">PDF 用系统自带的阅读器打开。</p>
      <button onClick={() => void openPdf()} disabled={busy} className="w-full rounded-xl bg-[#2563EB] px-4 py-3 text-white disabled:opacity-60">{busy ? '下载中…' : '打开 PDF'}</button>
      {isGoogleDriveFile(page.driveFileId) && <a className="mt-3 block text-sm" href={`https://drive.google.com/file/d/${page.driveFileId}/view`} target="_blank" rel="noreferrer noopener">在 Google Drive 中打开</a>}
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
    </div>
  )
}
