import { useMemo, useState, type RefObject } from 'react'
import { ArticleTocList, type TocEntry } from '../shared/ArticleToc'
import { bookPieces, pieceHtml, type Piece } from '../shared/bookPieces'

/**
 * A converted book's 目录 with 「选文章另存」: tick chapters, each becomes an article of its own in 稍后阅读.
 * `onSave` gets the articles and returns the line to show.
 */
export function BookToc({ entries, offsetTop, content, onSave }: {
  entries: TocEntry[]; offsetTop: number; content: RefObject<HTMLElement | null>
  onSave: (articles: { title: string; content: string; anchor: string; range: Range }[]) => Promise<{ text: string; open?: () => void }>
}) {
  const [picked, setPicked] = useState<ReadonlySet<number>>()
  const [busy, setBusy] = useState(false)
  const [said, setSaid] = useState<{ text: string; open?: () => void }>()
  const picking = !!picked
  // Measured when picking starts (it reads the whole book).
  const pieces = useMemo(() => picking && content.current ? bookPieces(content.current, entries) : undefined, [picking, entries, content])
  const cut: Piece[] = useMemo(() => (pieces && picked ? pieces.cut(picked) : []), [pieces, picked])
  const btn = 'chip flex-none rounded-md px-2 py-0.5 disabled:opacity-50'

  if (!picked || !pieces) return (
    <>
      <div className="mb-2 flex flex-wrap items-center gap-2 text-[12.5px]">
        <button data-pick-start className={btn} title="把书里的文章挑出来，每篇单独存进稍后阅读" onClick={() => { setSaid(undefined); setPicked(new Set()) }}>☑ 选文章另存</button>
        {said && <span data-pick-said role="status" className="muted min-w-0">{said.text}{said.open && <button className="ml-1.5 underline" style={{ color: 'var(--link)' }} onClick={said.open}>打开</button>}</span>}
      </div>
      <ArticleTocList entries={entries} offsetTop={offsetTop} />
    </>
  )

  const toggle = (which: number[], on: boolean) => setPicked((old) => { const s = new Set(old); for (const i of which) { if (on) s.add(i); else s.delete(i) } return s })
  const withText = entries.map((_, i) => i).filter((i) => pieces.own[i])
  const all = withText.length > 0 && withText.every((i) => picked.has(i))
  const inside = new Set([...picked].flatMap((i) => pieces.under(i)))
  const save = async () => {
    setBusy(true)
    try {
      const articles = cut.map(({ index, range }) => ({
        title: entries[index].label, content: pieceHtml(range, entries[index].label), anchor: entries[index].el.id, range,
      }))
      setSaid(await onSave(articles))
      setPicked(undefined)
    } catch (e) {
      setSaid({ text: `没有存成：${e instanceof Error ? e.message : String(e)}` })
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      <div className="bar sticky -top-4 z-10 -mx-1 mb-2 px-1 py-2 text-[12.5px]" data-pick-bar>
        <div className="flex flex-wrap items-center gap-2">
          <button data-pick-save className="flex-none rounded-md px-2.5 py-0.5 font-medium text-white disabled:opacity-50" style={{ background: 'var(--link)' }}
            disabled={busy || !cut.length} onClick={() => void save()}>{busy ? '正在保存…' : cut.length ? `另存为 ${cut.length} 篇` : '另存'}</button>
          <button data-pick-all className={btn} disabled={busy} onClick={() => setPicked(new Set(all ? [] : withText))}>{all ? '全不选' : '全选'}</button>
          <button className={btn} disabled={busy} onClick={() => { setPicked(undefined); setSaid(undefined) }}>取消</button>
        </div>
        <p className="muted mt-1.5 leading-snug">{said?.text ?? '勾选的每一条单独存成一篇；勾上级会连同下面的小节存成一篇，小节也勾上就分开存。'}</p>
      </div>
      <ArticleTocList entries={entries} offsetTop={offsetTop} pick={{
        state: (i) => picked.has(i) ? 'on' : inside.has(i) ? 'inside' : pieces.own[i] || pieces.under(i).some((k) => pieces.own[k]) ? 'off' : 'empty',
        toggle: (i) => { if (!busy) toggle([i], !picked.has(i)) },
        below: (i) => {
          const ks = pieces.under(i).filter((k) => pieces.own[k])
          if (!ks.length) return undefined
          const on = ks.every((k) => picked.has(k))
          return { count: ks.length, on, toggle: () => { if (!busy) toggle(ks, !on) } }
        },
      }} />
    </>
  )
}
