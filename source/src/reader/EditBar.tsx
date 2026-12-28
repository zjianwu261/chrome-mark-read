import { useRef } from 'react'
import { clearFormat, insertImageFiles, removeBlocks, toggleBlock, undo } from './editText'

/** In place of the reading bar while the article's text is being edited or a new note is written. `touch`: on the phone, bigger buttons and words only when something is wrong. */
export function EditBar({ root, dirty, busy, error, touch = false, heading = '✎ 正在编辑', hint = '直接在正文和标题里改；没有改动时，保存就是退出编辑', onImageError, onSave, onCancel, children }: {
  root: () => HTMLElement | null; dirty: boolean; busy: boolean; error?: string; touch?: boolean; heading?: string; hint?: string
  onImageError?: (msg: string) => void; onSave: () => void; onCancel: () => void; children?: React.ReactNode
}) {
  const fileInput = useRef<HTMLInputElement>(null)
  const savedRange = useRef<Range>()
  const pad = touch ? 'min-h-[36px] min-w-[36px] px-2.5 py-1 text-[14px]' : 'px-2 py-0.5'
  // mousedown would take the selection (and the cursor) out of the text.
  const tool = (label: React.ReactNode, title: string, run: () => void, cls = '') => (
    <button className={`chip flex-none whitespace-nowrap rounded-md ${pad} ${cls}`} title={title} aria-label={title} onMouseDown={(e) => e.preventDefault()} onClick={run}>{label}</button>
  )
  const cmd = (name: string) => () => void document.execCommand(name)
  const pickImage = () => {
    const el = root()
    const sel = getSelection()
    savedRange.current = el && sel?.rangeCount && el.contains(sel.getRangeAt(0).commonAncestorContainer) ? sel.getRangeAt(0).cloneRange() : undefined
    fileInput.current?.click()
  }
  return (
    <div className={`flex min-w-0 flex-1 flex-wrap items-center gap-y-1.5 ${touch ? 'gap-x-1.5' : 'gap-x-2'}`} data-edit-bar>
      {!touch && <span className="flex-none font-medium" style={{ color: 'var(--link)' }}>{heading}</span>}
      {tool('↶', '撤销（Ctrl+Z）', () => { const el = root(); if (el) undo(el) })}
      {tool('↷', '重做（Ctrl+Shift+Z）', cmd('redo'))}
      {tool(<b>B</b>, '加粗（Ctrl+B）', cmd('bold'))}
      {tool(<i>I</i>, '斜体（Ctrl+I）', cmd('italic'))}
      {tool('标题', '变成小标题，再点一次变回正文', () => toggleBlock('h2'))}
      {tool('引用', '变成引用，再点一次变回正文', () => toggleBlock('blockquote'))}
      {tool('贴图', '插入图片（也可直接 Ctrl+V 粘贴截图或拖入图片）', pickImage)}
      <input ref={fileInput} type="file" accept="image/*" multiple className="hidden" aria-hidden
        onChange={(e) => {
          const el = root()
          const files = e.target.files ? [...e.target.files] : []
          e.target.value = ''
          if (el && files.length) void insertImageFiles(el, files, { range: savedRange.current, onError: onImageError })
        }} />
      {tool('去格式', '去除格式：选中的文字（没选就是光标所在的整段）变回普通正文，链接和列表保留', () => { const el = root(); if (el) clearFormat(el) })}
      {tool('删整段', '删掉光标所在（或选中的）整段、图片', () => { const el = root(); if (el) removeBlocks(el) }, 'hover:!text-red-600')}
      {/* Right after the tools, not at the far end of the bar. */}
      <button data-edit-save className={`flex-none rounded-md bg-[#2563EB] font-medium ${touch ? pad + ' px-4' : 'ml-2 px-3 py-0.5'} text-white disabled:opacity-50`} disabled={busy} title="保存（Ctrl+S）" onClick={onSave}>{busy ? '正在保存…' : '保存'}</button>
      <button data-edit-cancel className={`chip flex-none rounded-md ${touch ? pad : 'px-2.5 py-0.5'}`} disabled={busy} onClick={onCancel}>取消</button>
      {(!touch || error) && <span role={error ? 'alert' : undefined} className={`min-w-0 ${touch ? 'basis-full' : 'flex-1 truncate'} ${error ? 'text-red-600' : 'muted'}`} title={error}>{error ?? (dirty ? '有改动，还没保存' : hint)}</span>}
      {children}
    </div>
  )
}
