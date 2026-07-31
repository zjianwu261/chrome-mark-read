import { useCallback, useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../shared/types'
import { sendAiChat } from '../../shared/messages'
import { Markdown } from '../../shared/Markdown'

interface Props {
  title: string
  /** Opening conversation. If the last message is from the user it is sent immediately. */
  initialMessages: ChatMessage[]
  onClose: () => void
}

const PANEL_W = 380

export function FloatingPanel({ title, initialMessages, onClose }: Props) {
  const [messages, setMessages] = useState<ChatMessage[]>(initialMessages)
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [pos, setPos] = useState(() => ({
    left: Math.max(16, window.innerWidth - PANEL_W - 24),
    top: 80,
  }))
  const bodyRef = useRef<HTMLDivElement>(null)
  const dragRef = useRef<{ dx: number; dy: number } | null>(null)

  const scrollToBottom = () => {
    requestAnimationFrame(() => {
      const el = bodyRef.current
      if (el) el.scrollTop = el.scrollHeight
    })
  }

  const ask = useCallback(async (history: ChatMessage[]) => {
    setLoading(true)
    setError(null)
    scrollToBottom()
    try {
      const res = await sendAiChat(history)
      if (res.ok && res.text) {
        setMessages([...history, { role: 'assistant', content: res.text }])
      } else {
        setError(res.error || '请求失败，请稍后再试。')
      }
    } catch {
      setError('无法连接到扩展后台，请尝试刷新页面。')
    } finally {
      setLoading(false)
      scrollToBottom()
    }
  }, [])

  // Fire the initial request (explain / translate / summary) once on mount.
  const firedRef = useRef(false)
  useEffect(() => {
    if (firedRef.current) return
    firedRef.current = true
    if (initialMessages.length > 0 && initialMessages[initialMessages.length - 1].role === 'user') {
      void ask(initialMessages)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Drag by header
  const onHeaderMouseDown = (e: React.MouseEvent) => {
    dragRef.current = { dx: e.clientX - pos.left, dy: e.clientY - pos.top }
    const onMove = (ev: MouseEvent) => {
      const d = dragRef.current
      if (!d) return
      setPos({
        left: Math.min(Math.max(0, ev.clientX - d.dx), window.innerWidth - 80),
        top: Math.min(Math.max(0, ev.clientY - d.dy), window.innerHeight - 60),
      })
    }
    const onUp = () => {
      dragRef.current = null
      window.removeEventListener('mousemove', onMove)
      window.removeEventListener('mouseup', onUp)
    }
    window.addEventListener('mousemove', onMove)
    window.addEventListener('mouseup', onUp)
  }

  const send = () => {
    const text = input.trim()
    if (!text || loading) return
    setInput('')
    const history = [...messages, { role: 'user' as const, content: text }]
    setMessages(history)
    void ask(history)
  }

  const openSettings = () => {
    chrome.runtime.sendMessage({ type: 'OPEN_OPTIONS' })
  }

  const needsKey = error != null && /API Key|设置页/.test(error)

  return (
    <div className="ie-panel" style={{ left: pos.left, top: pos.top }}>
      <div className="ie-panel-header" onMouseDown={onHeaderMouseDown}>
        <span className="ie-panel-logo">I</span>
        <span className="ie-panel-title">InstaExplain · {title}</span>
        <button className="ie-panel-close" onClick={onClose} title="关闭">
          ✕
        </button>
      </div>
      <div className="ie-panel-body" ref={bodyRef}>
        {messages
          .filter((m) => m.role !== 'system')
          .map((m, i) =>
            m.role === 'user' ? (
              <div key={i} className="ie-msg-user">
                {m.content.length > 300 ? m.content.slice(0, 300) + '…' : m.content}
              </div>
            ) : (
              <div key={i} className="ie-msg-assistant">
                <Markdown text={m.content} />
              </div>
            ),
          )}
        {loading && (
          <div className="ie-loading">
            <span className="ie-spinner" />
            AI 正在思考…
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
      <div className="ie-panel-footer">
        <div className="ie-input-row">
          <textarea
            className="ie-input"
            rows={1}
            placeholder="有什么问题尽管问我"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
          />
          <button className="ie-send" onClick={send} disabled={!input.trim() || loading} title="发送">
            ➤
          </button>
        </div>
      </div>
    </div>
  )
}
