/**
 * Desktop reader control for one-click key vocabulary annotation on English articles.
 * Stage 1 picks key words at the selected difficulty; Stage 2 explains every word with the
 * user's own 「解释」 prompt and surrounding paragraph context, lighting words up progressively
 * in reading order so clicking any word is 100% identical to manually selecting it → 「解释」.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import { streamAiChat } from '../shared/messages'
import { getSettings } from '../shared/storage'
import { LOCAL_HL_PREFIX, editHighlights, type HighlightRecord } from '../shared/sync'
import { useDismiss } from '../shared/useDismiss'
import {
  DEFAULT_EXPLAIN_PROMPT,
  EXPLAIN_ACTION,
  VOCAB_LEVELS,
  VOCAB_LEVEL_ORDER,
  applyExplainedVocab,
  buildVocabPickMessages,
  buildWordExplainMessages,
  clearVocabMarks,
  countStreamedVocab,
  extractRootText,
  loadVocabLevel,
  locateVocabInText,
  parseVocabPickResponse,
  runWithConcurrency,
  saveVocabLevel,
  splitArticleChunks,
  type VocabCandidate,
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

type BusyState =
  | { phase: 'pick'; chunk: number; totalChunks: number; picked: number }
  | { phase: 'explain'; done: number; total: number }

const isFatalAiError = (e: unknown) =>
  e instanceof Error && /API Key|设置页|401|403|404|无法连接|Ollama/.test(e.message)

function streamChatPromise(
  messages: ChatMessage[],
  cancels: Set<() => void>,
  onDelta?: (chunk: string) => void,
): Promise<string> {
  return new Promise((resolve, reject) => {
    let settled = false
    let cancelFn: (() => void) | undefined
    const cleanup = () => { if (cancelFn) cancels.delete(cancelFn) }
    const stop = streamAiChat(messages, {
      onDelta: (chunk) => { onDelta?.(chunk) },
      onDone: (full) => {
        if (settled) return
        settled = true
        cleanup()
        resolve(full)
      },
      onError: (err) => {
        if (settled) return
        settled = true
        cleanup()
        reject(new Error(err))
      },
    })
    cancelFn = () => {
      if (settled) return
      settled = true
      cleanup()
      stop()
      reject(new DOMException('Cancelled', 'AbortError'))
    }
    cancels.add(cancelFn)
  })
}

export function VocabMenu({ content, pageUrl, title, vocabCount, brief = false, className = '', onStatus }: Props) {
  const [level, setLevel] = useState<VocabLevel>(loadVocabLevel)
  const [open, setOpen] = useState(false)
  const [at, setAt] = useState({ left: 0, top: 0 })
  const [busy, setBusy] = useState<BusyState>()
  const box = useRef<HTMLSpanElement>(null)
  const cancelsRef = useRef(new Set<() => void>())
  const runIdRef = useRef(0)

  useDismiss(open, box, () => setOpen(false))

  const cancelAll = () => {
    for (const fn of [...cancelsRef.current]) fn()
    cancelsRef.current.clear()
  }

  useEffect(() => () => {
    runIdRef.current++
    cancelAll()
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
    cancelAll()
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
    const aborted = () => runIdRef.current !== myRun
    setBusy({ phase: 'pick', chunk: 1, totalChunks: chunks.length, picked: 0 })

    try {
      const settings = await getSettings()
      if (aborted()) return
      const explainPrompt = settings.actions.find((a) => a.id === 'explain')?.prompt || DEFAULT_EXPLAIN_PROMPT
      const concurrency = settings.provider === 'ollama' ? 1 : 4

      // Stage 1: fast word selection
      const candidates: VocabCandidate[] = []
      const seen = new Set<string>()
      for (let i = 0; i < chunks.length; i++) {
        if (aborted()) return
        let partial = ''
        setBusy({ phase: 'pick', chunk: i + 1, totalChunks: chunks.length, picked: candidates.length })
        const messages = buildVocabPickMessages(chunks[i], {
          level: targetLevel,
          title,
          alreadyPicked: [...seen],
          chunkIndex: i,
          chunkCount: chunks.length,
        })
        const full = await streamChatPromise(messages, cancelsRef.current, (delta) => {
          if (aborted()) return
          partial += delta
          const n = countStreamedVocab(partial)
          setBusy((prev) => prev?.phase === 'pick' ? { ...prev, picked: candidates.length + n } : prev)
        })
        if (aborted()) return
        for (const item of parseVocabPickResponse(full)) {
          const key = item.word.toLowerCase()
          if (seen.has(key)) continue
          seen.add(key)
          candidates.push(item)
        }
      }

      if (aborted()) return
      const located = locateVocabInText(articleText, candidates)
      if (!located.length) {
        onStatus?.({ kind: 'error', text: '未能从当前文章匹配到重点词汇，可以切换为「轻松阅读」重试。' })
        return
      }

      // Clear previous auto-generated vocab marks first (preserving manual highlights/notes/explanations).
      await editHighlights(pageUrl, (saved) => { clearVocabMarks(saved) })
      if (aborted()) return

      // Skip words that already carry a user's manual 「解释」 so we never duplicate or waste tokens.
      const key = LOCAL_HL_PREFIX + pageUrl
      const currentMarks = ((await chrome.storage.local.get(key))[key] ?? {}) as HighlightRecord
      const todo = located.filter((loc) => !currentMarks[loc.id]?.explain?.some((e) => e.action === EXPLAIN_ACTION))
      if (!todo.length) {
        onStatus?.({ kind: 'info', text: '这些重点词汇你都已经手动解释过了。' })
        return
      }

      // Stage 2: explain each word with the exact 「解释」 prompt + paragraph context, progressively in reading order.
      let explainedCount = 0
      setBusy({ phase: 'explain', done: 0, total: todo.length })

      const { fatalError, failedCount } = await runWithConcurrency(
        todo,
        concurrency,
        async (loc) => {
          const msgs = buildWordExplainMessages(loc.mark.text, loc.context, explainPrompt)
          const answer = await streamChatPromise(msgs, cancelsRef.current)
          if (aborted()) return
          if (answer.trim()) {
            await editHighlights(pageUrl, (saved) => {
              applyExplainedVocab(saved, [{ loc, explanation: answer }])
            })
            explainedCount++
            setBusy({ phase: 'explain', done: explainedCount, total: todo.length })
          }
        },
        { isAborted: aborted, isFatal: isFatalAiError },
      )

      if (aborted()) return
      if (fatalError) throw fatalError

      if (explainedCount > 0) {
        onStatus?.({
          kind: 'info',
          text: `已用「解释」标准标注 ${explainedCount} 个重点词汇（${VOCAB_LEVELS[targetLevel].label}）${failedCount ? `，${failedCount} 个跳过` : ''}，点击黄色虚线词即可查看。`,
        })
      } else {
        onStatus?.({ kind: 'error', text: '重点词汇解释生成失败，请稍后重试。' })
      }
    } catch (e) {
      if (aborted()) return
      if (e instanceof DOMException && e.name === 'AbortError') return
      const msg = e instanceof Error ? e.message : String(e)
      onStatus?.({
        kind: 'error',
        text: `重点词汇标注失败：${msg}`,
        openSettings: /API Key|设置页|401|404/.test(msg),
      })
    } finally {
      if (runIdRef.current === myRun) {
        cancelAll()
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
    const label = busy.phase === 'pick'
      ? (brief ? `挑词…${busy.picked || ''}` : `挑选重点词${busy.totalChunks > 1 ? ` ${busy.chunk}/${busy.totalChunks}` : ''}${busy.picked ? `（${busy.picked}）` : ''}…`)
      : (brief ? `解释 ${busy.done}/${busy.total}` : `正在生成解释 ${busy.done}/${busy.total}…`)
    return (
      <span className="inline-flex flex-none items-center gap-1" data-vocab-busy>
        <span className={`${className} opacity-85`} style={{ color: 'var(--link)' }}>{label}</span>
        <button type="button" data-vocab-stop className={className} title="停止生成（已标黄的词汇会保留）" onClick={stop}>停止</button>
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
            title={`一键标注英文重点词汇（当前难度：${VOCAB_LEVELS[level].label}；调用「解释」提示词逐词生成并虚线标黄）`}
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
            先挑出重点词汇，再按「解释」提示词逐词生成完整释义与词源并虚线标黄，点击即可查看。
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
