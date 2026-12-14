import { AnnotationEditorType, TextLayer } from './vendor/build/pdf.min.mjs'

// Recreate the text layer at PDF scale so stored offsets also work for pages
// that are offscreen and for highlights saved before PDF export was added.
export async function exportHighlights(pdf, marks, filename) {
  const byPage = Map.groupBy(Object.values(marks).flat(), (part) => part.page)
  const keys = []
  const layer = document.createElement('div')
  layer.className = 'textLayer'
  layer.style.cssText = 'position: fixed; inset: auto; top: -100000px; left: 0; visibility: hidden'
  layer.style.setProperty('--scale-round-x', '1px')
  layer.style.setProperty('--scale-round-y', '1px')
  document.body.append(layer)

  try {
    for (const [number, parts] of byPage) {
      const page = await pdf.getPage(number)
      const viewport = page.getViewport({ scale: 1, rotation: 0 })
      layer.replaceChildren()
      layer.style.setProperty('--total-scale-factor', String(viewport.scale * page.userUnit))
      const textLayer = new TextLayer({
        container: layer,
        viewport,
        textContentSource: page.streamTextContent({
          includeMarkedContent: true,
          disableNormalization: true,
        }),
      })
      await textLayer.render()
      const origin = layer.getBoundingClientRect()
      for (const part of parts) {
        const range = restoreRange(layer, part)
        const quads = Array.from(range?.getClientRects() ?? [])
          .filter(({ width, height }) => width > 0 && height > 0)
          .map(({ left, top, right, bottom }) => {
            const [x1, y1] = viewport.convertToPdfPoint(left - origin.left, top - origin.top)
            const [x2, y2] = viewport.convertToPdfPoint(right - origin.left, bottom - origin.top)
            return [x1, y1, x2, y1, x1, y2, x2, y2]
          })
        if (!quads.length) throw new Error('无法定位第 ' + number + ' 页的高亮')
        const key = 'pdfjs_internal_editor_insta_' + keys.length
        pdf.annotationStorage.setValue(key, {
          annotationType: AnnotationEditorType.HIGHLIGHT,
          pageIndex: number - 1,
          rect: [
            Math.min(...quads.map((quad) => quad[0])),
            Math.min(...quads.map((quad) => quad[5])),
            Math.max(...quads.map((quad) => quad[2])),
            Math.max(...quads.map((quad) => quad[1])),
          ],
          color: [255, 203, 0],
          opacity: 0.48,
          quadPoints: quads.flat(),
          outlines: quads.map(([x1, y1, x2, , , y2]) => [x1, y1, x2, y1, x2, y2, x1, y2]),
        })
        keys.push(key)
      }
    }

    const bytes = await pdf.saveDocument()
    const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }))
    const link = document.createElement('a')
    link.href = url
    link.download = filename.replace(/\.pdf$/i, '') + ' - 高亮.pdf'
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 60_000)
  } finally {
    layer.remove()
    for (const key of keys) pdf.annotationStorage.remove(key)
  }
}

export function restoreRange(layer, { start, end }) {
  const nodes = document.createTreeWalker(layer, NodeFilter.SHOW_TEXT)
  const range = document.createRange()
  let offset = 0
  for (let node; (node = nodes.nextNode());) {
    const next = offset + node.length
    if (start >= offset && start < next) range.setStart(node, start - offset)
    if (end > offset && end <= next) {
      range.setEnd(node, end - offset)
      return range
    }
    offset = next
  }
}

