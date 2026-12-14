import { cp } from 'node:fs/promises'

for (const path of ['LICENSE', 'build/pdf.min.mjs', 'build/pdf.worker.min.mjs',
  'web/pdf_viewer.mjs', 'web/pdf_viewer.css', 'web/images', 'standard_fonts', 'cmaps', 'wasm', 'iccs']) {
  await cp(new URL('../node_modules/pdfjs-dist/' + path, import.meta.url),
    new URL('../../dist/pdf/vendor/' + path, import.meta.url), { recursive: true })
}
