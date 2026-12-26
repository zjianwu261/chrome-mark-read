import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage, PromptAction } from '../../shared/types'
import { streamAiChat, lookupWord } from '../../shared/messages'
import { NOTE_MAX, type ExplainEntry, type ExplainMatch } from '../../shared/sync'
import { recordHistory } from '../../shared/history'
import { Markdown } from '../../shared/Markdown'
import { Pronunciation } from '../../shared/Pronunciation'
import { extensionSound } from '../sound'
import { PLACEHOLDER_CONTEXT, PLACEHOLDER_TEXT, renderPrompt } from '../../prompts'
interface HighlightInfo {
  id: number
  range: Range
  text: string
  context: string
  action: PromptAction
}

interface Props {
  highlight: HighlightInfo
  checkContext?: () => boolean
  onClose: () => void
  /** Saves the current answer (see Root / explanation window); hides the 保存 button when absent. */
  onSave?: (entry: ExplainEntry) => Promise<void>
  /** Page the selection came from, for the lookup history (defaults to this document). */
  source?: { url: string; title: string }
  /** Answers already saved on this highlight: one for this button is shown instead of asking again. */
  saved?: ExplainEntry[]
  /** Removes a saved answer (「清除」, and replacing the old one after 重新生成). */
  onRemoveSaved?: (match: ExplainMatch) => Promise<void>
  /** Save each finished result automatically (default on; off where onSave isn't a highlight). */
  autoSave?: boolean
  /** The note on this passage, written after reading the explanation (「笔记」 in the header). */
  note?: string
  onSaveNote?: (text: string) => Promise<void>
}

// ---- Panel preferences (size + typography) -----------------------------
// The default 420px width lives in styles.ts (.ie-inline); an explicit size is
// only applied once the user has dragged the corner.
const MIN_WIDTH = 300
const MIN_HEIGHT = 200
const PREFS_KEY = 'panelPrefs'

const FONT_SIZE = { default: 14, min: 12, max: 24, step: 1 }
const LINE_HEIGHT = { default: 1.7, min: 1.2, max: 2.6, step: 0.1 }

interface PanelPrefs {
  /** Only set once the user has dragged the resize handle. */
  width?: number
  height?: number
  fontSize: number
  lineHeight: number
}

const DEFAULT_PREFS: PanelPrefs = {
  fontSize: FONT_SIZE.default,
  lineHeight: LINE_HEIGHT.default,
}

/**
 * What the user last chose, remembered across pages and restarts.
 * Kept in a module-level cache so a newly opened panel applies it immediately,
 * instead of flashing at the default first while storage resolves.
 */
let cachedPrefs: PanelPrefs = DEFAULT_PREFS
try {
  void chrome.storage.local.get(PREFS_KEY).then((res) => {
    const p = res?.[PREFS_KEY]
    if (p && typeof p === 'object') cachedPrefs = { ...DEFAULT_PREFS, ...p }
  }).catch(() => { /* use the defaults */ })
} catch { /* storage unavailable — just use the defaults */ }

function persistPrefs(next: PanelPrefs) {
  cachedPrefs = next
  try {
    void chrome.storage.local.set({ [PREFS_KEY]: next }).catch(() => { /* keep the in-memory preferences */ })
  } catch { /* keep the in-memory preferences */ }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(Math.max(v, lo), hi)
/** Avoid 1.7000000000000002 showing up in the readout. */
const round1 = (v: number) => Math.round(v * 10) / 10

/** Build the initial messages from the user's own prompt template. */
function buildInitialMessages(action: PromptAction, text: string, context: string): ChatMessage[] {
  // The dictionary button fetches its own answer; nothing to send to the model.
  if (action.kind === 'dictionary') return []
  let template = action.prompt
  if (action.id === 'explain') {
    if (!template.includes(PLACEHOLDER_TEXT)) template += '\n\n选中文字\n{{text}}'
    if (!template.includes(PLACEHOLDER_CONTEXT)) template += '\n\n上下文\n{{context}}'
  }
  const prompt = renderPrompt(template, text, context)
  if (action.mode === 'chat') {
    const quoted = text.length > 200 ? text.slice(0, 200) + '…' : text
    return [
      ...(prompt ? [{ role: 'system' as const, content: prompt }] : []),
      { role: 'assistant' as const, content: `已选中一段内容，想问我什么？\n\n> ${quoted}` },
    ]
  }
  return [{ role: 'user' as const, content: prompt }]
}

/** Compute the position for the explanation box based on the highlight range. */
function computePosition(range: Range): { left: number; top: number } {
  try {
    const rects = range.getClientRects()
    if (rects.length === 0) {
      return { left: 32, top: window.scrollY + 120 }
    }
    const last = rects[rects.length - 1]
    return {
      left: Math.max(8, Math.min(last.left + window.scrollX, window.innerWidth + window.scrollX - 436)),
      top: last.bottom + window.scrollY + 12,
    }
  } catch {
    return { left: 32, top: window.scrollY + 120 }
  }
}

export function InlineExplanation({ highlight, checkContext, onClose, onSave, source, saved, onRemoveSaved, autoSave = true, note: initialNote, onSaveNote }: Props) {
  // 笔记: written after reading the explanation, inside this panel.
  const [note, setNote] = useState(initialNote ?? '')
  const [noteDraft, setNoteDraft] = useState<string>()
  const [noteError, setNoteError] = useState(false)
  const saveNote = async () => {
    if (noteDraft === undefined || !onSaveNote) return
    const text = noteDraft.trim().slice(0, NOTE_MAX)
    try {
      await onSaveNote(text)
      setNote(text)
      setNoteDraft(undefined)
      setNoteError(false)
    } catch { setNoteError(true) }
  }
  const sourceRef = useRef(source)
  sourceRef.current = source
  const [savedAnswer, setSavedAnswer] = useState<string>()
  /** Mirrors savedAnswer for callbacks created once (streaming handlers). */
  const savedRef = useRef<string>()
  const [reused, setReused] = useState(false)
  const [saveError, setSaveError] = useState(false)
  const entryFor = (text: string): ExplainEntry => ({ action: highlight.action.label, text, at: new Date().toISOString() })
  /** Stores `answer` on the highlight; `replace` drops the answer saved before it (a fresh result for the same button). */
  const store = async (answer: string, replace: boolean) => {
    if (!onSave || !answer || savedRef.current === answer) return
    const old = savedRef.current
    try {
      setSaveError(false)
      await onSave(entryFor(answer))
      if (replace && old && onRemoveSaved) await onRemoveSaved({ action: highlight.action.label, text: old }).catch(() => {})
      savedRef.current = answer
      setSavedAnswer(answer)
    } catch { setSaveError(true) }
  }
  const autoStoreRef = useRef((_answer: string) => {})
  autoStoreRef.current = (answer) => { if (autoSave) void store(answer, true) }
  const clearSaved = async () => {
    const text = savedRef.current
    if (!text || !onRemoveSaved) return
    try {
      await onRemoveSaved({ action: highlight.action.label, text })
      savedRef.current = undefined
      setSavedAnswer(undefined)
      setSaveError(false)
    } catch { setSaveError(true) }
  }
  const [messages, setMessages] = useState<ChatMessage[]>(() =>
    buildInitialMessages(highlight.action, highlight.text, highlight.context),
  )
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  /** Text received so far for the answer currently streaming in. */
  const [streaming, setStreaming] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [pos] = useState(() => computePosition(highlight.range))
  const [prefs, setPrefs] = useState<PanelPrefs>(cachedPrefs)
  const [showType, setShowType] = useState(false)
  const bodyRef = useRef<HTMLDivElement>(null)
  const panelRef = useRef<HTMLDivElement>(null)

  /** Update prefs and remember them. */
  const updatePrefs = useCallback((patch: Partial<PanelPrefs>) => {
    setPrefs((prev) => {
      const next = { ...prev, ...patch }
      persistPrefs(next)
      return next
    })
  }, [])
  const cancelRef = useRef<(() => void) | null>(null)
  const autoScrollRef = useRef(true)

  // Follow the stream, but stop auto-scrolling once the user scrolls up.
  const onBodyScroll = useCallback(() => {
    const el = bodyRef.current
    if (!el) return
    autoScrollRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 24
  }, [])

  const scrollToBottom = useCallback((force = false) => {
    if (!force && !autoScrollRef.current) return
    requestAnimationFrame(() => {
      const el = bodyRef.current
      if (el) el.scrollTop = el.scrollHeight
    })
  }, [])

  const ask = useCallback(
    (history: ChatMessage[]) => {
      cancelRef.current?.()
      setLoading(true)
      setError(null)
      setStreaming('')
      autoScrollRef.current = true
      scrollToBottom(true)

      // Repaint at most once per frame, no matter how fast chunks arrive.
      let pending = ''
      let raf = 0
      const flush = () => {
        raf = 0
        if (!pending) return
        const chunk = pending
        pending = ''
        setStreaming((prev) => prev + chunk)
        scrollToBottom()
      }

      cancelRef.current = streamAiChat(history, {
        onDelta: (chunk) => {
          pending += chunk
          if (!raf) raf = requestAnimationFrame(flush)
        },
        onDone: (full) => {
          if (raf) cancelAnimationFrame(raf)
          raf = 0
          pending = ''
          cancelRef.current = null
          setStreaming('')
          setMessages([...history, { role: 'assistant', content: full }])
          setLoading(false)
          // Finished answers only (errors and stopped requests never get here).
          const question = history[history.length - 1]
          const initial = highlight.action.mode === 'run' && history.filter((m) => m.role === 'user').length === 1
          const src = sourceRef.current ?? { url: location.href, title: document.title }
          recordHistory({
            kind: 'ai', action: highlight.action.label, answer: full, url: src.url, title: src.title,
            text: initial ? highlight.text : question?.content ?? highlight.text,
            context: initial ? highlight.context : highlight.text,
          })
          if (initial) autoStoreRef.current(full)
          scrollToBottom()
        },
        onError: (message) => {
          if (raf) cancelAnimationFrame(raf)
          raf = 0
          pending = ''
          cancelRef.current = null
          // Keep whatever already streamed in; surface the error below it.
          setStreaming((prev) => prev)
          setError(message || '请求失败，请稍后再试。')
          setLoading(false)
          scrollToBottom()
        },
      })
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [scrollToBottom],
  )

  /** Instant dictionary lookup — no model call, no API key needed. */
  const dictionaryLookup = useCallback(async () => {
    const text = highlight.text.trim()
    cancelRef.current?.()
    cancelRef.current = null
    setLoading(true)
    setError(null)
    setStreaming('')
    try {
      const result = await lookupWord(text)
      if (!result?.ok || !result.text) {
        throw new Error(result?.error || '词典查询失败，请稍后再试。')
      }
      setMessages([{ role: 'assistant', content: result.text }])
      const src = sourceRef.current ?? { url: location.href, title: document.title }
      recordHistory({ kind: 'dict', action: highlight.action.label, text, answer: result.text, url: src.url, title: src.title, context: highlight.context })
      autoStoreRef.current(result.text)
    } catch (e) {
      setError(e instanceof Error ? e.message : String(e))
    } finally {
      setLoading(false)
      scrollToBottom(true)
    }
  }, [highlight.text, scrollToBottom])

  // Abort the in-flight request if the panel is closed mid-stream.
  useEffect(() => () => cancelRef.current?.(), [])

  // Fire initial request on mount.
  const firedRef = useRef(false)
  useEffect(() => {
    if (firedRef.current) return
    firedRef.current = true
    // Already saved for this button on this highlight: show it, don't spend another API call.
    const idx = highlight.action.mode === 'run' && saved ? saved.map((e) => e.action).lastIndexOf(highlight.action.label) : -1
    if (idx >= 0 && saved![idx].text) {
      savedRef.current = saved![idx].text
      const init = buildInitialMessages(highlight.action, highlight.text, highlight.context)
      setMessages([...init, { role: 'assistant', content: saved![idx].text }])
      setSavedAnswer(saved![idx].text)
      setReused(true)
      return
    }
    if (highlight.action.kind === 'dictionary') {
      void dictionaryLookup()
      return
    }
    const init = buildInitialMessages(highlight.action, highlight.text, highlight.context)
    if (init.length > 0 && init[init.length - 1].role === 'user') {
      void ask(init)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /** Ask again even though an answer is saved (the saved one is replaced only if the new one is saved). */
  const regenerate = () => {
    setReused(false)
    if (highlight.action.kind === 'dictionary') { void dictionaryLookup(); return }
    const init = buildInitialMessages(highlight.action, highlight.text, highlight.context)
    setMessages(init)
    if (init.length > 0 && init[init.length - 1].role === 'user') void ask(init)
  }

  const stop = () => {
    cancelRef.current?.()
    cancelRef.current = null
    if (streaming) {
      // Keep the partial answer in the transcript instead of throwing it away.
      setMessages((prev) => [...prev, { role: 'assistant', content: streaming }])
      setStreaming('')
    }
    setLoading(false)
  }

  const send = () => {
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    const history = [...messages, { role: 'user' as const, content: text }]
    setMessages(history)
    void ask(history)
  }

  const openSettings = async () => {
    if (checkContext?.() === false) return
    try {
      await chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' })
    } catch {
      if (checkContext?.() !== false) setError('无法打开设置页，请重试。')
    }
  }

  // ---- Drag the bottom-right corner to resize ----
  const startResize = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = panelRef.current
    if (!el || e.button !== 0) return
    e.preventDefault()
    e.stopPropagation()

    const rect = el.getBoundingClientRect()
    const startX = e.clientX
    const startY = e.clientY
    const startW = rect.width
    const startH = rect.height
    const handle = e.currentTarget
    const pointerId = e.pointerId
    let latest = { width: startW, height: startH }

    const onMove = (ev: PointerEvent) => {
      latest = {
        // Leave a margin so the panel can never be dragged past the viewport.
        width: clamp(startW + ev.clientX - startX, MIN_WIDTH, window.innerWidth - 24),
        height: clamp(startH + ev.clientY - startY, MIN_HEIGHT, window.innerHeight - 24),
      }
      setPrefs((prev) => ({ ...prev, ...latest }))
    }

    const onUp = () => {
      handle.removeEventListener('pointermove', onMove)
      handle.removeEventListener('pointerup', onUp)
      handle.removeEventListener('pointercancel', onUp)
      try { handle.releasePointerCapture(pointerId) } catch { /* already released */ }
      updatePrefs(latest)
    }

    handle.setPointerCapture(pointerId)
    handle.addEventListener('pointermove', onMove)
    handle.addEventListener('pointerup', onUp)
    handle.addEventListener('pointercancel', onUp)
  }

  /** Double-click the corner to go back to the default size. */
  const resetSize = (e: React.MouseEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setPrefs((prev) => {
      const next = { fontSize: prev.fontSize, lineHeight: prev.lineHeight }
      persistPrefs(next)
      return next
    })
  }

  const resetType = () =>
    updatePrefs({ fontSize: FONT_SIZE.default, lineHeight: LINE_HEIGHT.default })

  const isDefaultType =
    prefs.fontSize === FONT_SIZE.default && prefs.lineHeight === LINE_HEIGHT.default

  const last = messages[messages.length - 1]
  const lastAnswer = last?.role === 'assistant' ? last.content : ''
  const canSave = !!onSave && !loading && !error && !!lastAnswer && !streaming
  const isSaved = savedAnswer === lastAnswer
  const needsKey = error != null && /API Key|设置页/.test(error)
  const actionLabel = highlight.action.label
  return (
    <div
      ref={panelRef}
      className={`ie-inline${prefs.width ? ' ie-resized' : ''}`}
      style={{
        left: pos.left,
        top: pos.top,
        ...(prefs.width && prefs.height ? { width: prefs.width, height: prefs.height } : null),
      }}
    >
      {/* arrow pointing up to the highlighted text */}
      <div className="ie-inline-header">
        <span className="ie-inline-logo">I</span>
        <span className="ie-inline-title">MarkRead · {actionLabel}</span>
        {canSave && isSaved && onRemoveSaved ? (
          <button className="ie-save" onClick={() => void clearSaved()}
            title="已自动保存到这处高亮。点这里清除保存的结果（高亮若只是为它创建的，也一起去掉）">
            {saveError ? '重试清除' : '已保存 · 清除'}
          </button>
        ) : canSave && (
          <button className="ie-save" disabled={isSaved} title={saveError ? '保存失败，请重试' : '保存这条解释（同时高亮选中文字）'}
            onClick={() => void store(lastAnswer, false)}>
            {isSaved ? '已保存 ✓' : saveError ? '重试保存' : '保存'}
          </button>
        )}
        {onSaveNote && noteDraft === undefined && (
          <button className="ie-save" onClick={() => setNoteDraft(note)} title="读完解释，写下自己的想法（保存在这处划线上）">{note ? '改笔记' : '笔记'}</button>
        )}
        {reused && !loading && (
          <button className="ie-save" onClick={regenerate} title="这条是之前保存的结果；点这里重新查询 / 生成（会调用一次 API，新结果保存后替换旧的）">重新生成</button>
        )}
        <button
          className={`ie-inline-type${showType ? ' ie-on' : ''}`}
          onClick={() => setShowType((v) => !v)}
          title="字号 / 行距"
        >
          Aa
        </button>
        <button className="ie-inline-close" onClick={onClose} title="关闭">
          ✕
        </button>
      </div>

      {showType && (
        <div className="ie-typo">
          <span className="ie-typo-label">字号</span>
          <button
            onClick={() => updatePrefs({ fontSize: clamp(prefs.fontSize - FONT_SIZE.step, FONT_SIZE.min, FONT_SIZE.max) })}
            disabled={prefs.fontSize <= FONT_SIZE.min}
            title="缩小"
          >
            −
          </button>
          <span className="ie-typo-val">{prefs.fontSize}</span>
          <button
            onClick={() => updatePrefs({ fontSize: clamp(prefs.fontSize + FONT_SIZE.step, FONT_SIZE.min, FONT_SIZE.max) })}
            disabled={prefs.fontSize >= FONT_SIZE.max}
            title="放大"
          >
            +
          </button>

          <span className="ie-typo-gap" />

          <span className="ie-typo-label">行距</span>
          <button
            onClick={() => updatePrefs({ lineHeight: round1(clamp(prefs.lineHeight - LINE_HEIGHT.step, LINE_HEIGHT.min, LINE_HEIGHT.max)) })}
            disabled={prefs.lineHeight <= LINE_HEIGHT.min}
            title="收紧"
          >
            −
          </button>
          <span className="ie-typo-val">{prefs.lineHeight.toFixed(1)}</span>
          <button
            onClick={() => updatePrefs({ lineHeight: round1(clamp(prefs.lineHeight + LINE_HEIGHT.step, LINE_HEIGHT.min, LINE_HEIGHT.max)) })}
            disabled={prefs.lineHeight >= LINE_HEIGHT.max}
            title="放宽"
          >
            +
          </button>

          <button className="ie-typo-reset" onClick={resetType} disabled={isDefaultType}>
            重置
          </button>
        </div>
      )}

      <div
        className="ie-inline-body"
        ref={bodyRef}
        onScroll={onBodyScroll}
        style={{
          ['--ie-font-size' as string]: `${prefs.fontSize}px`,
          ['--ie-line-height' as string]: String(prefs.lineHeight),
        }}
      >
        <Pronunciation text={highlight.text} sound={extensionSound} />
        {messages.map((m, i) => {
          // Never show the plumbing: the system prompt, and the auto-generated
          // prompt built from the template (the user didn't type it).
          if (m.role === 'system') return null
          if (i === 0 && m.role === 'user' && highlight.action.mode === 'run') return null

          return m.role === 'user' ? (
            <div key={i} className="ie-msg-user">
              {m.content.length > 300 ? m.content.slice(0, 300) + '…' : m.content}
            </div>
          ) : (
            <div key={i} className="ie-msg-assistant">
              <Markdown text={m.content} />
            </div>
          )
        })}

        {/* Answer being streamed in — rendered as it arrives. */}
        {streaming && (
          <div className="ie-msg-assistant ie-streaming">
            <Markdown text={streaming} />
          </div>
        )}

        {/* Only show the spinner until the first token lands. */}
        {loading && !streaming && (
          <div className="ie-loading">
            <span className="ie-spinner" />
            {highlight.action.kind === 'dictionary' ? '正在查词典…' : 'AI 正在思考…'}
          </div>
        )}
        {error && (
          <div className="ie-error">
            {error}
            {needsKey && (
              <>
                {' '}
                <button className="ie-settings-link" onClick={openSettings}>
                  去设置
                </button>
              </>
            )}
          </div>
        )}
      </div>
      {onSaveNote && (noteDraft !== undefined || note) && (
        <div className="ie-inline-note">
          {noteDraft === undefined ? (
            <div className="ie-inline-note-text" title="点击修改笔记" onClick={() => setNoteDraft(note)}>📝 {note}</div>
          ) : (<>
            <textarea className="ie-note-input" rows={3} maxLength={NOTE_MAX} autoFocus placeholder="看完解释，写下你的想法…（Ctrl/Cmd+Enter 保存）"
              value={noteDraft} onChange={(e) => setNoteDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); void saveNote() }
                if (e.key === 'Escape') { e.stopPropagation(); setNoteDraft(undefined) }
              }} />
            <div className="ie-note-row">
              <span className="ie-note-count">{noteError ? '保存失败，请重试' : `${noteDraft.length}/${NOTE_MAX}`}</span>
              <span style={{ flex: 1 }} />
              <button className="ie-note-cancel" onClick={() => setNoteDraft(undefined)}>取消</button>
              <button className="ie-note-save" onClick={() => void saveNote()}>保存</button>
            </div>
          </>)}
        </div>
      )}
      <div className="ie-inline-footer">
        <div className="ie-input-row">
          <textarea
            className="ie-input"
            rows={1}
            placeholder="继续追问…"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
          />
          {loading ? (
            <button className="ie-send ie-stop" onClick={stop} title="停止生成">
              ■
            </button>
          ) : (
            <button className="ie-send" onClick={send} disabled={!input.trim()} title="发送">
              ➤
            </button>
          )}
        </div>
      </div>

      {/* Drag to resize; double-click to restore the default size. */}
      <div
        className="ie-resize-handle"
        title="拖动调整大小（双击恢复默认）"
        onPointerDown={startResize}
        onDoubleClick={resetSize}
      />
    </div>
  )
}
