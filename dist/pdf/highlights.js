import { exportHighlights, restoreRange } from './export-highlights.js'

// Store character offsets within each page's text layer. PDF.js replaces the
// DOM when pages are evicted or the zoom changes, so DOM Ranges are temporary.
//
// Storage: chrome.storage.local['pdf-highlights:<fingerprint>'] = { [markId]: Mark }
//   Mark = { parts: [{ page, start, end }], text, note?, explain?: [{ action, text, at }], updatedAt }
// Older versions stored just the parts array; it is still read.
function selectionParts(range) {
  const parts = []
  for (const layer of document.querySelectorAll('.page .textLayer')) {
    if (!range.intersectsNode(layer)) continue
    const prefix = document.createRange()
    prefix.selectNodeContents(layer)
    let start = 0
    let end = layer.textContent.length
    if (layer.contains(range.startContainer)) {
      prefix.setEnd(range.startContainer, range.startOffset)
      start = prefix.toString().length
    }
    if (layer.contains(range.endContainer)) {
      prefix.setEnd(range.endContainer, range.endOffset)
      end = prefix.toString().length
    }
    if (end > start) parts.push({ page: Number(layer.closest('.page').dataset.pageNumber), start, end })
  }
  return parts
}

const NOTE_MAX = 1000
const PREFS_KEY = 'readerPrefs'
const NOTES = { def: 340, min: 240, max: 640 }

const normalize = (m) => Array.isArray(m) ? { parts: m, text: '' } : (m && Array.isArray(m.parts) ? m : null)
const partsId = (parts) => parts.map(({ page, start, end }) => [page, start, end].join(':')).join(',')
const covers = (outer, inner) => inner.every((p) => outer.some((o) => o.page === p.page && o.start <= p.start && o.end >= p.end))
const order = (a, b) => (a.parts[0]?.page ?? 0) - (b.parts[0]?.page ?? 0) || (a.parts[0]?.start ?? 0) - (b.parts[0]?.start ?? 0)

const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
/** Small Markdown subset for saved explanations / dictionary entries. */
function md(text) {
  return String(text ?? '').trim().split('\n').map((line) => {
    let l = esc(line).replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/`([^`]+)`/g, '<code>$1</code>')
    const h = /^#{1,6}\s+(.*)$/.exec(l)
    if (h) return `<b>${h[1]}</b>`
    return l.replace(/^\s*[-*]\s+/, '• ').replace(/^&gt;\s?/, '')
  }).join('<br>').replace(/(<br>){3,}/g, '<br><br>')
}

export async function enableHighlights(pdf, eventBus, filename, viewer) {
  const key = 'pdf-highlights:' + pdf.fingerprints.join(':')
  const ink = new Highlight()
  const noteInk = new Highlight()
  CSS.highlights.set('insta-pdf-mark', ink)
  CSS.highlights.set('insta-pdf-mark-note', noteInk)
  /** id -> Mark */
  let marks = {}
  /** id -> live DOM ranges (rebuilt on every paint). */
  let painted = new Map()
  /** Text recovered from the text layer for old marks that stored none. */
  const knownText = new Map()
  let flash = null

  const download = document.querySelector('#download-highlights')
  let exporting = false
  download.onclick = async () => {
    exporting = true
    download.disabled = true
    download.textContent = '正在生成…'
    try {
      await exportHighlights(pdf, Object.fromEntries(Object.entries(marks).map(([id, m]) => [id, m.parts])), filename)
    } catch (error) {
      window.alert('无法下载带高亮的 PDF：' + error.message)
    } finally {
      exporting = false
      download.textContent = '下载带高亮的 PDF'
      download.disabled = Object.keys(marks).length === 0
    }
  }

  function paint() {
    download.disabled = exporting || Object.keys(marks).length === 0
    ink.clear()
    noteInk.clear()
    painted = new Map()
    let learned = false
    for (const [id, m] of Object.entries(marks)) {
      const ranges = []
      for (const part of m.parts) {
        const layer = document.querySelector(`.page[data-page-number="${part.page}"] .textLayer`)
        const range = layer && restoreRange(layer, part)
        if (range) { ink.add(range); ranges.push(range); if (m.note || m.explain?.length) noteInk.add(range) }
      }
      if (ranges.length) {
        painted.set(id, ranges)
        if (!m.text && !knownText.has(id) && ranges.length === m.parts.length) {
          knownText.set(id, ranges.map((r) => r.toString()).join(' '))
          learned = true
        }
      }
    }
    if (flash && Date.now() < flash.until && painted.has(flash.id)) {
      CSS.highlights.set('insta-pdf-flash', new Highlight(...painted.get(flash.id)))
      if (!flash.scrolled) { flash.scrolled = true; painted.get(flash.id)[0].startContainer.parentElement?.scrollIntoView({ block: 'center' }) }
    }
    if (learned) renderNotes()
  }

  const read = async () => {
    const raw = (await chrome.storage.local.get(key))[key] ?? {}
    return Object.fromEntries(Object.entries(raw).map(([id, m]) => [id, normalize(m)]).filter(([, m]) => m))
  }
  /** Read-modify-write under a lock (several tabs may show the same PDF). */
  const edit = (change) => navigator.locks.request(key, async () => {
    const saved = await read()
    change(saved)
    if (Object.keys(saved).length) await chrome.storage.local.set({ [key]: saved })
    else await chrome.storage.local.remove(key)
  })
  const textOf = (id) => marks[id]?.text || knownText.get(id) || ''

  chrome.storage.local.onChanged.addListener((changes) => {
    if (changes[key]) {
      const raw = changes[key].newValue ?? {}
      marks = Object.fromEntries(Object.entries(raw).map(([id, m]) => [id, normalize(m)]).filter(([, m]) => m))
      paint()
      renderNotes()
    }
  })
  marks = await read()
  eventBus.on('textlayerrendered', paint)

  // ---- toolbar actions (used by the selection toolbar via window.pdfHighlightAction) ----

  /** Action for an existing mark, or for new `parts` (created on first highlight / note / explanation). */
  function actionFor(existingId, parts, text) {
    const id = existingId ?? partsId(parts)
    const ensure = (saved) => {
      saved[id] ??= { parts, text }
      if (!saved[id].text && text) saved[id].text = text
      saved[id].updatedAt = Date.now()
      return saved[id]
    }
    const m = existingId ? marks[existingId] : undefined
    return {
      label: existingId ? '取消高亮' : '高亮',
      apply: () => edit((saved) => { if (existingId) delete saved[existingId]; else ensure(saved) }),
      note: m?.note,
      explains: m?.explain,
      setNote: (note) => edit((saved) => {
        const t = ensure(saved)
        if (note && note.trim()) t.note = note.trim().slice(0, NOTE_MAX)
        else delete t.note
        if (!t.note && !t.explain?.length) delete saved[id] // highlights go with their explanations (and note)
      }),
      addExplain: (entry) => edit((saved) => {
        const t = ensure(saved)
        t.explain ??= []
        // Same answer for the same button already saved (double-click / re-save): keep one.
        if (!t.explain.some((e) => e.action === entry.action && String(e.text).trim() === String(entry.text).trim())) t.explain.push(entry)
      }),
      removeExplain: (match) => edit((saved) => {
        const t = saved[id]
        if (!t?.explain) return
        const i = typeof match === 'number' ? match
          : t.explain.findIndex((e) => e.action === match.action && String(e.text).trim() === String(match.text).trim())
        if (i >= 0) t.explain.splice(i, 1)
        if (!t.explain.length) delete t.explain
        // A highlight that only existed to hold this answer goes away with it.
        if (!t.note && !t.explain) delete saved[id] // highlights go with their explanations
      }),
    }
  }

  window.pdfHighlightAction = (range) => {
    const parts = selectionParts(range)
    if (!parts.length) return
    const id = partsId(parts)
    const text = range.toString()
    const existing = marks[id] ? id : Object.keys(marks).find((k) => covers(marks[k].parts, parts))
    const act = actionFor(existing, parts, text)
    // Explanations belong to exactly the selected text: a word picked inside a longer highlight gets its
    // own mark for them (else it would show / save the longer passage's explanation).
    const flat = (t) => String(t ?? '').replace(/\s+/g, ' ').trim()
    if (!existing || existing === id || flat(textOf(existing)) === flat(text)) return act
    const own = actionFor(undefined, parts, text)
    return { ...act, explains: own.explains, addExplain: own.addExplain, removeExplain: own.removeExplain }
  }

  /** The highlight under a plain click: its action plus a range for the toolbar to attach to. */
  window.pdfMarkAtPoint = (x, y) => {
    const caret = document.caretPositionFromPoint?.(x, y)
    if (!caret) return
    for (const [id, ranges] of painted) {
      for (const r of ranges) {
        try {
          if (!r.isPointInRange(caret.offsetNode, caret.offset)) continue
          if (![...r.getClientRects()].some((q) => x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1)) continue
          const whole = document.createRange()
          whole.setStart(ranges[0].startContainer, ranges[0].startOffset)
          const last = ranges[ranges.length - 1]
          whole.setEnd(last.endContainer, last.endOffset)
          return { ...actionFor(id, marks[id].parts, textOf(id)), range: whole }
        } catch { /* detached */ }
      }
    }
  }

  // ---- 本页高亮与解释 column ----

  const aside = document.querySelector('#notes')
  const list = aside.querySelector('ul')
  const countEl = aside.querySelector('#notes-count')
  const toggle = document.querySelector('#notes-toggle')
  const handle = aside.querySelector('.notes-handle')
  let prefs = { sidebar: true, notesWidth: NOTES.def }
  let editing = null // { id, draft }
  const collapsed = new Set() // `${id}:${index}` of explanations folded by the user

  const layout = () => {
    const open = prefs.sidebar !== false
    const w = Math.min(NOTES.max, Math.max(NOTES.min, Number(prefs.notesWidth) || NOTES.def))
    document.body.style.setProperty('--notes-w', open ? w + 'px' : '0px')
    aside.hidden = !open
    toggle.setAttribute('aria-pressed', String(open))
  }
  const savePrefs = async (patch) => {
    const cur = (await chrome.storage.local.get(PREFS_KEY))[PREFS_KEY] ?? {}
    await chrome.storage.local.set({ [PREFS_KEY]: { ...cur, ...patch } })
  }
  prefs = { ...prefs, ...((await chrome.storage.local.get(PREFS_KEY))[PREFS_KEY] ?? {}) }
  chrome.storage.local.onChanged.addListener((c) => { if (c[PREFS_KEY]) { prefs = { ...prefs, ...c[PREFS_KEY].newValue }; layout(); viewer?.update() } })
  layout()
  toggle.onclick = () => { prefs.sidebar = prefs.sidebar === false; layout(); viewer?.update(); void savePrefs({ sidebar: prefs.sidebar }) }
  aside.querySelector('#notes-hide').onclick = () => { prefs.sidebar = false; layout(); viewer?.update(); void savePrefs({ sidebar: false }) }

  handle.addEventListener('pointerdown', (e) => {
    if (e.button !== 0) return
    e.preventDefault()
    handle.setPointerCapture(e.pointerId)
    const startX = e.clientX
    const startW = aside.getBoundingClientRect().width
    let w = startW
    const move = (ev) => {
      w = Math.min(NOTES.max, Math.max(NOTES.min, Math.round(startW - (ev.clientX - startX))))
      document.body.style.setProperty('--notes-w', w + 'px')
    }
    const up = () => {
      handle.removeEventListener('pointermove', move)
      handle.removeEventListener('pointerup', up)
      prefs.notesWidth = w
      viewer?.update()
      void savePrefs({ notesWidth: w })
    }
    handle.addEventListener('pointermove', move)
    handle.addEventListener('pointerup', up)
  })
  handle.addEventListener('dblclick', () => { prefs.notesWidth = NOTES.def; layout(); viewer?.update(); void savePrefs({ notesWidth: NOTES.def }) })

  /** Scroll to a mark (rendering its page first if needed) and flash it. */
  function jump(id) {
    const m = marks[id]
    if (!m) return
    flash = { id, until: Date.now() + 2500, scrolled: false }
    if (painted.has(id)) { paint() } else viewer?.scrollPageIntoView({ pageNumber: m.parts[0].page })
    setTimeout(() => { CSS.highlights.delete('insta-pdf-flash') }, 2500)
  }

  function renderNotes() {
    const entries = Object.entries(marks).sort(([, a], [, b]) => order(a, b))
    countEl.textContent = entries.length
    toggle.textContent = `批注 ${entries.length}`
    if (!entries.length) {
      list.innerHTML = '<li class="notes-empty">在 PDF 里选中文字，点「解释」，解释和看完后写的笔记会列在这里。</li>'
      return
    }
    list.innerHTML = entries.map(([id, m]) => {
      const text = textOf(id) || `第 ${m.parts[0]?.page ?? '?'} 页的高亮`
      const note = editing?.id === id
        ? `<div class="note-edit"><textarea maxlength="${NOTE_MAX}" rows="3">${esc(editing.draft)}</textarea>
             <div><button data-act="save-note">保存</button><button data-act="cancel-note">取消</button></div></div>`
        : m.note ? `<div class="note-text">${esc(m.note)}</div>` : ''
      const explains = (m.explain ?? []).map((e, i) => `
        <details ${collapsed.has(id + ':' + i) ? '' : 'open'} data-ex="${i}">
          <summary>${esc(e.action)} <span class="fold-hint"></span></summary>
          <div class="md">${md(e.text)}</div>
          <button class="link-danger" data-act="del-explain" data-i="${i}">删除这条解释</button>
        </details>`).join('')
      return `<li data-id="${esc(id)}">
        <div class="row">
          <div class="mark-text" role="button" tabindex="0" title="点击定位；也可以选中文字查词、解释">${esc(text)}</div>
          <button data-act="edit-note" title="编辑笔记" aria-label="编辑笔记">✎</button>
          <button data-act="del-mark" title="删除这条高亮" aria-label="删除这条高亮">✕</button>
        </div>
        <div class="page-no">第 ${m.parts[0]?.page ?? '?'} 页</div>
        ${note}${explains}
      </li>`
    }).join('')
    const ta = list.querySelector('.note-edit textarea')
    if (ta) {
      ta.focus()
      ta.oninput = () => { editing.draft = ta.value }
      ta.onkeydown = (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) list.querySelector('[data-act="save-note"]').click()
        else if (e.key === 'Escape') list.querySelector('[data-act="cancel-note"]').click()
      }
    }
  }

  list.addEventListener('click', (e) => {
    const li = e.target.closest('li[data-id]')
    if (!li) return
    const id = li.dataset.id
    const act = e.target.closest('[data-act]')?.dataset.act
    if (!act) {
      // Plain click on the highlight text jumps to it; a drag-select (for the toolbar) does not.
      if (e.target.closest('.mark-text') && window.getSelection()?.isCollapsed !== false) jump(id)
      return
    }
    if (act === 'edit-note') { editing = { id, draft: marks[id]?.note ?? '' }; renderNotes() }
    else if (act === 'cancel-note') { editing = null; renderNotes() }
    else if (act === 'save-note') {
      const draft = editing?.draft ?? ''
      editing = null
      void edit((saved) => {
        if (!saved[id]) return
        if (draft.trim()) saved[id].note = draft.trim().slice(0, NOTE_MAX)
        else delete saved[id].note
        saved[id].updatedAt = Date.now()
      })
    } else if (act === 'del-mark') void edit((saved) => { delete saved[id] })
    else if (act === 'del-explain') {
      const i = Number(e.target.closest('[data-act]').dataset.i)
      void edit((saved) => {
        saved[id]?.explain?.splice(i, 1)
        if (saved[id] && !saved[id].explain?.length) delete saved[id].explain
        if (saved[id] && !saved[id].explain && !saved[id].note) delete saved[id] // no explanation left: no highlight
      })
    }
  })
  list.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target.classList?.contains('mark-text')) jump(e.target.closest('li').dataset.id)
  })
  list.addEventListener('toggle', (e) => {
    const d = e.target
    if (d.tagName !== 'DETAILS') return
    const k = d.closest('li').dataset.id + ':' + d.dataset.ex
    if (d.open) collapsed.delete(k); else collapsed.add(k)
  }, true)

  paint()
  renderNotes()
}
