import { lazy, Suspense, useEffect, useMemo, useRef, useState } from 'react'
import { parsePageHtml } from '../background/pageHtml'
import { isFileEntry } from '../shared/books'
import { MARKDOWN_CSS } from '../shared/markdownCss'
import type { SavedPageEntry } from '../shared/messages'
import { SIZE, THEMES, WIDTHS, type Prefs, type Theme, type Width } from '../shared/readerPrefs'
import { isDone } from '../shared/readPos'
import { jumpToBookAnchor, sanitize } from '../shared/sanitize'
import { StarButton, isStarred } from '../shared/Star'
import { setTouchLog as setTouchLogOn, touchLogOn } from '../shared/touchLog'
import { Annotator, MarksList } from './Annotate'
import { getCachedArticle, putCachedArticle, type CachedArticle } from './cache'
import { Dock } from './Dock'
import { FullscreenButton } from './FullscreenButton'
import { fetchBlob, fetchText, hasToken, NeedAuth } from './google'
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

/** Which version of the text Drive has: stars, tags or 归档 changes don't make the copy on this device outdated. */
const contentVersion = (p: SavedPageEntry) => p.contentAt ?? p.updatedAt

interface ReaderProps { id: string; page?: SavedPageEntry; prefs: Prefs; setPrefs: (p: Prefs) => void; eink: boolean; setEink: (on: boolean) => void; onBack: () => void; onCached: (id: string) => void; onSettings: () => void; listReady: boolean
  onArchive?: () => void; onDelete?: () => void; onRefetch?: () => void; onStar?: (on: boolean) => void; onDone?: (done: boolean) => void }

export function Reader({ id, page, prefs, setPrefs, eink, setEink, onBack, onCached, onSettings, listReady, onArchive, onDelete, onRefetch, onStar, onDone }: ReaderProps) {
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
    const f = (e: MouseEvent) => { jumpToBookAnchor(e, document.querySelector('.reader > header')?.getBoundingClientRect().bottom ?? 0) }
    document.addEventListener('click', f, true)
    return () => document.removeEventListener('click', f, true)
  }, [])
  const restored = useRef(false)
  useEffect(() => { touchRead(id); return () => { if (navigator.onLine && hasToken()) void pushReading() } }, [id])
  const content = useRef<HTMLDivElement>(null)
  const [showMarks, setShowMarks] = useState(false)
  const url = markUrl(page?.url || article?.url || '')
  const [markCount, setMarkCount] = useState(0)
  useEffect(() => {
    if (!url) return
    const count = () => setMarkCount(Object.keys(marksFor(url)).length)
    void loadMarks().then(count)
    return onMarks(count)
  }, [url])

  useEffect(() => {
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
            if (alive && fresh.content !== cached.content) setArticle(a)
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
  const { pageInfo, pageMask, turnRef } = useEinkPaging(eink, article, `${prefs.size} ${prefs.font} ${prefs.width} ${margin}`)

  // 水墨屏模式 turns whole pages, measured from under the header: there it stays.
  const away = useScrolledAway() && !showPrefs && !eink

  const theme = prefs.theme
  return (
    <div className="reader min-h-screen" data-theme={theme}>
      <div className="fixed inset-x-0 top-0 z-[11] h-[env(safe-area-inset-top)]" style={{ background: 'var(--bg)' }} />
      <header style={slideUp(away)} className="bar sticky top-0 z-10 flex items-center gap-2 border-b px-2 pb-2 pt-[calc(env(safe-area-inset-top)+8px)]">
        <button onClick={onBack} className="px-2 py-1 text-[15px] text-[var(--link)]">‹ 列表</button>
        <div className="muted min-w-0 flex-1 truncate text-center text-sm">{article?.siteName || page?.siteName}{pageInfo && <span className="ml-2 tabular-nums">{pageInfo}</span>}</div>
        {onStar && page && <StarButton on={isStarred(page)} size={21} className="px-2 py-1" onChange={onStar} />}
        <FullscreenButton />
        <button ref={prefsButton} onClick={() => setShowPrefs((v) => !v)} className="px-3 py-1 text-[15px]" aria-pressed={showPrefs}>Aa</button>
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

      <main className="pb-[calc(env(safe-area-inset-bottom)+96px)] pt-5"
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
          <p className="muted py-16 text-center text-sm">正在从 Google Drive 下载…</p>
        ) : (
          <article className="reader-article mx-auto" data-font={prefs.font} style={{ fontSize: prefs.size, maxWidth: WIDTHS[prefs.width]?.max ?? 800 }}>
            <h1>{article.title}</h1>
            <p className="muted !mt-0 text-[0.8em]">
              {[article.byline, article.siteName, new Date(article.savedAt).toLocaleDateString('zh-CN')].filter(Boolean).join(' · ')}
              {/^https?:/i.test(article.url) && <> · <a href={article.url} target="_blank" rel="noreferrer noopener">原网页</a></>}
            </p>
            <div ref={content} dangerouslySetInnerHTML={{ __html: html }} />
            {/* Reading to the end marks it by itself; this shows it, and changes it either way. */}
            {onDone && page && (
              <div className="mb-6 mt-10 border-t pt-6 text-center" style={{ borderColor: 'var(--line)' }}>
                <button className="chip rounded-lg px-4 py-2 text-sm" onClick={() => onDone(!isDone(page, getPos(id)))}>{isDone(page, getPos(id)) ? `✓ 已读完 · ${page.archived || isStarred(page) ? '改回没读完' : '放回 Inbox'}` : '标为读完'}</button>
              </div>
            )}
          </article>
        )}
      </main>
      <style>{MARKDOWN_CSS}</style>
      {pageMask != null && <div className="pointer-events-none fixed inset-x-0 bottom-0 z-[15]" style={{ top: pageMask, background: 'var(--bg)' }} />}
      {pinchSize != null && <div className="pointer-events-none fixed left-1/2 top-1/3 z-50 -translate-x-1/2 rounded-2xl bg-black/75 px-5 py-3 text-lg text-white">字号 {pinchSize}</div>}
      {article && url && <Annotator root={content} url={url} html={html} title={article.title} onNeedSettings={onSettings} />}
      {showMarks && url && <MarksList root={content} url={url} onClose={() => setShowMarks(false)} />}
      <Dock eink={eink} onTurn={eink && arrows && (article || page?.kind === 'ebook') ? (d) => article ? turnRef.current?.(d) : bookTurn.current?.(d) : undefined} archived={!!page?.archived} marks={article ? markCount : undefined} onMarks={() => setShowMarks(true)}
        shareUrl={[article?.url, page?.url].find((u) => u && /^https?:/i.test(u))} title={article?.title || page?.title} onArchive={onArchive} onDelete={onDelete} onRefetch={/^https?:/i.test(page?.url ?? '') ? onRefetch : undefined} />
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
      <a className="mt-3 block text-sm" href={`https://drive.google.com/file/d/${page.driveFileId}/view`} target="_blank" rel="noreferrer noopener">在 Google Drive 中打开</a>
      {err && <p className="mt-3 text-sm text-red-600">{err}</p>}
    </div>
  )
}
