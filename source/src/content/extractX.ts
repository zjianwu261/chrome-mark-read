/**
 * Dedicated extractor for X (x.com / twitter.com) Articles (longform Draft.js views) and Posts / Self-Threads.
 *
 * Why: X renders everything in deeply nested React / Draft.js <div> & <span> trees without semantic <p> tags,
 * which causes @mozilla/readability to frequently return null, strip article bodies/images, or pick up sidebar junk.
 */

export interface ExtractedArticle {
  title: string
  content: string
  byline: string
  siteName: string
  url: string
}

export type XExtractResult =
  | { handled: false }
  | { handled: true; ok: true; article: ExtractedArticle }
  | { handled: true; ok: false; error: string }

const X_HOST = /^(?:www\.|mobile\.|m\.)?(?:x|twitter)\.com$/i
const X_POST_OR_ARTICLE = /^\/(?:[^/]+\/(?:status|articles?)\/\d+|i\/(?:articles?|status)\/\d+)/i

export function isXUrl(raw: string): boolean {
  try { return X_HOST.test(new URL(raw).hostname) } catch { return false }
}

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

const escapeAttr = (s: string) => escapeHtml(s)

function resolveXUrl(href: string): string {
  const s = href.trim()
  if (!s) return ''
  if (/^https?:\/\//i.test(s)) return s
  if (s.startsWith('/')) return 'https://x.com' + s
  return ''
}

function isEmojiImg(el: Element): boolean {
  const src = el.getAttribute('src') ?? ''
  return /twimg\.com\/emoji\//i.test(src) || (el.getAttribute('draggable') === 'false' && !!el.getAttribute('alt') && /emoji/i.test(src))
}

function isContentImageSrc(src: string): boolean {
  if (!src || src.startsWith('data:') || !/^https?:\/\//i.test(src)) return false
  if (/twimg\.com\/(?:profile_images|profile_banners|emoji|hashflags)\//i.test(src)) return false
  return true
}

/** Deduplication key for X media URLs (e.g. same pbs.twimg.com/media/<id> with different ?name= sizes). */
function mediaKey(src: string): string {
  try {
    const u = new URL(src)
    if (u.hostname.endsWith('twimg.com')) return u.origin + u.pathname
    return src
  } catch { return src }
}

function bgImageUrl(el: Element): string | undefined {
  const style = el.getAttribute('style') ?? ''
  const m = /background-image\s*:\s*url\((['"]?)(https?:\/\/[^'")]+)\1\)/i.exec(style)
  return m?.[2] && isContentImageSrc(m[2]) ? m[2] : undefined
}

const SKIP_TAGS = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'SVG', 'NAV', 'FOOTER', 'FORM', 'INPUT', 'TEXTAREA'])
const SKIP_TESTIDS = new Set(['caret', 'reply', 'retweet', 'like', 'bookmark', 'share', 'app-text-transition-container', 'socialContext', 'placementTracking', 'inline_reply_offscreen', 'sidebarColumn', 'BottomBar', 'DMDrawer'])

function shouldSkip(el: Element, exclude?: Set<Element>): boolean {
  if (exclude?.has(el)) return true
  if (SKIP_TAGS.has(el.tagName)) return true
  if (el.tagName === 'HEADER' && el.getAttribute('role') === 'banner') return true
  const tid = el.getAttribute('data-testid') ?? ''
  if (SKIP_TESTIDS.has(tid)) return true
  if (el.tagName === 'BUTTON' && !el.querySelector('img')) return true
  if (el.getAttribute('role') === 'button' && !el.querySelector('img,[data-testid="tweetText"],[data-testid="longformRichTextComponent"]')) {
    const label = (el.getAttribute('aria-label') ?? el.textContent ?? '').trim()
    if (!label || /^(copy|复制|follow|关注|subscribe|订阅|share|分享|show more|显示更多|more|更多|\d+)$/i.test(label)) return true
  }
  return false
}

/** Serialize inline formatting inside a paragraph/heading/tweetText while converting emoji <img> to alt text. */
function serializeInline(node: Node, exclude?: Set<Element>): string {
  if (node.nodeType === 3 /* TEXT_NODE */) return escapeHtml(node.textContent ?? '')
  if (node.nodeType !== 1 /* ELEMENT_NODE */) return ''
  const el = node as Element
  if (shouldSkip(el, exclude)) return ''
  const tag = el.tagName
  if (tag === 'BR') return '\n'
  if (tag === 'IMG') {
    if (isEmojiImg(el)) return escapeHtml(el.getAttribute('alt') ?? '')
    return ''
  }
  const inner = [...el.childNodes].map((c) => serializeInline(c, exclude)).join('')
  if (!inner) return ''
  if (tag === 'STRONG' || tag === 'B') return `<strong>${inner}</strong>`
  if (tag === 'EM' || tag === 'I') return `<em>${inner}</em>`
  if (tag === 'CODE') return `<code>${inner}</code>`
  if (tag === 'DEL' || tag === 'S') return `<del>${inner}</del>`
  if (tag === 'A') {
    const href = resolveXUrl(el.getAttribute('href') ?? '')
    return href ? `<a href="${escapeAttr(href)}">${inner}</a>` : inner
  }
  // Inline bold/italic via style on Draft.js spans
  const style = el.getAttribute('style') ?? ''
  let out = inner
  if (/font-weight\s*:\s*(?:bold|[6-9]00)/i.test(style)) out = `<strong>${out}</strong>`
  if (/font-style\s*:\s*italic/i.test(style)) out = `<em>${out}</em>`
  return out
}

/** Convert newline-delimited inline HTML (like X tweetText) into clean <p> paragraphs. */
function linesToParagraphs(inlineHtml: string): string {
  return inlineHtml
    .replace(/\r/g, '')
    .split(/\n{2,}/)
    .map((block) => block.trim())
    .filter(Boolean)
    .map((block) => `<p>${block.replace(/\n/g, '<br>')}</p>`)
    .join('\n')
}

function parseUserName(el: Element | null): { name: string; handle: string } {
  if (!el) return { name: '', handle: '' }
  const text = (el.textContent ?? '').replace(/\s+/g, ' ').trim()
  const handleMatch = /@([A-Za-z0-9_]{1,30})/.exec(text)
  const handle = handleMatch ? handleMatch[1] : ''
  let name = ''
  if (handleMatch) {
    name = text.slice(0, handleMatch.index).replace(/[·•\s]+$/, '').trim()
  } else {
    name = text.split('·')[0].trim()
  }
  return { name, handle }
}

function formatByline(user: { name: string; handle: string }): string {
  if (user.name && user.handle) return `${user.name} (@${user.handle})`
  return user.name || (user.handle ? `@${user.handle}` : '')
}

function pushImage(out: string[], seenImgs: Set<string>, src: string, alt = '') {
  if (!isContentImageSrc(src)) return
  const key = mediaKey(src)
  if (seenImgs.has(key)) return
  seenImgs.add(key)
  out.push(`<p><img src="${escapeAttr(src)}"${alt && alt !== 'Image' && alt !== '图像' ? ` alt="${escapeAttr(alt)}"` : ''}></p>`)
}

function collectImagesFrom(root: Element, out: string[], seenImgs: Set<string>, exclude?: Set<Element>) {
  for (const img of [...root.querySelectorAll('img')]) {
    if (exclude && isInsideAny(img, exclude)) continue
    if (isEmojiImg(img)) continue
    const src = img.getAttribute('src') ?? ''
    pushImage(out, seenImgs, src, img.getAttribute('alt') ?? '')
  }
  for (const div of [...root.querySelectorAll('[style*="background-image"]')]) {
    if (exclude && isInsideAny(div, exclude)) continue
    if (div.querySelector('img')) continue
    const bg = bgImageUrl(div)
    if (bg) pushImage(out, seenImgs, bg)
  }
}

function isInsideAny(el: Element, set: Set<Element>): boolean {
  let cur: Element | null = el
  while (cur) {
    if (set.has(cur)) return true
    cur = cur.parentElement
  }
  return false
}

const BLOCK_CLASS_HEADING = (cls: string): 'h2' | 'h3' | 'h4' | undefined => {
  if (/longform-header-one|header-one/i.test(cls)) return 'h2'
  if (/longform-header-two|header-two/i.test(cls)) return 'h3'
  if (/longform-header-three|header-three/i.test(cls)) return 'h4'
  return undefined
}

/** Serialize an X Article (Draft.js / longform) DOM subtree into clean semantic HTML blocks. */
function serializeArticleBody(root: Element, out: string[], seenImgs: Set<string>, exclude: Set<Element>) {
  const walk = (el: Element) => {
    if (shouldSkip(el, exclude)) return
    const tag = el.tagName
    const cls = el.getAttribute('class') ?? ''
    const tid = el.getAttribute('data-testid') ?? ''

    // Code block
    if (tag === 'PRE' || tid === 'markdown-code-block') {
      const codeEl = el.querySelector('code') ?? el
      const text = (codeEl.textContent ?? '').replace(/^\n+|\n+$/g, '')
      if (text.trim()) out.push(`<pre><code>${escapeHtml(text)}</code></pre>`)
      return
    }

    // Horizontal rule
    if (tag === 'HR') { out.push('<hr>'); return }

    // Embedded tweet inside an X Article
    if (tid === 'tweet' && el !== root && el.querySelector('[data-testid="tweetText"]')) {
      const qHtml = renderTweetHtml(el, seenImgs, true)
      if (qHtml) out.push(`<blockquote>${qHtml}</blockquote>`)
      return
    }

    // Direct image
    if (tag === 'IMG') {
      if (!isEmojiImg(el)) pushImage(out, seenImgs, el.getAttribute('src') ?? '', el.getAttribute('alt') ?? '')
      return
    }

    // Headings
    const headingTag = /^(H1|H2|H3|H4)$/.test(tag)
      ? (tag === 'H1' ? 'h2' : tag.toLowerCase())
      : BLOCK_CLASS_HEADING(cls)
    if (headingTag) {
      const inline = serializeInline(el, exclude).replace(/\s+/g, ' ').trim()
      if (inline) out.push(`<${headingTag}>${inline}</${headingTag}>`)
      return
    }

    // Blockquote
    if (tag === 'BLOCKQUOTE' || /longform-blockquote/i.test(cls)) {
      const inner: string[] = []
      const hasBlocks = !!el.querySelector('p,h1,h2,h3,h4,ul,ol,pre,[data-block="true"],.public-DraftStyleDefault-block')
      if (hasBlocks) {
        for (const c of [...el.children]) serializeArticleBody(c, inner, seenImgs, exclude)
      } else {
        const inline = serializeInline(el, exclude).trim()
        if (inline) inner.push(linesToParagraphs(inline))
      }
      if (inner.length) out.push(`<blockquote>${inner.join('\n')}</blockquote>`)
      return
    }

    // Lists
    if (tag === 'UL' || tag === 'OL') {
      const items = [...el.children]
        .filter((c) => c.tagName === 'LI')
        .map((li) => serializeInline(li, exclude).replace(/\n+/g, '<br>').trim())
        .filter(Boolean)
      if (items.length) {
        const t = tag.toLowerCase()
        out.push(`<${t}>${items.map((x) => `<li>${x}</li>`).join('')}</${t}>`)
      }
      return
    }

    // Figure (image + optional caption)
    if (tag === 'FIGURE') {
      collectImagesFrom(el, out, seenImgs, exclude)
      const cap = el.querySelector('figcaption')?.textContent?.trim()
      if (cap) out.push(`<p><em>${escapeHtml(cap)}</em></p>`)
      return
    }

    // Draft.js text block or paragraph
    const isDraftBlock = tag === 'P'
      || el.getAttribute('data-block') === 'true'
      || /public-DraftStyleDefault-block|longform-unstyled/i.test(cls)
    if (isDraftBlock) {
      // A Draft.js atomic block may wrap an image, code block, tweet, or hr
      if (el.querySelector('pre,blockquote,ul,ol,hr,[data-testid="markdown-code-block"],[data-testid="tweet"]')) {
        for (const c of [...el.children]) walk(c)
        return
      }
      collectImagesFrom(el, out, seenImgs, exclude)
      const inline = serializeInline(el, exclude).trim()
      if (inline) out.push(linesToParagraphs(inline))
      return
    }

    // Background-image media div without <img> child
    const bg = !el.querySelector('img') ? bgImageUrl(el) : undefined
    if (bg) pushImage(out, seenImgs, bg)

    // Generic container: recurse into child elements, or if leaf text block, emit paragraph
    if (el.children.length > 0) {
      const hasStructuralChild = !!el.querySelector('div,p,section,article,h1,h2,h3,h4,ul,ol,li,blockquote,pre,figure,hr,img,[data-block="true"]')
      if (hasStructuralChild) {
        for (const c of [...el.children]) walk(c)
      } else {
        const inline = serializeInline(el, exclude).trim()
        if (inline) out.push(linesToParagraphs(inline))
      }
    } else {
      const text = (el.textContent ?? '').trim()
      if (text) out.push(`<p>${escapeHtml(text)}</p>`)
    }
  }

  walk(root)
}

/** Find a quoted tweet container inside a tweet <article> (distinct from the main tweet). */
function findQuotedTweets(tweet: Element): Element[] {
  const quotes: Element[] = []
  // X renders quoted tweets inside a role="link" or nested wrapper containing its own User-Name / tweetText
  for (const cand of [...tweet.querySelectorAll('[role="link"], [data-testid="quoteTweet"]')]) {
    if (cand.tagName === 'A') continue
    if (!cand.querySelector('[data-testid="tweetText"], [data-testid="tweetPhoto"]')) continue
    if (!cand.querySelector('[data-testid="User-Name"]')) continue
    if (quotes.some((q) => q.contains(cand) || cand.contains(q))) continue
    quotes.push(cand)
  }
  return quotes
}

/** Render a single tweet (or quoted tweet) into clean HTML. */
function renderTweetHtml(tweet: Element, seenImgs: Set<string>, isQuote = false): string {
  const parts: string[] = []
  const quotes = isQuote ? [] : findQuotedTweets(tweet)
  const exclude = new Set<Element>(quotes)

  if (isQuote) {
    const qUser = parseUserName(tweet.querySelector('[data-testid="User-Name"]'))
    const label = formatByline(qUser)
    if (label) parts.push(`<p><strong>${escapeHtml(label)}</strong></p>`)
  }

  // Primary tweet text(s)
  for (const textEl of [...tweet.querySelectorAll('[data-testid="tweetText"]')]) {
    if (isInsideAny(textEl, exclude)) continue
    const inline = serializeInline(textEl, exclude).trim()
    if (inline) parts.push(linesToParagraphs(inline))
  }

  // Attached photos (excluding quote photos)
  for (const photoBox of [...tweet.querySelectorAll('[data-testid="tweetPhoto"]')]) {
    if (isInsideAny(photoBox, exclude)) continue
    collectImagesFrom(photoBox, parts, seenImgs, exclude)
  }

  // Video poster fallback
  for (const video of [...tweet.querySelectorAll('video[poster]')]) {
    if (isInsideAny(video, exclude)) continue
    const poster = video.getAttribute('poster') ?? ''
    if (poster) {
      pushImage(parts, seenImgs, poster, '视频封面')
    }
  }

  // Link preview card / X Article preview card
  for (const card of [...tweet.querySelectorAll('[data-testid="card.wrapper"], [data-testid="article-preview-card"], [data-testid="twitterArticlePreview"]')]) {
    if (isInsideAny(card, exclude)) continue
    collectImagesFrom(card, parts, seenImgs, exclude)
    const linkEl = card.querySelector('a[href]')
    const href = linkEl ? resolveXUrl(linkEl.getAttribute('href') ?? '') : ''
    const cardText = (card.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (cardText) {
      parts.push(href ? `<blockquote><p><a href="${escapeAttr(href)}">${escapeHtml(cardText)}</a></p></blockquote>`
        : `<blockquote><p>${escapeHtml(cardText)}</p></blockquote>`)
    }
  }

  // Quoted tweets
  for (const q of quotes) {
    const qHtml = renderTweetHtml(q, seenImgs, true)
    if (qHtml) parts.push(`<blockquote>${qHtml}</blockquote>`)
  }

  return parts.join('\n')
}

function findDraftRoot(doc: Document): Element | null {
  const direct = doc.querySelector('[data-testid="longformRichTextComponent"]')
    ?? doc.querySelector('[data-testid="twitterArticleRichTextView"]')
    ?? doc.querySelector('.DraftEditor-root')
    ?? doc.querySelector('.public-DraftEditor-content')
    ?? doc.querySelector('[data-contents="true"]')
  if (direct) return direct
  const primary = doc.querySelector('[data-testid="primaryColumn"]') ?? doc.querySelector('main')
  if (!primary) return null
  const blocks = [...primary.querySelectorAll('[data-block="true"]')]
  if (blocks.length >= 2) return blocks[0].parentElement ?? primary
  return null
}

function extractLongformArticle(doc: Document, url: string): XExtractResult | undefined {
  const readView = doc.querySelector('[data-testid="twitterArticleReadView"]')
    ?? doc.querySelector('[data-testid*="ArticleReadView"]')
    ?? doc.querySelector('[data-testid*="articleReadView"]')
  const richText = findDraftRoot(doc)
  const titleEl = doc.querySelector('[data-testid="twitter-article-title"]')
    ?? doc.querySelector('[data-testid*="article-title"]')
  if (!readView && !richText && !titleEl) return undefined

  const container = readView ?? richText?.closest('article') ?? titleEl?.closest('article') ?? doc.querySelector('[data-testid="primaryColumn"]') ?? richText ?? titleEl!
  const titleText = (titleEl?.textContent ?? container.querySelector('h1')?.textContent ?? '').replace(/\s+/g, ' ').trim()
  const scopeForAuthor = doc.querySelector('[data-testid="primaryColumn"]') ?? doc
  const authorEl = container.querySelector('[data-testid="User-Name"]') ?? scopeForAuthor.querySelector('[data-testid="User-Name"]')
  const byline = formatByline(parseUserName(authorEl))

  const parts: string[] = []
  const seenImgs = new Set<string>()
  const exclude = new Set<Element>()
  if (titleEl) exclude.add(titleEl)

  // Cover image (outside rich text body)
  const coverBox = doc.querySelector('[data-testid="articleCoverImage"]')
    ?? (readView && richText ? readView : undefined)
  if (coverBox) {
    const coverExclude = new Set<Element>(exclude)
    if (richText && coverBox !== richText) coverExclude.add(richText)
    collectImagesFrom(coverBox, parts, seenImgs, coverExclude)
  }

  const bodyRoot = richText ?? readView ?? container
  if (bodyRoot) serializeArticleBody(bodyRoot, parts, seenImgs, exclude)

  const content = parts.join('\n').trim()
  if (!content) {
    // Only report loading when nothing else is rendered yet; otherwise let tweet/Readability fallback try.
    if (doc.querySelector('[role="progressbar"]')) {
      return { handled: true, ok: false, error: 'X 文章正文还在加载中，请稍候重试。' }
    }
    return undefined
  }

  const fallbackTitle = (doc.title || '').replace(/\s*\/\s*X\s*$/i, '').trim()
  const title = titleText || fallbackTitle || (byline ? `${byline} 的 X 文章` : 'X 文章')
  return {
    handled: true,
    ok: true,
    article: { title, content, byline, siteName: 'X', url },
  }
}

function statusIdFromUrl(url: string): string | undefined {
  try { return /\/status\/(\d+)/i.exec(new URL(url).pathname)?.[1] } catch { return undefined }
}

function tweetMatchesStatusId(tweet: Element, statusId: string): boolean {
  const quotes = new Set(findQuotedTweets(tweet))
  for (const a of [...tweet.querySelectorAll(`a[href*="/status/${statusId}"]`)]) {
    if (isInsideAny(a, quotes)) continue
    if (a.querySelector('time') || new RegExp(`/status/${statusId}(?:$|[/?#])`, 'i').test(a.getAttribute('href') ?? '')) return true
  }
  return false
}

function extractStatusPost(doc: Document, url: string): XExtractResult {
  const primary = doc.querySelector('[data-testid="primaryColumn"]') ?? doc.querySelector('main') ?? doc.body
  const allTweets = primary
    ? [...primary.querySelectorAll('article[data-testid="tweet"]')].filter((t) => !t.parentElement?.closest('article[data-testid="tweet"]'))
    : []

  if (!allTweets.length) {
    const bodyText = (primary?.textContent ?? doc.body?.textContent ?? '').replace(/\s+/g, ' ').trim()
    if (doc.querySelector('[role="progressbar"]') && bodyText.length < 120) {
      return { handled: true, ok: false, error: 'X 页面正在加载中，请稍候再试。' }
    }
    if (bodyText.length < 300 && /log in|sign in|登录|something went wrong|出错了|doesn['’]t exist|unavailable|已删除|无法查看/i.test(bodyText)) {
      return { handled: true, ok: false, error: '无法读取这条 X 内容（请先在浏览器里登录 X，或确认该帖未被删除 / 未设为私密）。' }
    }
    // Page has real rendered text under a different DOM structure: don't block Readability / fallback!
    if (bodyText.length >= 60) return { handled: false }
    return { handled: true, ok: false, error: '未能从当前 X 页面提取到正文内容。' }
  }

  const statusId = statusIdFromUrl(url)
  let focalIndex = statusId ? allTweets.findIndex((t) => tweetMatchesStatusId(t, statusId)) : 0
  if (focalIndex < 0) focalIndex = 0
  const focal = allTweets[focalIndex]
  const author = parseUserName(focal.querySelector('[data-testid="User-Name"]'))

  // Include consecutive self-thread replies by the exact same author directly below the focal post.
  const thread: Element[] = [focal]
  if (author.handle) {
    for (let i = focalIndex + 1; i < allTweets.length; i++) {
      const next = allTweets[i]
      if (next.querySelector('[data-testid="socialContext"]')) break
      const u = parseUserName(next.querySelector('[data-testid="User-Name"]'))
      if (!u.handle || u.handle.toLowerCase() !== author.handle.toLowerCase()) break
      thread.push(next)
    }
  }

  const seenImgs = new Set<string>()
  const blocks = thread.map((t) => renderTweetHtml(t, seenImgs, false)).filter(Boolean)
  const content = blocks.join('\n<hr>\n').trim()
  if (!content) {
    return { handled: true, ok: false, error: '未能从当前 X 帖子提取到正文或图片。' }
  }

  const firstText = (focal.querySelector('[data-testid="tweetText"]')?.textContent ?? '')
    .split('\n').map((s) => s.replace(/\s+/g, ' ').trim()).find(Boolean) ?? ''
  const cleanFirst = firstText.slice(0, 60)
  const authorLabel = author.name || (author.handle ? `@${author.handle}` : '')
  const title = cleanFirst
    ? (authorLabel ? `${authorLabel}：${cleanFirst}` : cleanFirst)
    : (authorLabel ? `${authorLabel} 的 X 帖子` : (doc.title || 'X 帖子').replace(/\s*\/\s*X\s*$/i, '').trim())

  return {
    handled: true,
    ok: true,
    article: { title, content, byline: formatByline(author), siteName: 'X', url },
  }
}

/** Extract clean HTML from an X (x.com / twitter.com) Article or Post page. */
export function extractX(doc: Document, url: string): XExtractResult {
  if (!isXUrl(url)) return { handled: false }

  // 1. X Article (longform read view — works on /article/<id>, /i/article/<id>, and /status/<id> with expanded article)
  const longform = extractLongformArticle(doc, url)
  if (longform) return longform

  // 2. X Status / Article URL (even if still loading or showing login wall, never let Readability scrape X chrome)
  let path = ''
  try { path = new URL(url).pathname } catch { /* ignore */ }
  if (X_POST_OR_ARTICLE.test(path)) return extractStatusPost(doc, url)

  // 3. Other X pages (e.g. non-post pages): fall back to Readability
  return { handled: false }
}

/**
 * Last-resort X extractor when neither known X selectors nor Readability returned content
 * (e.g. X changed its data-testid names on an article page): serializes primaryColumn / main cleanly.
 */
export function extractXFallback(doc: Document, url: string): ExtractedArticle | undefined {
  if (!isXUrl(url)) return undefined
  const scope = doc.querySelector('[data-testid="primaryColumn"]') ?? doc.querySelector('main')
  if (!scope) return undefined
  const parts: string[] = []
  const seenImgs = new Set<string>()
  const exclude = new Set<Element>()
  const h1 = scope.querySelector('h1')
  if (h1) exclude.add(h1)
  serializeArticleBody(scope, parts, seenImgs, exclude)
  const content = parts.join('\n').trim()
  const plain = content.replace(/<[^>]*>/g, '').replace(/\s+/g, '').trim()
  if (plain.length < 30 && !/<img\b/i.test(content)) return undefined
  const byline = formatByline(parseUserName(scope.querySelector('[data-testid="User-Name"]')))
  const title = (h1?.textContent ?? '').replace(/\s+/g, ' ').trim()
    || (doc.title || '').replace(/\s*\/\s*X\s*$/i, '').trim()
    || plain.slice(0, 50)
  return { title, content, byline, siteName: 'X', url }
}
