import { useRef, useState } from 'react'
import { exportBackup, importBackup } from '../shared/backup'

/** Backup export / import (.zip) section in Settings: full local backup & lossless migration between Google Drive / 坚果云 / accounts. */
export function BackupSection({ connected }: { connected: boolean }) {
  const [includeRemote, setIncludeRemote] = useState(true)
  const [busy, setBusy] = useState(false)
  const [status, setStatus] = useState<{ text: string; error?: boolean }>()
  const fileRef = useRef<HTMLInputElement>(null)

  const onExport = async () => {
    setBusy(true)
    setStatus({ text: '准备导出…' })
    try {
      const { blob, filename, stats } = await exportBackup({
        includeRemote: connected && includeRemote,
        onProgress: (text) => setStatus({ text }),
      })
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.click()
      setTimeout(() => URL.revokeObjectURL(url), 10_000)
      const mb = (blob.size / (1024 * 1024)).toFixed(2)
      setStatus({
        text: `已导出 ${filename}（${mb} MB）：${stats.pages} 篇文章/笔记（含 ${stats.files} 份正文文件${stats.missingFiles ? `，${stats.missingFiles} 篇未下载` : ''}）、${stats.highlights} 条高亮、${stats.history} 条查询记录。`,
      })
    } catch (e) {
      setStatus({ text: `导出失败：${e instanceof Error ? e.message : String(e)}`, error: true })
    } finally {
      setBusy(false)
    }
  }

  const onImport = async (file: File) => {
    setBusy(true)
    setStatus({ text: `正在导入 ${file.name}…` })
    try {
      const stats = await importBackup(await file.arrayBuffer(), {
        onProgress: (text) => setStatus({ text }),
      })
      setStatus({
        text: `导入完成：新增 ${stats.pagesAdded} 篇、更新 ${stats.pagesUpdated} 篇（恢复 ${stats.filesRestored} 份正文/文件）、合并 ${stats.highlightsMerged} 条高亮、${stats.historyMerged} 条查询记录${connected ? '，正在同步到当前云盘。' : '（连接云盘后自动上传）。'}`,
      })
    } catch (e) {
      setStatus({ text: `导入失败：${e instanceof Error ? e.message : String(e)}`, error: true })
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="mb-6 rounded-2xl border border-gray-200 bg-white p-5">
      <h2 className="mb-2 text-sm font-semibold">备份与迁移（导出 / 导入）</h2>
      <p className="mb-3 text-xs leading-relaxed text-gray-500">
        打包导出全部文章、贴图笔记、PDF、电子书、高亮、阅读进度和查询记录（标准 <code>.zip</code>）。切换不同账号或不同网盘时本机旧缓存会自动清空；如需把旧账号数据搬家到新网盘（如 Google Drive ↔ 坚果云），先在旧账号点「导出备份」，切到新账号后再「导入备份」即可完整迁移。
      </p>
      {connected && (
        <label className="mb-3 flex items-center gap-2 text-xs text-gray-600">
          <input type="checkbox" className="h-3.5 w-3.5 accent-[#2563EB]" checked={includeRemote} disabled={busy}
            onChange={(e) => setIncludeRemote(e.target.checked)} />
          导出前自动从云端下载本机未缓存的文章 / 文件（完整迁移推荐）
        </label>
      )}
      <div className="flex flex-wrap items-center gap-2 text-sm">
        <button type="button" disabled={busy} onClick={() => void onExport()}
          className="rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50">
          导出备份（.zip）
        </button>
        <button type="button" disabled={busy} onClick={() => fileRef.current?.click()}
          className="rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50">
          导入备份（.zip）
        </button>
        <input ref={fileRef} type="file" accept=".zip,application/zip" className="hidden"
          onChange={(e) => {
            const f = e.target.files?.[0]
            e.target.value = ''
            if (f) void onImport(f)
          }} />
      </div>
      {status && (
        <p className={`mt-2.5 text-xs leading-relaxed ${status.error ? 'text-red-600' : 'text-gray-600'}`} role="status">
          {status.text}
        </p>
      )}
    </section>
  )
}
