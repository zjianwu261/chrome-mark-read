import assert from 'node:assert/strict'
import { test } from 'node:test'
import { extractX, extractXFallback, isXUrl } from '../src/content/extractX'
import { fetchRemoteArticle } from '../src/reader/remote'
import { fakeChrome } from './fakes'
import { resetIdb } from './fakeIdb'

/** Minimal DOM implementation (Element + Text + CSS selector matching) for testing extractX in Node. */
class FakeText {
  readonly nodeType = 3
  parentElement: FakeElement | null = null
  constructor(public textContent: string) {}
}

class FakeElement {
  readonly nodeType = 1
  readonly tagName: string
  readonly attrs = new Map<string, string>()
  readonly childNodes: (FakeElement | FakeText)[] = []
  parentElement: FakeElement | null = null

  constructor(tag: string, attrs: Record<string, string> = {}, children: (FakeElement | FakeText | string)[] = []) {
    this.tagName = tag.toUpperCase()
    for (const [k, v] of Object.entries(attrs)) this.attrs.set(k.toLowerCase(), v)
    for (const c of children) {
      const node = typeof c === 'string' ? new FakeText(c) : c
      node.parentElement = this
      this.childNodes.push(node)
    }
  }

  get children(): FakeElement[] {
    return this.childNodes.filter((n): n is FakeElement => n.nodeType === 1)
  }

  get textContent(): string {
    return this.childNodes.map((n) => n.textContent).join('')
  }

  getAttribute(name: string): string | null {
    return this.attrs.get(name.toLowerCase()) ?? null
  }

  contains(other: FakeElement | null): boolean {
    let cur = other
    while (cur) { if (cur === this) return true; cur = cur.parentElement }
    return false
  }

  matches(selector: string): boolean {
    return selector.split(',').some((s) => matchCompound(this, s.trim()))
  }

  closest(selector: string): FakeElement | null {
    let cur: FakeElement | null = this
    while (cur) { if (cur.matches(selector)) return cur; cur = cur.parentElement }
    return null
  }

  querySelectorAll(selector: string): FakeElement[] {
    const out: FakeElement[] = []
    const walk = (el: FakeElement) => {
      for (const c of el.children) {
        if (c.matches(selector)) out.push(c)
        walk(c)
      }
    }
    walk(this)
    return out
  }

  querySelector(selector: string): FakeElement | null {
    return this.querySelectorAll(selector)[0] ?? null
  }
}

function matchCompound(el: FakeElement, sel: string): boolean {
  let rest = sel
  const tagM = /^([a-zA-Z0-9]+)/.exec(rest)
  if (tagM) {
    if (el.tagName !== tagM[1].toUpperCase()) return false
    rest = rest.slice(tagM[0].length)
  }
  while (rest) {
    if (rest.startsWith('.')) {
      const m = /^\.([a-zA-Z0-9_-]+)/.exec(rest)!
      const classes = (el.getAttribute('class') ?? '').split(/\s+/)
      if (!classes.includes(m[1])) return false
      rest = rest.slice(m[0].length)
    } else if (rest.startsWith('[')) {
      const m = /^\[([a-zA-Z0-9_-]+)(?:(\*?=)"([^"]*)")?\]/.exec(rest)
      if (!m) return false
      const val = el.getAttribute(m[1])
      if (val == null) return false
      if (m[2] === '=' && val !== m[3]) return false
      if (m[2] === '*=' && !val.includes(m[3])) return false
      rest = rest.slice(m[0].length)
    } else {
      return false
    }
  }
  return true
}

const h = (tag: string, attrs: Record<string, string> = {}, children: (FakeElement | string)[] = []) => new FakeElement(tag, attrs, children)
const makeDoc = (body: FakeElement, title = 'X') => ({
  title,
  body,
  querySelector: (s: string) => body.matches(s) ? body : body.querySelector(s),
  querySelectorAll: (s: string) => body.querySelectorAll(s),
}) as unknown as Document

test('isXUrl matches x.com / twitter.com and ignores subdomains like blog.x.com', () => {
  assert.equal(isXUrl('https://x.com/paulg/status/12345'), true)
  assert.equal(isXUrl('https://mobile.twitter.com/user/article/999'), true)
  assert.equal(isXUrl('https://blog.x.com/official/2026/post'), false)
  assert.equal(isXUrl('https://example.com/x.com'), false)
})

test('extractX extracts X Article (longform Draft.js view) with title, cover, headings, images, code & emoji', () => {
  const doc = makeDoc(
    h('body', {}, [
      h('main', {}, [
        h('div', { 'data-testid': 'primaryColumn' }, [
          h('article', {}, [
            h('div', { 'data-testid': 'User-Name' }, ['Paul Graham · @paulg']),
            h('div', { 'data-testid': 'twitterArticleReadView' }, [
              h('div', { 'data-testid': 'articleCoverImage' }, [
                h('img', { src: 'https://pbs.twimg.com/media/COVER1?format=jpg&name=large', alt: 'Image' }),
                // Duplicate background-image div for the same cover photo (as X renders)
                h('div', { style: 'background-image: url("https://pbs.twimg.com/media/COVER1?format=jpg&name=small")' }),
              ]),
              h('div', { 'data-testid': 'twitter-article-title' }, ['How to Write on X']),
              h('div', { 'data-testid': 'longformRichTextComponent' }, [
                h('div', { class: 'public-DraftStyleDefault-block', 'data-block': 'true' }, [
                  'First paragraph with ',
                  h('span', { style: 'font-weight: bold' }, ['bold text']),
                  ' and ',
                  h('img', { src: 'https://abs-0.twimg.com/emoji/v2/svg/1f525.svg', alt: '🔥', draggable: 'false' }),
                  ' ',
                  h('a', { href: '/paulg/status/999' }, ['a link']),
                ]),
                h('div', { class: 'longform-header-one', 'data-block': 'true' }, ['Section One']),
                h('blockquote', {}, [h('div', { 'data-block': 'true' }, ['A wise quote'])]),
                h('div', { 'data-testid': 'markdown-code-block' }, [
                  h('button', {}, ['Copy']),
                  h('pre', {}, [h('code', {}, ['const x = 1\n'])]),
                ]),
                h('div', { 'data-block': 'true' }, [
                  h('img', { src: 'https://pbs.twimg.com/media/INLINE2?format=png&name=large', alt: 'diagram' }),
                ]),
                h('ul', {}, [h('li', {}, ['Item A']), h('li', {}, ['Item B'])]),
              ]),
            ]),
          ]),
        ]),
      ]),
    ]),
    'Paul Graham on X: "How to Write on X" / X',
  )

  const res = extractX(doc, 'https://x.com/paulg/status/1234567890')
  assert.equal(res.handled, true)
  assert.equal(res.ok, true)
  assert.equal(res.article.title, 'How to Write on X')
  assert.equal(res.article.byline, 'Paul Graham (@paulg)')
  assert.equal(res.article.siteName, 'X')
  // Cover image appears once (deduped against background-image)
  assert.equal((res.article.content.match(/COVER1/g) ?? []).length, 1)
  assert.match(res.article.content, /<strong>bold text<\/strong>/)
  assert.match(res.article.content, /🔥/)
  assert.doesNotMatch(res.article.content, /twimg\.com\/emoji/)
  assert.match(res.article.content, /href="https:\/\/x\.com\/paulg\/status\/999"/)
  assert.match(res.article.content, /<h2>Section One<\/h2>/)
  assert.match(res.article.content, /<blockquote>[\s\S]*A wise quote[\s\S]*<\/blockquote>/)
  assert.match(res.article.content, /<pre><code>const x = 1<\/code><\/pre>/)
  assert.match(res.article.content, /INLINE2/)
  assert.match(res.article.content, /<ul><li>Item A<\/li><li>Item B<\/li><\/ul>/)
})

test('extractX extracts focal X status post, consecutive self-thread, quoted tweet, and stops at other users', () => {
  const doc = makeDoc(
    h('body', {}, [
      h('main', {}, [
        h('div', { 'data-testid': 'primaryColumn' }, [
          // Focal tweet
          h('article', { 'data-testid': 'tweet' }, [
            h('img', { src: 'https://pbs.twimg.com/profile_images/avatar.jpg' }),
            h('div', { 'data-testid': 'User-Name' }, ['Alice @alice_dev']),
            h('a', { href: '/alice_dev/status/555' }, [h('time', { datetime: '2026-12-28T10:00:00Z' }, ['10:00'])]),
            h('div', { 'data-testid': 'tweetText' }, ['第一条主贴内容\n\n第二段说明']),
            h('div', { 'data-testid': 'tweetPhoto' }, [
              h('img', { src: 'https://pbs.twimg.com/media/PHOTO1?format=jpg&name=large' }),
            ]),
            // Quoted tweet
            h('div', { role: 'link' }, [
              h('div', { 'data-testid': 'User-Name' }, ['Bob @bob']),
              h('div', { 'data-testid': 'tweetText' }, ['被引用的原帖']),
            ]),
          ]),
          // Self-thread continuation by same author
          h('article', { 'data-testid': 'tweet' }, [
            h('div', { 'data-testid': 'User-Name' }, ['Alice @alice_dev']),
            h('div', { 'data-testid': 'tweetText' }, ['这是同一作者接着写的第二条']),
          ]),
          // Reply by another user (must NOT be included)
          h('article', { 'data-testid': 'tweet' }, [
            h('div', { 'data-testid': 'User-Name' }, ['Charlie @charlie']),
            h('div', { 'data-testid': 'tweetText' }, ['路人评论不要抓进去']),
          ]),
        ]),
      ]),
    ]),
  )

  const res = extractX(doc, 'https://x.com/alice_dev/status/555')
  assert.equal(res.handled, true)
  assert.equal(res.ok, true)
  assert.equal(res.article.title, 'Alice：第一条主贴内容')
  assert.equal(res.article.byline, 'Alice (@alice_dev)')
  assert.match(res.article.content, /<p>第一条主贴内容<\/p>/)
  assert.match(res.article.content, /<p>第二段说明<\/p>/)
  assert.match(res.article.content, /PHOTO1/)
  assert.doesNotMatch(res.article.content, /profile_images/)
  assert.match(res.article.content, /<blockquote>[\s\S]*Bob \(@bob\)[\s\S]*被引用的原帖[\s\S]*<\/blockquote>/)
  assert.match(res.article.content, /这是同一作者接着写的第二条/)
  assert.doesNotMatch(res.article.content, /路人评论不要抓进去/)
})

test('extractX reports loading / login wall cleanly on X status URLs instead of letting Readability scrape chrome', () => {
  const loadingDoc = makeDoc(h('body', {}, [h('div', { role: 'progressbar' })]))
  const r1 = extractX(loadingDoc, 'https://x.com/u/status/123')
  assert.equal(r1.handled, true)
  assert.equal(r1.ok, false)
  assert.match(r1.error, /加载中/)

  const wallDoc = makeDoc(h('body', {}, [h('div', {}, ['Sign in to X to view this post'])]))
  const r2 = extractX(wallDoc, 'https://x.com/u/status/123')
  assert.equal(r2.handled, true)
  assert.equal(r2.ok, false)
  assert.match(r2.error, /登录 X/)

  // Non-X site is untouched
  assert.deepEqual(extractX(wallDoc, 'https://example.com/article'), { handled: false })

  // X page with unfamiliar DOM/testid structure & real text must NOT block Readability, and extractXFallback handles it cleanly
  const unknownXDoc = makeDoc(
    h('body', {}, [
      h('main', {}, [
        h('div', { 'data-testid': 'primaryColumn' }, [
          h('h1', {}, ['新版 X 文章标题']),
          h('div', {}, ['这是一段没有传统 data-testid 的 X 长文正文内容，用来确保即使 X 改版了节点名称也不会被错误拦截，依然能完整提取出来。']),
        ]),
      ]),
    ]),
    '新版 X 文章标题 / X',
  )
  assert.deepEqual(extractX(unknownXDoc, 'https://x.com/alice/articles/987654'), { handled: false })
  const fb = extractXFallback(unknownXDoc, 'https://x.com/alice/articles/987654')
  assert.ok(fb)
  assert.equal(fb.title, '新版 X 文章标题')
  assert.match(fb.content, /没有传统 data-testid/)
})

test('fetchRemoteArticle opens an unfocused visible popup window for X URLs, injects content.js if needed, and closes cleanly', async () => {
  resetIdb()
  const c = fakeChrome() as unknown as Record<string, unknown>
  const openedWindows: object[] = []
  const closedWindows: number[] = []
  const injectedTabs: number[] = []
  let calls = 0
  c.windows = {
    async create(opts: { url: string }) {
      openedWindows.push(opts)
      return { id: 99, tabs: [{ id: 77, url: opts.url, status: 'complete' }] }
    },
    async remove(id: number) { closedWindows.push(id) },
  }
  c.tabs = {
    onUpdated: { addListener() {}, removeListener() {} },
    async get(id: number) { return { id, url: 'https://x.com/alice/status/123', status: 'complete' } },
    async create() { throw new Error('should use visible window for X, not hidden tab') },
    async remove() {},
    async sendMessage(_tabId: number, msg: { type: string; expand?: boolean }) {
      assert.equal(msg.type, 'EXTRACT_ARTICLE')
      assert.equal(msg.expand, true)
      calls++
      if (calls === 1) throw new Error('Could not establish connection. Receiving end does not exist.')
      return { ok: true, title: 'Alice：长文测试', content: '<p>正文内容</p>', byline: 'Alice (@alice)', siteName: 'X', url: 'https://x.com/alice/status/123' }
    },
  }
  c.scripting = {
    async executeScript({ target }: { target: { tabId: number } }) { injectedTabs.push(target.tabId) },
  }

  const art = await fetchRemoteArticle('https://x.com/alice/status/123', '', { fresh: true })
  assert.equal(openedWindows.length, 1)
  assert.equal((openedWindows[0] as { focused: boolean; type: string }).focused, false)
  assert.equal((openedWindows[0] as { focused: boolean; type: string }).type, 'popup')
  assert.deepEqual(injectedTabs, [77])
  assert.deepEqual(closedWindows, [99])
  assert.equal(art.title, 'Alice：长文测试')
  assert.equal(art.content, '<p>正文内容</p>')
})
