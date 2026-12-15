// Makes selecting text in a PDF land on the words you see.
//
// PDF.js draws each line's text into an invisible span (the text layer) in a stand-in font, then
// stretches the whole span with scaleX (--scale-x) so its total width matches the printed line.
// On justified lines (most papers and books) the printed line is wider because the *gaps* are wider,
// not the letters, so a uniform stretch lines up the two ends but shifts every word in between, by up
// to a whole word mid-line. Selecting what you see then picks up the neighbouring text.
//
// For stretched lines we drop the scaleX and put the extra width into the gaps instead: word spacing
// for text with spaces, letter spacing for CJK (whose justified lines spread every character).
// PDF.js resets --scale-x when it lays a page out again (zoom), so this runs after every render;
// data-mr-sx remembers the stretch we replaced.

const STRETCHED = 1.015
const CJK = /[⺀-鿿豈-﫿＀-￯　-〿]/g
/** Gaps never shrink below this (em): past it the rest is squeezed with scaleX as before. */
const MIN_GAP = -0.45

export function fitTextLayer(layer) {
  if (!layer) return
  const todo = []
  for (const span of layer.querySelectorAll('span[style*="--scale-x"]')) {
    const now = span.style.getPropertyValue('--scale-x').trim()
    if (span.dataset.mrSet && now === span.dataset.mrSet) continue // fitted, and PDF.js hasn't redone it since
    const sx = parseFloat(now)
    span.style.wordSpacing = ''
    span.style.letterSpacing = ''
    delete span.dataset.mrSet
    if (!(sx > 0)) continue
    const text = span.textContent ?? ''
    const chars = [...text].length
    const spaces = (text.match(/ /g) ?? []).length
    const cjk = (text.match(CJK) ?? []).length > 0
    // Latin: only stretched lines (justified) — a narrower line means the stand-in font is wider, keep scaleX.
    // CJK: both ways — PDF.js puts spaces between spread-out characters and measures them in a monospace font.
    const off = cjk ? Math.abs(sx - 1) > STRETCHED - 1 : sx > STRETCHED
    if (!off) continue
    const gaps = spaces || (cjk ? chars : 0)
    if (gaps < 1 || chars < 2) continue
    todo.push({ span, sx, gaps, letters: !spaces })
  }
  if (!todo.length) return
  // Read everything first, then write (one layout pass instead of one per span).
  const measured = todo.map((t) => ({ ...t, width: t.span.offsetWidth, size: parseFloat(getComputedStyle(t.span).fontSize) }))
  for (const { span, sx, gaps, letters, width, size } of measured) {
    if (!width || !size) continue
    const target = width * sx
    const gap = Math.max(MIN_GAP, (target - width) / gaps / size) // em, so it follows later zooming
    const rest = target / (width + gap * size * gaps)
    if (letters) span.style.letterSpacing = gap + 'em'
    else span.style.wordSpacing = gap + 'em'
    const set = String(Math.round(rest * 1e6) / 1e6)
    span.style.setProperty('--scale-x', set)
    span.dataset.mrSet = set
  }
}

/** Keep every page's text layer fitted as PDF.js renders and re-renders pages. */
export function keepTextLayersFitted(eventBus) {
  const fitPage = (n) => fitTextLayer(document.querySelector(`.page[data-page-number="${n}"] .textLayer`))
  eventBus.on('textlayerrendered', ({ pageNumber }) => fitPage(pageNumber))
  eventBus.on('pagerendered', ({ pageNumber }) => fitPage(pageNumber))
  eventBus.on('scalechanging', () => requestAnimationFrame(() => requestAnimationFrame(() => {
    for (const layer of document.querySelectorAll('.page .textLayer')) fitTextLayer(layer)
  })))
}
