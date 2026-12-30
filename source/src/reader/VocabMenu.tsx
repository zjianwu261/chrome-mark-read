/**
 * Desktop reader control for one-click key vocabulary annotation on English articles.
 * Clicking the button runs immediately with the remembered difficulty; the caret / done pill
 * opens a compact popover to switch difficulty, regenerate, or clear auto-generated vocab marks.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { streamAiChat } from '../shared/messages'
import { editHighlights } from '../shared/sync'
import { useDismiss } from '../shared/useDismiss'
import {
  VOCAB_LEVELS,
  VOCAB_LEVEL_ORDER,
  applyVocabMarks,
  buildVocabMessages,
  clearVocabMarks,
  countStreamedVocab,
  extractRootText,
  loadVocabLevel,
  locateVocabInText,
  parseVocabResponse,
  saveVocabLevel,
  splitArticleChunks,
  type VocabLevel,
} from '../shared/vocab'
import type { ChatMessage } from '../shared/types'

interface Props {
  content: RefObject<HTMLDivElement | null>
  pageUrl: string
  title: string
  vocabCount: number
  brief?: boolean
  className?: string
  onStatus?: (notice: { kind: 'info' | 'error'; text: string; openSettings?: boolean } | undefined) => void
}

function streamChatPromise(
  messages: ChatMessage[],
  onDelta: (chunk: string) => void,
  registerCancel: (fn: () => void) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    const cancel = streamAiChat(messages, {
      onDelta,
      onDone: (full) => resolve(full),
      onError: (err) => reject(new Error(err)),
    })
    registerCancel(() => {
      cancel()
      reject(new DOMException('Cancelled', 'AbortError'))
    })
  })
}

export function VocabMenu({ content, pageUrl, title, vocabCount, brief = false, className = '', onStatus }: Props) {
  const [level, setLevel] = useState<VocabLevel>(loadVocabLevel)
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState({ left: 0, top: 0 })
  const [busy, setBusy] = useState<{ chunk: number; total: number; found: number }>()
  const box = useRef<HTMLSpanElement>(null)
  const cancelRef = useRef<(() => void) | undefined>()
  const runIdRef = useRef(0)

  useDismiss(open, box, () => setOpen(false))

  // Cancel any in-flight request if the article changes or component unmounts.
  useEffect(() => () => {
    runIdRef.current++
    cancelRef.current?.()
    cancelRef.current = undefined
  }, [pageUrl])

  const pickLevel = (next: VocabLevel) => {
    setLevel(next)
    saveVocabLevel(next)
  }

  const openMenu = (e: React.MouseEvent) => {
    if (open) { setOpen(false); return }
    const r = e.currentTarget.getBoundingClientRect()
    setAt({ left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 288)), top: r.bottom + 4 })
    setOpen(true)
  }

  const stop = () => {
    runIdRef.current++
    cancelRef.current?.()
    cancelRef.current = undefined
    setBusy(undefined)
  }

  const run = async (targetLevel: VocabLevel = level) => {
    const root = content.current
    if (!root || !pageUrl || busy) return
    setOpen(false)
    onStatus?.(undefined)

    const articleText = extractRootText(root)
    const chunks = splitArticleChunks(articleText)
    if (!chunks.length) {
      onStatus?.({ kind: 'error', text: '正文内容为空，无法提取重点词汇。' })
      return
    }

    const myRun = ++runIdRef.current
    const alreadyPicked: string[] = []
    let totalAnnotated = 0
    setBusy({ chunk: 1, total: chunks.length, found: 0 })

    try {
      for (let i = 0; i < chunks.length; i++) {
        if (runIdRef.current !== myRun) return
        let partial = ''
        setBusy({ chunk: i + 1, total: chunks.length, found: totalAnnotated })
        const messages = buildVocabMessages(chunks[i], {
          level: targetLevel,
          title,
          alreadyPicked,
          chunkIndex: i,
          chunkCount: chunks.length,
        })
        const full = await streamChatPromise(
          messages,
          (delta) => {
            if (runIdRef.current !== myRun) return
            partial += delta
            const n = countStreamedVocab(partial)
            setBusy((prev) => prev ? { ...prev, found: totalAnnotated + n } : prev)
          },
          (fn) => { cancelRef.current = fn },
        )
        if (runIdRef.current !== myRun) return

        const parsed = parseVocabResponse(full)
        for (const item of parsed) alreadyPicked.push(item.word)
        const located = locateVocabInText(articleText, parsed)
        if (located.length > 0 || i === 0) {
          await editHighlights(pageUrl, (saved) => {
            applyVocabMarks(saved, located, { replaceExisting: i === 0 })
          })
          totalAnnotated += located.length
        }
      }

      if (runIdRef.current !== myRun) return
      if (totalAnnotated > 0) {
        onStatus?.({ kind: 'info', text: `已标注 ${totalAnnotated} 个重点词汇（${VOCAB_LEVELS[targetLevel].label}），点击黄色虚线词即可查看解释。` })
      } else {
        onStatus?.({ kind: 'error', text: '未能从当前文章匹配到重点词汇，可以切换为「轻松阅读」重试。' })
      }
    } catch (e) {
      if (runIdRef.current !== myRun) return
      if (e instanceof DOMException && e.name === 'AbortError') return
      const msg = e instanceof Error ? e.message : String(e)
      onStatus?.({
        kind: 'error',
        text: `重点词汇标注失败：${msg}`,
        openSettings: /API Key|设置页|401|404/.test(msg),
      })
    } finally {
      if (runIdRef.current === myRun) {
        cancelRef.current = undefined
        setBusy(undefined)
      }
    }
  }

  const clear = async () => {
    setOpen(false)
    if (!pageUrl) return
    let removed = 0
    await editHighlights(pageUrl, (saved) => { removed = clearVocabMarks(saved) })
    if (removed > 0) onStatus?.({ kind: 'info', text: `已清除 ${removed} 个重点词汇标注（手动高亮与笔记已保留）。` })
  }

  if (busy) {
    const progress = busy.total > 1
      ? `${busy.chunk}/${busy.total}${busy.found ? ` · ${busy.found}词` : ''}`
      : (busy.found ? `已找到 ${busy.found} 词` : '分析中')
    return (
      <span className="inline-flex flex-none items-center gap-1" data-vocab-busy>
        <span className={`${className} opacity-85`} style={{ color: 'var(--link)' }}>
          {brief ? `词汇…${busy.found || ''}` : `重点词汇（${progress}）…`}
        </span>
        <button type="button" data-vocab-stop className={className} title="停止提取重点词汇" onClick={stop}>停止</button>
      </span>
    )
  }

  return (
    <span ref={box} className="inline-flex flex-none items-center" data-vocab-menu>
      {vocabCount > 0 ? (
        <button type="button" data-vocab-trigger aria-expanded={open} className={className}
          style={{ borderColor: 'color-mix(in srgb, rgb(180 83 9) 45%, var(--line))' }}
          title="已标注重点词汇：点击切换难度、重新提取或清除"
          onClick={openMenu}>
          {brief ? `✓ 词汇 ${vocabCount} ▾` : `✓ 重点词汇 ${vocabCount} ▾`}
        </button>
      ) : (
        <>
          <button type="button" data-vocab-run className={`${className} rounded-r-none border-r-0`}
            title={`一键标注英文重点词汇（当前难度：${VOCAB_LEVELS[level].label}；结果将标黄加虚线，点击即可看解释）`}
            onClick={() => void run(level)}>
            {brief ? '词汇' : '重点词汇'}
          </button>
          <button type="button" data-vocab-caret aria-expanded={open} aria-label="选择重点词汇难度"
            className={`${className} rounded-l-none px-1.5`}
            title="选择词汇难度"
            onClick={openMenu}>
            ▾
          </button>
        </>
      )}

      {open && (
        <div role="dialog" aria-label="重点词汇设置"
          className="fixed z-[60] w-[280px] rounded-lg border p-2.5 text-[13px] shadow-xl"
          style={{ left: at.left, top: at.top, background: 'var(--bg)', color: 'var(--fg)', borderColor: 'var(--line)' }}>
          <div className="mb-2 flex items-center justify-between">
            <span className="font-semibold">英文重点词汇标注</span>
            {vocabCount > 0 && <span className="muted text-[12px]">已标 {vocabCount} 词</span>}
          </div>
          <p className="muted mb-2 text-[12px] leading-snug">
            自动识别文章重点词并标黄加虚线，点击即可查看释义、音标与词源。
          </p>
          <div className="space-y-1">
            {VOCAB_LEVEL_ORDER.map((id) => {
              const info = VOCAB_LEVELS[id]
              const active = level === id
              return (
                <button key={id} type="button" data-vocab-level={id} aria-pressed={active}
                  onClick={() => pickLevel(id)}
                  className="block w-full rounded-md border px-2.5 py-1.5 text-left"
                  style={{
                    borderColor: active ? 'var(--link)' : 'var(--line)',
                    background: active ? 'color-mix(in srgb, var(--link) 10%, transparent)' : 'transparent',
                  }}>
                  <div className="flex items-center justify-between">
                    <span className="font-medium" style={active ? { color: 'var(--link)' } : undefined}>{info.label}</span>
                    {active && <span style={{ color: 'var(--link)' }}>✓</span>}
                  </div>
                  <div className="muted text-[11px]">{info.desc}</div>
                </button>
              )
            })}
          </div>
          <div className="mt-2.5 flex items-center gap-2">
            <button type="button" data-vocab-start
              className="flex-1 rounded-md px-3 py-1.5 font-medium text-white"
              style={{ background: 'var(--link)' }}
              onClick={() => void run(level)}>
              {vocabCount > 0 ? '重新标注' : '开始标注'}
            </button>
            {vocabCount > 0 && (
              <button type="button" data-vocab-clear
                className="chip rounded-md px-2.5 py-1.5 text-red-600"
                title="仅清除自动生成的重点词汇标注，保留手动高亮和笔记"
                onClick={() => void clear()}>
                清除
              </button>
            )}
          </div>
        </div>
      )}
    </span>
  )
}
