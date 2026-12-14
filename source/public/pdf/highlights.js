import { exportHighlights, restoreRange } from './export-highlights.js'

// Store character offsets within each page's text layer. PDF.js replaces the
// DOM when pages are evicted or the zoom changes, so DOM Ranges are temporary.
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

export async function enableHighlights(pdf, eventBus, filename) {
  const key = 'pdf-highlights:' + pdf.fingerprints.join(':')
  const ink = new Highlight()
  CSS.highlights.set('insta-pdf-mark', ink)
  let marks = {}
  const download = document.querySelector('#download-highlights')
  let exporting = false
  download.onclick = async () => {
    exporting = true
    download.disabled = true
    download.textContent = '正在生成…'
    try {
      await exportHighlights(pdf, marks, filename)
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
    for (const parts of Object.values(marks)) {
      for (const part of parts) {
        const layer = document.querySelector(`.page[data-page-number="${part.page}"] .textLayer`)
        const range = layer && restoreRange(layer, part)
        if (range) ink.add(range)
      }
    }
  }

  chrome.storage.local.onChanged.addListener((changes) => {
    if (changes[key]) {
      marks = changes[key].newValue ?? {}
      paint()
    }
  })
  marks = (await chrome.storage.local.get(key))[key] ?? {}
  eventBus.on('textlayerrendered', paint)
  paint()

  window.pdfHighlightAction = (range) => {
    const parts = selectionParts(range)
    if (!parts.length) return
    const id = parts.map(({ page, start, end }) => [page, start, end].join(':')).join(',')
    const remove = Object.hasOwn(marks, id)
    return {
      label: remove ? '取消高亮' : '高亮',
      apply: () => navigator.locks.request(key, async () => {
        const saved = (await chrome.storage.local.get(key))[key] ?? {}
        if (remove) delete saved[id]
        else saved[id] = parts
        if (Object.keys(saved).length) await chrome.storage.local.set({ [key]: saved })
        else await chrome.storage.local.remove(key)
      }),
    }
  }
}
