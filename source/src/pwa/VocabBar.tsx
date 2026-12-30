/**
 * Mobile PWA one-click key vocabulary annotation bar + difficulty bottom sheet for English articles.
 * Mirrors the desktop two-stage pipeline: picks key words, then explains each word using MarkRead's
 * exact 「解释」 prompt + paragraph context, progressively lighting words up in reading order.
 */
import { useEffect, useRef, useState, type RefObject } from 'react'
import {
  EXPLAIN_ACTION,
  VOCAB_LEVELS,
  VOCAB_LEVEL_ORDER,
  applyExplainedVocab,
  buildVocabPickMessages,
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
import { aiReady, explain, loadAi, runVocabPrompt } from './ai'
import { editMarks, marksFor } from './marks'

interface Props {
  content: RefObject<HTMLDivElement | null>
  url: string
  title: string
  vocabCount: number
  sheetOpen: boolean
  setSheetOpen: (open: boolean) => void
  onNeedSettings: () => void
  onToast: (msg: string) => void
}

type BusyState =
  | { phase: 'pick'; chunk: number; totalChunks: number; picked: number }
  | { phase: 'explain'; done: number; total: number }

const isFatalAiError = (e: unknown) =>
  e instanceof TypeError || (e instanceof Error && /API Key|设置页|401|403|404|无法连接|Ollama/.test(e.message))

export function VocabBar({ content, url, title, vocabCount, sheetOpen, setSheetOpen, onNeedSettings, onToast }: Props) {
  const [level, setLevel] = useState<VocabLevel>(loadVocabLevel)
  const [busy, setBusy] = useState<BusyState>()
  const [error, setError] = useState<{ text: string; openSettings?: boolean }>()
  const abortRef = useRef<AbortController>()
  const runIdRef = useRef(0)

  useEffect(() => () => {
    runIdRef.current++
    abortRef.current?.abort()
    abortRef.current = undefined
  }, [url])

  const pickLevel = (next: VocabLevel) => {
    setLevel(next)
    saveVocabLevel(next)
  }

  const stop = () => {
    runIdRef.current++
    abortRef.current?.abort()
    abortRef.current = undefined
    setBusy(undefined)
  }

  const run = async (targetLevel: VocabLevel = level) => {
    if (!aiReady()) {
      setSheetOpen(false)
      onNeedSettings()
      return
    }
    const root = content.current
    if (!root || !url || busy) return
    setSheetOpen(false)
    setError(undefined)

    const articleText = extractRootText(root)
    const chunks = splitArticleChunks(articleText)
    if (!chunks.length) {
      setError({ text: '正文内容为空，无法提取重点词汇。' })
      return
    }

    const myRun = ++runIdRef.current
    const aborted = () => runIdRef.current !== myRun
    const ctrl = new AbortController()
    abortRef.current = ctrl
    const concurrency = loadAi().provider === 'ollama' ? 1 : 4
    setBusy({ phase: 'pick', chunk: 1, totalChunks: chunks.length, picked: 0 })

    try {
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
        const full = await runVocabPrompt(
          messages,
          (delta) => {
            if (aborted()) return
            partial += delta
            const n = countStreamedVocab(partial)
            setBusy((prev) => prev?.phase === 'pick' ? { ...prev, picked: candidates.length + n } : prev)
          },
          ctrl.signal,
        )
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
        setError({ text: '未匹配到重点词汇，可以切换「轻松阅读」重试。' })
        return
      }

      await editMarks(url, (saved) => { clearVocabMarks(saved) })
      if (aborted()) return

      const currentMarks = marksFor(url)
      const todo = located.filter((loc) => !currentMarks[loc.id]?.explain?.some((e) => e.action === EXPLAIN_ACTION))
      if (!todo.length) {
        onToast('这些重点词汇都已经解释过了')
        return
      }

      // Stage 2: explain each word with the exact 「解释」 prompt + paragraph context
      let explainedCount = 0
      setBusy({ phase: 'explain', done: 0, total: todo.length })

      const { fatalError } = await runWithConcurrency(
        todo,
        concurrency,
        async (loc) => {
          const answer = await explain(loc.mark.text, loc.context, () => {}, ctrl.signal)
          if (aborted()) return
          if (answer.trim()) {
            await editMarks(url, (saved) => {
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
        onToast(`已标注 ${explainedCount} 个重点词汇，点黄色虚线词看解释`)
      } else {
        setError({ text: '重点词汇解释生成失败，请稍后重试。' })
      }
    } catch (e) {
      if (aborted()) return
      if (e instanceof DOMException && e.name === 'AbortError') return
      const msg = e instanceof TypeError
        ? '连接不上模型服务（网络问题，或服务不允许网页直接调用）。'
        : e instanceof Error ? e.message : String(e)
      setError({ text: msg, openSettings: /API Key|设置页|401|404/.test(msg) })
    } finally {
      if (runIdRef.current === myRun) {
        abortRef.current = undefined
        setBusy(undefined)
      }
    }
  }

  const clear = async () => {
    setSheetOpen(false)
    if (!url) return
    let removed = 0
    await editMarks(url, (saved) => { removed = clearVocabMarks(saved) })
    if (removed > 0) onToast(`已清除 ${removed} 个重点词汇标注`)
  }

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center gap-2 text-[13px]" data-vocab-bar>
        {busy ? (
          <>
            <span className="chip inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5" style={{ color: 'var(--link)' }}>
              {busy.phase === 'pick'
                ? `正在挑选重点词汇${busy.totalChunks > 1 ? `（${busy.chunk}/${busy.totalChunks}）` : ''}${busy.picked ? ` · ${busy.picked}词` : '…'}`
                : `正在生成解释 ${busy.done}/${busy.total}…`}
            </span>
            <button type="button" className="chip rounded-lg px-3 py-1.5" onClick={stop}>停止</button>
          </>
        ) : vocabCount > 0 ? (
          <>
            <button type="button" data-vocab-trigger className="chip inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5"
              style={{ borderColor: 'color-mix(in srgb, rgb(180 83 9) 45%, var(--line))' }}
              onClick={() => setSheetOpen(true)}>
              <span>✓ 已标注 {vocabCount} 个重点词汇</span>
              <span className="muted text-[11px]">· {VOCAB_LEVELS[level].short} ▾</span>
            </button>
            <button type="button" data-vocab-clear className="muted px-2 py-1.5 text-[12px]" onClick={() => void clear()}>清除</button>
          </>
        ) : (
          <div className="inline-flex items-stretch">
            <button type="button" data-vocab-run className="chip rounded-l-lg border-r-0 px-3 py-1.5 font-medium"
              onClick={() => void run(level)}>
              一键标注重点词汇
            </button>
            <button type="button" data-vocab-caret aria-label="选择重点词汇难度"
              className="chip rounded-r-lg px-2.5 py-1.5 text-[12px]"
              onClick={() => setSheetOpen(true)}>
              {VOCAB_LEVELS[level].short} ▾
            </button>
          </div>
        )}
      </div>

      {error && (
        <div role="status" className="mb-4 flex items-center gap-2 rounded-xl border px-3 py-2 text-[13px] text-red-600"
          style={{ borderColor: 'var(--line)', background: 'var(--panel)' }}>
          <span className="flex-1">{error.text}</span>
          {error.openSettings && (
            <button type="button" className="shrink-0 underline" style={{ color: 'var(--link)' }} onClick={onNeedSettings}>去设置</button>
          )}
          <button type="button" className="muted px-1" aria-label="关闭" onClick={() => setError(undefined)}>✕</button>
        </div>
      )}

      {sheetOpen && (
        <div className="fixed inset-0 z-40 flex flex-col justify-end bg-black/30" onClick={() => setSheetOpen(false)}>
          <div data-vocab-sheet className="sheet mx-auto max-h-[80vh] w-full max-w-md overflow-y-auto rounded-t-2xl p-4 pb-[calc(env(safe-area-inset-bottom)+16px)] shadow-xl"
            onClick={(e) => e.stopPropagation()}>
            <div className="mb-2 flex items-center">
              <h2 className="flex-1 text-[16px] font-semibold">英文重点词汇标注</h2>
              <button type="button" className="muted px-2 text-xl leading-none" aria-label="关闭" onClick={() => setSheetOpen(false)}>×</button>
            </div>
            <p className="muted mb-3 text-[13px] leading-relaxed">
              先挑出重点词汇，再按「解释」提示词逐词生成完整释义与词源并虚线标黄（与手动划词解释完全一致），点击即可查看。
            </p>
            <div className="space-y-2">
              {VOCAB_LEVEL_ORDER.map((id) => {
                const info = VOCAB_LEVELS[id]
                const active = level === id
                return (
                  <button key={id} type="button" data-vocab-level={id} aria-pressed={active}
                    onClick={() => pickLevel(id)}
                    className="block w-full rounded-xl border px-3.5 py-2.5 text-left"
                    style={{
                      borderColor: active ? 'var(--link)' : 'var(--line)',
                      background: active ? 'color-mix(in srgb, var(--link) 10%, transparent)' : 'transparent',
                    }}>
                    <div className="flex items-center justify-between text-[15px]">
                      <span className="font-medium" style={active ? { color: 'var(--link)' } : undefined}>{info.label}</span>
                      {active && <span style={{ color: 'var(--link)' }}>✓</span>}
                    </div>
                    <div className="muted mt-0.5 text-[12px]">{info.desc}</div>
                  </button>
                )
              })}
            </div>
            <div className="mt-4 flex gap-2">
              <button type="button" data-vocab-start disabled={!!busy}
                className="flex-1 rounded-xl bg-[#2563EB] px-4 py-3 text-[15px] font-medium text-white disabled:opacity-60"
                onClick={() => void run(level)}>
                {vocabCount > 0 ? '按此难度重新标注' : '开始标注'}
              </button>
              {vocabCount > 0 && (
                <button type="button" data-vocab-clear
                  className="chip rounded-xl px-4 py-3 text-[15px] text-red-600"
                  onClick={() => void clear()}>
                  清除
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  )
}
