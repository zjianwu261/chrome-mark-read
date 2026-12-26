import { useEffect, useState, type RefObject } from 'react'
import { bookAnchor } from './sanitize'

/** One entry of an article's table of contents, with the element it jumps to. */
export interface TocEntry { label: string; depth: number; el: HTMLElement }

/**
 * The article's table of contents: a converted book's own 目录 (#mrb-toc, its links → the chapter anchors),
 * else the article's headings (h1–h3, when there are at least three). Recomputed when the text changes.
 */
export function useArticleToc(content: RefObject<HTMLElement | null>, key: unknown): { entries: TocEntry[]; fromBook: boolean } {
  const [toc, setToc] = useState<{ entries: TocEntry[]; fromBook: boolean }>({ entries: [], fromBook: false })
  useEffect(() => {
    const root = content.current
    if (!root) { setToc({ entries: [], fromBook: false }); return }
    const nav = root.querySelector('#mrb-toc')
    if (nav) {
      const entries: TocEntry[] = []
      for (const a of nav.querySelectorAll<HTMLAnchorElement>('a[href^="#mrb-"]')) {
        const el = bookAnchor(a.getAttribute('href')!)
        let depth = 0
        for (let p = a.parentElement; p && p !== nav; p = p.parentElement) if (p.tagName === 'UL' || p.tagName === 'OL') depth++
        const label = (a.textContent ?? '').replace(/\s+/g, ' ').trim()
        if (el && label) entries.push({ label, depth: Math.max(0, depth - 1), el })
      }
      setToc({ entries, fromBook: true })
      return
    }
    const hs = [...root.querySelectorAll<HTMLElement>('h1, h2, h3')]
    const top = Math.min(...hs.map((h) => Number(h.tagName[1])))
    const entries = hs.map((h) => ({ label: (h.textContent ?? '').replace(/\s+/g, ' ').trim().slice(0, 80), depth: Number(h.tagName[1]) - top, el: h })).filter((e) => e.label)
    setToc({ entries: entries.length >= 3 ? entries : [], fromBook: false })
  }, [content, key])
  return toc
}

/** Ticking entries instead of jumping to them (reader/BookToc.tsx). */
export interface TocPick {
  /** inside = goes along with a ticked entry above it; empty = nothing there to take. */
  state(i: number): 'on' | 'off' | 'inside' | 'empty'
  toggle(i: number): void
  /** For an entry with others below it: tick those. */
  below(i: number): { count: number; on: boolean; toggle(): void } | undefined
}

/** The list: current chapter marked (follows scrolling), click to jump (below `offsetTop`, the sticky bar). */
export function ArticleTocList({ entries, offsetTop = 0, pick }: { entries: TocEntry[]; offsetTop?: number; pick?: TocPick }) {
  const [current, setCurrent] = useState(-1)
  useEffect(() => {
    let raf = 0
    const look = () => {
      raf = 0
      const line = offsetTop + 24
      let i = -1
      for (const [k, e] of entries.entries()) { if (e.el.getBoundingClientRect().top <= line) i = k; else if (i >= 0) break }
      setCurrent(i)
    }
    const on = () => { if (!raf) raf = requestAnimationFrame(look) }
    look()
    addEventListener('scroll', on, { passive: true })
    addEventListener('resize', on)
    return () => { removeEventListener('scroll', on); removeEventListener('resize', on); cancelAnimationFrame(raf) }
  }, [entries, offsetTop])
  // Keep the current chapter in view inside the list.
  useEffect(() => { document.querySelector('[data-toc-current="true"]')?.scrollIntoView({ block: 'nearest' }) }, [current])

  if (pick) return (
    <ul className="text-[13px] leading-snug" data-toc-pick>
      {entries.map((e, i) => {
        const state = pick.state(i)
        const below = pick.below(i)
        return (
          <li key={i} className="flex items-start gap-1.5 py-1 pr-1" style={{ paddingLeft: 4 + e.depth * 14 }}>
            <label className={`flex min-w-0 flex-1 items-start gap-1.5 ${state === 'empty' ? 'opacity-50' : 'cursor-pointer'}`}
              title={state === 'empty' ? '这一条没有正文' : state === 'inside' ? '已经包含在上面勾选的那一篇里；勾上就单独存成一篇' : e.label}>
              <input type="checkbox" className="mt-0.5 flex-none" checked={state === 'on'} disabled={state === 'empty'} onChange={() => pick.toggle(i)}
                ref={(el) => { if (el) el.indeterminate = state === 'inside' }} />
              <span className="min-w-0 break-words" style={{ color: i === current ? 'var(--link)' : undefined, fontWeight: state === 'on' ? 600 : undefined }}>{e.label}</span>
            </label>
            {below && <button className="flex-none text-[12px] hover:underline" style={{ color: 'var(--link)' }} title={below.on ? '取消下面各条' : '把下面各条都勾上，每条一篇'}
              onClick={below.toggle}>{below.on ? '取消' : '选'}下面 {below.count} 篇</button>}
          </li>
        )
      })}
    </ul>
  )

  return (
    <ul className="text-[13px] leading-snug">
      {entries.map((e, i) => (
        <li key={i}>
          <button data-toc-current={i === current} title={e.label}
            onClick={() => scrollTo(0, Math.max(0, e.el.getBoundingClientRect().top + scrollY - offsetTop - 8))}
            className="block w-full truncate rounded py-1 pr-2 text-left hover:opacity-80"
            style={{ paddingLeft: 8 + e.depth * 14, color: i === current ? 'var(--link)' : e.depth ? 'var(--muted)' : undefined, fontWeight: i === current ? 600 : undefined,
              background: i === current ? 'color-mix(in srgb, var(--link) 12%, transparent)' : undefined, borderLeft: `3px solid ${i === current ? 'var(--link)' : 'transparent'}` }}>
            {e.label}
          </button>
        </li>
      ))}
    </ul>
  )
}
