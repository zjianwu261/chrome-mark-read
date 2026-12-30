import { useRef, useState } from 'react'
import { IMPORT_ACCEPT, importFiles, type ImportResult } from '../shared/importFiles'
import { openSavedPages } from '../shared/openSaved'

/** 导入 PDF / 电子书 / HTML: pick or drop files; they show up in 稍后阅读. */
export function ImportSection() {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState('')
  const [over, setOver] = useState(false)
  const [result, setResult] = useState<ImportResult>()

  const run = async (files: FileList | File[]) => {
    if (busy || !files.length) return
    setResult(undefined)
    setBusy('正在导入…')
    try {
      setResult(await importFiles(files, undefined, setBusy))
    } catch (e) {
      setResult({ message: `导入失败：${e instanceof Error ? e.message : String(e)}`, failed: true })
    } finally {
      setBusy('')
    }
  }
  // Opened inside the 稍后阅读 page: that page shows the file; on its own: go to that page.
  const show = (id: string) => {
    if (window.parent !== window) window.parent.postMessage({ source: 'markread-settings', type: 'open-page', id }, location.origin)
    else void openSavedPages()
  }

  return (
    <section className="mb-4 rounded-2xl border border-gray-200 bg-white p-5" data-import>
      <h2 className="mb-3 text-sm font-semibold">导入 PDF / 电子书 / HTML</h2>
      <button disabled={!!busy} onClick={() => input.current?.click()}
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); e.dataTransfer.dropEffect = 'copy'; setOver(true) } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); void run(e.dataTransfer.files) }}
        className={`w-full rounded-xl border border-dashed px-4 py-6 text-sm disabled:opacity-60 ${over ? 'border-[#2563EB] bg-[#EFF4FE] text-[#2563EB]' : 'border-gray-300 text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]'}`}>
        {busy || '点这里选择文件，或把文件拖进来（可多选）'}
      </button>
      <input ref={input} type="file" accept={IMPORT_ACCEPT} multiple hidden
        onChange={(e) => { void run([...(e.target.files ?? [])]); e.target.value = '' }} />
      {result && (
        <p className={`mt-3 text-sm ${result.failed ? 'text-red-600' : 'text-emerald-600'}`}>
          {result.message}
          {result.lastId && <button className="ml-2 text-[#2563EB] hover:underline" onClick={() => show(result.lastId!)}>去看看 →</button>}
        </p>
      )}
      <p className="mt-3 text-xs text-gray-400">支持 PDF、EPUB、MOBI、AZW3、FB2、CBZ 以及本地 HTML 文件（可保留内嵌图片与 MathML 公式）。导入后进入稍后阅读 Inbox，HTML 直接作为文章阅读并支持一键重点词汇标注，自动同步到云端。</p>
    </section>
  )
}
