const DROP = 'script,style,link,meta,iframe,frame,object,embed,form,input,button,textarea,select,noscript,template,svg'

/** Page content comes from arbitrary sites: keep only inert markup. */
export function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll(DROP).forEach((el) => el.remove())
  for (const el of doc.body.querySelectorAll('*')) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim().toLowerCase()
      // ids: only the converted e-books' own chapter anchors (prefixed, so they can't clobber anything).
      if (name === 'id' && /^mrb-\S*$/.test(attr.value)) continue
      if (name.startsWith('on') || name === 'style' || name === 'class' || name === 'id'
        || ((name === 'href' || name === 'src' || name === 'xlink:href') && /^(javascript|vbscript|data:text)/.test(value))) {
        el.removeAttribute(attr.name)
      }
    }
    if (el.tagName === 'IMG') fixLazyImage(el as HTMLImageElement)
    if (el.tagName === 'A' && /^#mrb-/i.test(el.getAttribute('href') ?? '')) continue // a link inside the same book
    if (el.tagName === 'A') {
      el.setAttribute('target', '_blank')
      el.setAttribute('rel', 'noreferrer noopener')
    }
  }
  return doc.body.innerHTML
}

const LAZY_ATTRS = ['data-src', 'data-original', 'data-lazy-src', 'data-actualsrc', 'data-url']

/**
 * Lazy-loaded images (WeChat 公众号, many blogs) keep the real address in data-src and a blank
 * placeholder in src until scrolled into view: pages saved before that show empty boxes. Use the real
 * address, and load images without a Referer — image hosts like mmbiz.qpic.cn refuse other sites' Referer.
 */
function fixLazyImage(img: HTMLImageElement) {
  const src = img.getAttribute('src') ?? ''
  const real = LAZY_ATTRS.map((a) => img.getAttribute(a)?.trim()).find((v) => v && /^(https?:)?\/\//i.test(v))
  if (real && (!src || src.startsWith('data:') || /placeholder|blank|loading|spacer/i.test(src))) img.setAttribute('src', real)
  img.setAttribute('referrerpolicy', 'no-referrer')
  img.setAttribute('loading', 'lazy')
}

/** The element a converted book's in-book link (#mrb-…) points to. */
export function bookAnchor(href: string): HTMLElement | null {
  const id = href.slice(1)
  let plain = id
  try { plain = decodeURIComponent(id) } catch { /* a bare % in the id */ }
  return document.getElementById(id) ?? document.getElementById(plain)
}

/**
 * Clicks on a converted e-book's in-book links (#mrb-…): scroll there instead of navigating (the phone app keeps
 * its own state in the URL hash). Call from a click listener; returns true when it handled the click.
 */
export function jumpToBookAnchor(e: MouseEvent, offset = 0): boolean {
  const a = (e.target as Element | null)?.closest?.('a[href^="#mrb-"]')
  if (!a) return false
  e.preventDefault()
  const el = bookAnchor(a.getAttribute('href')!)
  if (el) scrollTo(0, Math.max(0, el.getBoundingClientRect().top + scrollY - offset - 8))
  return true
}
