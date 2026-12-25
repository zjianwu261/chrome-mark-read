import { useEffect, useState, type RefObject } from 'react'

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
        const el = document.getElementById(decodeURIComponent(a.getAttribute('href')!.slice(1)))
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

/** The list: current chapter marked (follows scrolling), click to jump (below `offsetTop`, the sticky bar). */
export function ArticleTocList({ entries, offsetTop = 0 }: { entries: TocEntry[]; offsetTop?: number }) {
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
