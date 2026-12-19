const DROP = 'script,style,link,meta,iframe,frame,object,embed,form,input,button,textarea,select,noscript,template,svg'

/** Page content comes from arbitrary sites: keep only inert markup. */
export function sanitize(html: string): string {
  const doc = new DOMParser().parseFromString(html, 'text/html')
  doc.querySelectorAll(DROP).forEach((el) => el.remove())
  for (const el of doc.body.querySelectorAll('*')) {
    for (const attr of [...el.attributes]) {
      const name = attr.name.toLowerCase()
      const value = attr.value.trim().toLowerCase()
      if (name.startsWith('on') || name === 'style' || name === 'class' || name === 'id'
        || ((name === 'href' || name === 'src' || name === 'xlink:href') && /^(javascript|vbscript|data:text)/.test(value))) {
        el.removeAttribute(attr.name)
      }
    }
    if (el.tagName === 'IMG') fixLazyImage(el as HTMLImageElement)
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
