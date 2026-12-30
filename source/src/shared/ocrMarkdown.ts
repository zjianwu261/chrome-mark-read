/**
 * Converts OCR-extracted Markdown (Mistral OCR / MinerU) into clean, high-fidelity MarkRead HTML:
 * - Inlines extracted figures/charts (`![alt](images/fig.png)` or `<img src="...">`) as data: URIs
 * - Renders GFM pipe tables and preserves MinerU's raw HTML `<table>` blocks
 * - Converts inline (`$...$`, `\(...\)`) and display (`$$...$$`, `\[...\]`) LaTeX math into native HTML5 MathML
 *   (natively rendered by Chrome & Safari and preserved intact by `sanitize.ts`)
 * - Produces clean headings (`<h1>`–`<h4>`), lists, blockquotes, and code blocks for MarkRead's TOC & vocab engine
 */

const escHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// ---- Lightweight LaTeX -> native HTML5 MathML converter ----

const MATH_SYMBOLS: Record<string, string> = {
  // Lowercase Greek
  alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε',
  zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'ϑ', iota: 'ι', kappa: 'κ',
  lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', pi: 'π', varpi: 'ϖ', rho: 'ρ',
  varrho: 'ϱ', sigma: 'σ', varsigma: 'ς', tau: 'τ', upsilon: 'υ', phi: 'φ',
  varphi: 'ϕ', chi: 'χ', psi: 'ψ', omega: 'ω',
  // Uppercase Greek
  Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Pi: 'Π',
  Sigma: 'Σ', Upsilon: 'Υ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω',
  // Operators & relations
  times: '×', div: '÷', cdot: '·', pm: '±', mp: '∓', ast: '∗', star: '⋆',
  circ: '∘', bullet: '•', oplus: '⊕', otimes: '⊗',
  leq: '≤', le: '≤', geq: '≥', ge: '≥', neq: '≠', ne: '≠',
  approx: '≈', equiv: '≡', sim: '∼', simeq: '≃', cong: '≅', propto: '∝',
  ll: '≪', gg: '≫', subset: '⊂', subseteq: '⊆', supset: '⊃', supseteq: '⊇',
  in: '∈', notin: '∉', ni: '∋', cup: '∪', cap: '∩', setminus: '∖', emptyset: '∅', varnothing: '∅',
  forall: '∀', exists: '∃', neg: '¬', lnot: '¬', land: '∧', wedge: '∧', lor: '∨', vee: '∨',
  to: '→', rightarrow: '→', leftarrow: '←', leftrightarrow: '↔', mapsto: '↦',
  Rightarrow: '⇒', Leftarrow: '⇐', Leftrightarrow: '⇔', iff: '⇔', implies: '⇒',
  uparrow: '↑', downarrow: '↓',
  infty: '∞', partial: '∂', nabla: '∇', hbar: 'ℏ', ell: 'ℓ', Re: 'ℜ', Im: 'ℑ',
  sum: '∑', prod: '∏', int: '∫', iint: '∬', iiint: '∭', oint: '∮',
  bigcup: '⋃', bigcap: '⋂', bigoplus: '⨁', bigotimes: '⨂',
  ldots: '…', dots: '…', cdots: '⋯', vdots: '⋮', ddots: '⋱',
  angle: '∠', perp: '⊥', parallel: '∥', triangle: '△', degree: '°', prime: '′',
  quad: '\u2001', qquad: '\u2001\u2001', ',': '\u2009', ';': '\u2004', ':': '\u2005', '!': '',
  '%': '%', '{': '{', '}': '}', '|': '‖', '\\': ' ',
}

const MATH_FUNCS = new Set([
  'sin', 'cos', 'tan', 'cot', 'sec', 'csc', 'arcsin', 'arccos', 'arctan',
  'sinh', 'cosh', 'tanh', 'log', 'ln', 'exp', 'lim', 'limsup', 'liminf',
  'sup', 'inf', 'max', 'min', 'arg', 'argmax', 'argmin', 'det', 'dim',
  'gcd', 'hom', 'ker', 'Pr', 'deg', 'mod', 'bmod', 'pmod',
])

const ACCENTS: Record<string, string> = {
  hat: '^', widehat: '^', bar: '¯', overline: '¯', tilde: '~', widetilde: '~',
  vec: '→', dot: '˙', ddot: '¨',
}

const BLACKBOARD: Record<string, string> = {
  R: 'ℝ', N: 'ℕ', Z: 'ℤ', Q: 'ℚ', C: 'ℂ', E: '𝔼', P: 'ℙ', F: '𝔽',
}

interface Cursor { src: string; i: number }

const skipWs = (c: Cursor) => { while (c.i < c.src.length && /\s/.test(c.src[c.i])) c.i++ }

function readGroupRaw(c: Cursor): string {
  skipWs(c)
  if (c.i >= c.src.length) return ''
  if (c.src[c.i] !== '{') {
    if (c.src[c.i] === '\\') {
      const start = c.i++
      if (c.i < c.src.length && /[A-Za-z]/.test(c.src[c.i])) {
        while (c.i < c.src.length && /[A-Za-z]/.test(c.src[c.i])) c.i++
      } else if (c.i < c.src.length) {
        c.i++
      }
      return c.src.slice(start, c.i)
    }
    return c.src[c.i++]
  }
  c.i++ // skip '{'
  const start = c.i
  let depth = 1
  while (c.i < c.src.length && depth > 0) {
    const ch = c.src[c.i]
    if (ch === '\\') { c.i += 2; continue }
    if (ch === '{') depth++
    else if (ch === '}') depth--
    c.i++
  }
  return c.src.slice(start, Math.max(start, c.i - 1))
}

function readOptionalBracket(c: Cursor): string | undefined {
  skipWs(c)
  if (c.src[c.i] !== '[') return undefined
  c.i++
  const start = c.i
  let depth = 1
  while (c.i < c.src.length && depth > 0) {
    const ch = c.src[c.i]
    if (ch === '[') depth++
    else if (ch === ']') depth--
    c.i++
  }
  return c.src.slice(start, Math.max(start, c.i - 1))
}

function parseAtom(c: Cursor): string {
  skipWs(c)
  if (c.i >= c.src.length) return ''
  const ch = c.src[c.i]

  if (ch === '{') {
    const inner = readGroupRaw(c)
    return `<mrow>${parseMathSeq({ src: inner, i: 0 })}</mrow>`
  }

  if (ch === '\\') {
    c.i++
    if (c.i >= c.src.length) return ''
    let cmd = ''
    if (/[A-Za-z]/.test(c.src[c.i])) {
      while (c.i < c.src.length && /[A-Za-z]/.test(c.src[c.i])) cmd += c.src[c.i++]
    } else {
      cmd = c.src[c.i++]
    }

    if (cmd === 'left' || cmd === 'right' || cmd === 'big' || cmd === 'Big' || cmd === 'bigg' || cmd === 'Bigg') {
      skipWs(c)
      if (c.src[c.i] === '.') { c.i++; return '' }
      return parseAtom(c)
    }
    if (cmd === 'frac' || cmd === 'dfrac' || cmd === 'tfrac') {
      const num = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      const den = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      return `<mfrac><mrow>${num}</mrow><mrow>${den}</mrow></mfrac>`
    }
    if (cmd === 'sqrt') {
      const idx = readOptionalBracket(c)
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      return idx ? `<mroot><mrow>${body}</mrow><mrow>${parseMathSeq({ src: idx, i: 0 })}</mrow></mroot>`
        : `<msqrt><mrow>${body}</mrow></msqrt>`
    }
    if (cmd === 'text' || cmd === 'textrm' || cmd === 'mathrm' || cmd === 'operatorname' || cmd === 'mbox') {
      return `<mtext>${escHtml(readGroupRaw(c))}</mtext>`
    }
    if (cmd === 'mathbf' || cmd === 'boldsymbol' || cmd === 'bm') {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      return `<mrow mathvariant="bold">${body}</mrow>`
    }
    if (cmd === 'mathbb') {
      const raw = readGroupRaw(c).trim()
      return `<mi>${escHtml(BLACKBOARD[raw] ?? raw)}</mi>`
    }
    if (cmd === 'mathcal' || cmd === 'mathit' || cmd === 'mathsf' || cmd === 'mathtt') {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      return `<mrow>${body}</mrow>`
    }
    if (cmd in ACCENTS) {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      return `<mover><mrow>${body}</mrow><mo>${ACCENTS[cmd]}</mo></mover>`
    }
    if (cmd === 'underline') {
      const body = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      return `<munder><mrow>${body}</mrow><mo>_</mo></munder>`
    }
    if (cmd === 'binom' || cmd === 'dbinom') {
      const a = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      const b = parseMathSeq({ src: readGroupRaw(c), i: 0 })
      return `<mrow><mo>(</mo><mfrac linethickness="0"><mrow>${a}</mrow><mrow>${b}</mrow></mfrac><mo>)</mo></mrow>`
    }
    if (cmd === 'begin') {
      const env = readGroupRaw(c).trim()
      const endTag = `\\end{${env}}`
      const endIdx = c.src.indexOf(endTag, c.i)
      const body = endIdx >= 0 ? c.src.slice(c.i, endIdx) : c.src.slice(c.i)
      c.i = endIdx >= 0 ? endIdx + endTag.length : c.src.length
      const rows = body.split(/\\\\/).map((row) => row.trim()).filter(Boolean)
      const mtr = rows.map((row) =>
        `<mtr>${row.split('&').map((cell) => `<mtd>${parseMathSeq({ src: cell.trim(), i: 0 })}</mtd>`).join('')}</mtr>`,
      ).join('')
      const table = `<mtable>${mtr}</mtable>`
      if (env === 'pmatrix') return `<mrow><mo>(</mo>${table}<mo>)</mo></mrow>`
      if (env === 'bmatrix') return `<mrow><mo>[</mo>${table}<mo>]</mo></mrow>`
      if (env === 'vmatrix') return `<mrow><mo>|</mo>${table}<mo>|</mo></mrow>`
      if (env === 'cases') return `<mrow><mo>{</mo>${table}</mrow>`
      return table
    }
    if (cmd === 'displaystyle' || cmd === 'textstyle' || cmd === 'limits' || cmd === 'nolimits') return ''
    if (MATH_FUNCS.has(cmd)) return `<mi>${escHtml(cmd)}</mi>`
    if (cmd in MATH_SYMBOLS) {
      const sym = MATH_SYMBOLS[cmd]
      if (!sym) return ''
      return /^[A-Za-zα-ωΑ-Ω]$/.test(sym) ? `<mi>${sym}</mi>` : `<mo>${escHtml(sym)}</mo>`
    }
    return `<mi>${escHtml(cmd)}</mi>`
  }

  // Number run
  if (/[0-9]/.test(ch)) {
    const start = c.i
    while (c.i < c.src.length && /[0-9.]/.test(c.src[c.i])) c.i++
    return `<mn>${escHtml(c.src.slice(start, c.i))}</mn>`
  }

  // Single Latin identifier
  if (/[A-Za-z]/.test(ch)) {
    c.i++
    return `<mi>${ch}</mi>`
  }

  // Operators & punctuation
  c.i++
  return `<mo>${escHtml(ch)}</mo>`
}

function parseMathSeq(c: Cursor): string {
  const parts: string[] = []
  while (c.i < c.src.length) {
    skipWs(c)
    if (c.i >= c.src.length) break
    if (c.src[c.i] === '}') { c.i++; break }
    let base = parseAtom(c)
    if (!base) continue

    // Attach optional subscript / superscript (in either order: x_i^2 or x^2_i)
    let sub: string | undefined
    let sup: string | undefined
    for (let k = 0; k < 2; k++) {
      skipWs(c)
      if (c.src[c.i] === '_' && sub === undefined) {
        c.i++
        sub = parseAtom(c)
      } else if (c.src[c.i] === '^' && sup === undefined) {
        c.i++
        sup = parseAtom(c)
      } else {
        break
      }
    }
    if (sub !== undefined && sup !== undefined) base = `<msubsup>${base}<mrow>${sub}</mrow><mrow>${sup}</mrow></msubsup>`
    else if (sub !== undefined) base = `<msub>${base}<mrow>${sub}</mrow></msub>`
    else if (sup !== undefined) base = `<msup>${base}<mrow>${sup}</mrow></msup>`
    parts.push(base)
  }
  return parts.join('')
}

/** Convert a LaTeX math expression to native HTML5 MathML. */
export function latexToMathML(tex: string, display = false): string {
  const trimmed = tex.trim()
  if (!trimmed) return ''
  const body = parseMathSeq({ src: trimmed, i: 0 })
  return `<math${display ? ' display="block"' : ''}>${body}</math>`
}

// ---- Image resolution ----

/** Look up an OCR image reference (`images/img-0.jpg`, `img-0.png`, `img-0`) in the extracted image map. */
export function resolveOcrImage(ref: string, images: Map<string, string>): string | undefined {
  const cleaned = ref.trim().replace(/^<|>$/g, '').replace(/^\.\//, '')
  if (!cleaned) return undefined
  if (/^data:image\//i.test(cleaned)) return cleaned
  const direct = images.get(cleaned) ?? images.get(cleaned.toLowerCase())
  if (direct) return direct
  const base = cleaned.split('/').pop() ?? cleaned
  const byBase = images.get(base) ?? images.get(base.toLowerCase())
  if (byBase) return byBase
  const stem = base.replace(/\.[a-z0-9]+$/i, '')
  return images.get(stem) ?? images.get(stem.toLowerCase())
}

const isPlaceholderAlt = (alt: string, ref: string) => {
  const a = alt.trim().toLowerCase()
  if (!a) return true
  const base = (ref.split('/').pop() ?? ref).toLowerCase()
  return a === base || a === ref.toLowerCase() || /^img[-_]?\d+(\.[a-z0-9]+)?$/i.test(a)
}

function renderFigure(alt: string, ref: string, images: Map<string, string>): string {
  const src = resolveOcrImage(ref, images)
  if (!src && !/^https?:\/\//i.test(ref)) return ''
  const finalSrc = src ?? ref.trim()
  const cleanAlt = alt.trim()
  if (!isPlaceholderAlt(cleanAlt, ref)) {
    return `<figure><img src="${escHtml(finalSrc)}" alt="${escHtml(cleanAlt)}"><figcaption>${escHtml(cleanAlt)}</figcaption></figure>`
  }
  return `<p><img src="${escHtml(finalSrc)}" alt=""></p>`
}

// ---- Inline Markdown + inline math rendering ----

function renderInline(raw: string, images: Map<string, string>): string {
  // Stash tokens that must not be further parsed as Markdown (inline code, images, math, inline HTML tags).
  const tokens: string[] = []
  const stash = (html: string) => `\u0000${tokens.push(html) - 1}\u0000`

  // 1. Inline code
  let s = raw.replace(/`([^`\n]+)`/g, (_m, code: string) => stash(`<code>${escHtml(code)}</code>`))

  // 2. Inline images ![alt](src)
  s = s.replace(/!\[([^\]]*)\]\(([^)]+)\)/g, (_m, alt: string, ref: string) => {
    const src = resolveOcrImage(ref, images) ?? (/^https?:\/\//i.test(ref.trim()) ? ref.trim() : '')
    return src ? stash(`<img src="${escHtml(src)}" alt="${escHtml(alt.trim())}">`) : ''
  })

  // 3. Inline LaTeX math: \( ... \) and $ ... $ (avoiding currency like "$100" by requiring non-space after opening $ and before closing $)
  s = s.replace(/\\\((.+?)\\\)/g, (_m, tex: string) => stash(latexToMathML(tex, false)))
  s = s.replace(/\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$/g, (full, tex: string) => {
    // Skip obvious currency spans like "$5 and $10" where content looks like pure money/prose.
    if (/^\d[\d,.]*(?:\s+[a-zA-Z]{2,}|\s*$)/.test(tex)) return full
    return stash(latexToMathML(tex, false))
  })

  // 4. Preserve safe inline HTML tags (sup, sub, br, em, strong, img) emitted by MinerU
  s = s.replace(/<img\b[^>]*>/gi, (tag) => {
    const ref = /\ssrc=["']([^"']+)["']/i.exec(tag)?.[1] ?? ''
    const alt = /\salt=["']([^"']*)["']/i.exec(tag)?.[1] ?? ''
    const src = resolveOcrImage(ref, images) ?? (/^https?:\/\//i.test(ref) ? ref : '')
    return src ? stash(`<img src="${escHtml(src)}" alt="${escHtml(alt)}">`) : ''
  })
  s = s.replace(/<(\/?)(sup|sub|br|em|strong|b|i)\b[^>]*>/gi, (_m, slash: string, tag: string) =>
    stash(`<${slash}${tag.toLowerCase()}>`))

  // 5. Markdown links [label](url)
  s = s.replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)/g, (_m, label: string, url: string) =>
    stash(`<a href="${escHtml(url)}" target="_blank" rel="noreferrer noopener">${escHtml(label)}</a>`))

  // Escape remaining raw HTML characters
  s = escHtml(s)

  // 6. Bold / italic / strikethrough
  s = s.replace(/\*\*\*([^*]+)\*\*\*/g, '<strong><em>$1</em></strong>')
  s = s.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  s = s.replace(/__([^_]+)__/g, '<strong>$1</strong>')
  s = s.replace(/(?<!\*)\*([^*\n]+)\*(?!\*)/g, '<em>$1</em>')
  s = s.replace(/~~([^~]+)~~/g, '<del>$1</del>')

  // Restore stashed HTML tokens
  return s.replace(/\u0000(\d+)\u0000/g, (_m, idx: string) => tokens[Number(idx)] ?? '')
}

/** Clean a raw HTML <table> block from MinerU: strip scripts/styles and render inline math/images inside cells. */
function cleanHtmlTable(rawTable: string, images: Map<string, string>): string {
  let t = rawTable.replace(/<(script|style)\b[\s\S]*?<\/\1>/gi, '')
  t = t.replace(/<img\b[^>]*>/gi, (tag) => {
    const ref = /\ssrc=["']([^"']+)["']/i.exec(tag)?.[1] ?? ''
    const alt = /\salt=["']([^"']*)["']/i.exec(tag)?.[1] ?? ''
    const src = resolveOcrImage(ref, images) ?? (/^https?:\/\//i.test(ref) ? ref : '')
    return src ? `<img src="${escHtml(src)}" alt="${escHtml(alt)}">` : ''
  })
  // Render inline LaTeX inside table cells
  t = t.replace(/\$\$([\s\S]+?)\$\$/g, (_m, tex: string) => latexToMathML(tex, false))
  t = t.replace(/\\\((.+?)\\\)/g, (_m, tex: string) => latexToMathML(tex, false))
  t = t.replace(/\$(?!\s)((?:\\\$|[^$\n])+?)(?<!\s)\$/g, (full, tex: string) =>
    /^\d[\d,.]*(?:\s+[a-zA-Z]{2,}|\s*$)/.test(tex) ? full : latexToMathML(tex, false))
  return t
}

const isGfmSeparator = (line: string) => /^\s*\|?\s*:?-{3,}:?\s*(\|\s*:?-{3,}:?\s*)+\|?\s*$/.test(line)
const splitPipeRow = (line: string) =>
  line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim())

export interface OcrHtmlResult {
  /** First H1 title extracted from the OCR Markdown (if present). */
  detectedTitle: string
  /** Clean HTML ready to store in MarkRead IndexedDB & sync. */
  html: string
}

/**
 * Convert OCR Markdown + extracted image map into clean MarkRead article HTML.
 */
export function ocrMarkdownToHtml(markdown: string, images: Map<string, string> = new Map()): OcrHtmlResult {
  const lines = markdown.replace(/\r\n/g, '\n').split('\n')
  const out: string[] = []
  let detectedTitle = ''
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) { i++; continue }

    // 1. Fenced code block ```...```
    const fence = /^(`{3,}|~{3,})(.*)$/.exec(trimmed)
    if (fence) {
      const marker = fence[1][0]
      const len = fence[1].length
      const codeLines: string[] = []
      i++
      while (i < lines.length && !new RegExp(`^${marker}{${len},}\\s*$`).test(lines[i].trim())) {
        codeLines.push(lines[i++])
      }
      if (i < lines.length) i++
      out.push(`<pre><code>${escHtml(codeLines.join('\n'))}</code></pre>`)
      continue
    }

    // 2. Display math block $$...$$ or \[...\]
    if (trimmed.startsWith('$$') || trimmed.startsWith('\\[')) {
      const isBracket = trimmed.startsWith('\\[')
      const openLen = 2
      const closeTok = isBracket ? '\\]' : '$$'
      const rest = trimmed.slice(openLen)
      const sameLineEnd = rest.indexOf(closeTok)
      if (sameLineEnd >= 0) {
        out.push(`<p>${latexToMathML(rest.slice(0, sameLineEnd), true)}</p>`)
        i++
        continue
      }
      const mathLines = [rest]
      i++
      while (i < lines.length) {
        const endIdx = lines[i].indexOf(closeTok)
        if (endIdx >= 0) {
          mathLines.push(lines[i].slice(0, endIdx))
          i++
          break
        }
        mathLines.push(lines[i++])
      }
      out.push(`<p>${latexToMathML(mathLines.join('\n'), true)}</p>`)
      continue
    }

    // 3. Raw HTML table block (MinerU emits <html><body><table>...</table></body></html> or <table>...</table>)
    if (/^(?:<html\b[^>]*>\s*<body\b[^>]*>\s*)?<table\b/i.test(trimmed)) {
      const tblLines = [line]
      if (!/<\/table>/i.test(line)) {
        i++
        while (i < lines.length) {
          tblLines.push(lines[i])
          if (/<\/table>/i.test(lines[i])) { i++; break }
          i++
        }
      } else {
        i++
      }
      const joined = tblLines.join('\n')
      const match = /<table\b[\s\S]*<\/table>/i.exec(joined)
      if (match) out.push(cleanHtmlTable(match[0], images))
      continue
    }

    // 4. Standalone image line ![alt](src)
    const imgLine = /^!\[([^\]]*)\]\(([^)]+)\)$/.exec(trimmed)
    if (imgLine) {
      const fig = renderFigure(imgLine[1], imgLine[2], images)
      if (fig) out.push(fig)
      i++
      continue
    }

    // 5. Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      out.push('<hr>')
      i++
      continue
    }

    // 6. ATX Headings (# - ######)
    const heading = /^(#{1,6})\s+(.+?)\s*#*$/.exec(trimmed)
    if (heading) {
      const level = Math.min(4, Math.max(1, heading[1].length))
      const rawText = heading[2].trim()
      if (!detectedTitle && level === 1) {
        detectedTitle = rawText.replace(/[*_`]/g, '').trim()
        // Keep H1 if there are multiple sections or drop duplicate only at the very top when caller handles title
      }
      out.push(`<h${level}>${renderInline(rawText, images)}</h${level}>`)
      i++
      continue
    }

    // 7. GFM Pipe Table
    if (line.includes('|') && i + 1 < lines.length && isGfmSeparator(lines[i + 1])) {
      const headerCells = splitPipeRow(line)
      i += 2
      const bodyRows: string[][] = []
      while (i < lines.length && lines[i].trim() && lines[i].includes('|')) {
        bodyRows.push(splitPipeRow(lines[i++]))
      }
      const thead = `<thead><tr>${headerCells.map((c) => `<th>${renderInline(c, images)}</th>`).join('')}</tr></thead>`
      const tbody = bodyRows.length
        ? `<tbody>${bodyRows.map((r) => `<tr>${r.map((c) => `<td>${renderInline(c, images)}</td>`).join('')}</tr>`).join('')}</tbody>`
        : ''
      out.push(`<table>${thead}${tbody}</table>`)
      continue
    }

    // 8. Blockquote
    if (trimmed.startsWith('>')) {
      const quoteLines: string[] = []
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoteLines.push(lines[i++].trim().replace(/^>\s?/, ''))
      }
      out.push(`<blockquote><p>${renderInline(quoteLines.join(' '), images)}</p></blockquote>`)
      continue
    }

    // 9. Unordered list
    if (/^[-*+]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\s*[-*+]\s+/.test(lines[i])) {
        items.push(lines[i++].trim().replace(/^[-*+]\s+/, ''))
      }
      out.push(`<ul>${items.map((it) => `<li>${renderInline(it, images)}</li>`).join('')}</ul>`)
      continue
    }

    // 10. Ordered list
    if (/^\d+[.)]\s+/.test(trimmed)) {
      const items: string[] = []
      while (i < lines.length && /^\s*\d+[.)]\s+/.test(lines[i])) {
        items.push(lines[i++].trim().replace(/^\d+[.)]\s+/, ''))
      }
      out.push(`<ol>${items.map((it) => `<li>${renderInline(it, images)}</li>`).join('')}</ol>`)
      continue
    }

    // 11. Paragraph (join consecutive non-special lines)
    const para: string[] = []
    while (i < lines.length) {
      const cur = lines[i].trim()
      if (!cur
        || /^(#{1,6})\s+/.test(cur)
        || /^(`{3,}|~{3,})/.test(cur)
        || cur.startsWith('$$')
        || cur.startsWith('\\[')
        || cur.startsWith('>')
        || /^[-*+]\s+/.test(cur)
        || /^\d+[.)]\s+/.test(cur)
        || /^!\[[^\]]*\]\([^)]+\)$/.test(cur)
        || /^(?:<html\b[^>]*>\s*<body\b[^>]*>\s*)?<table\b/i.test(cur)
        || (lines[i].includes('|') && i + 1 < lines.length && isGfmSeparator(lines[i + 1]))
      ) break
      para.push(cur)
      i++
    }
    if (para.length) out.push(`<p>${renderInline(para.join(' '), images)}</p>`)
  }

  return { detectedTitle, html: out.join('\n') }
}
