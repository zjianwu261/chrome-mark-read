import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../shared/types'
import { sendAiChat, extractPage } from '../shared/messages'
import { summarizePagePrompt, pageContextPrompt } from '../prompts'
import { Markdown } from '../shared/Markdown'
import { MARKDOWN_CSS } from '../shared/markdownCss'

/** Message shown in the UI; `display` is a short label for long prompt payloads. */
interface UiMessage extends ChatMessage {
  display?: string
}

async function getActiveTabId(): Promise<number> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
  if (tab?.id == null) throw new Error('找不到当前标签页')
  return tab.id
}

export function Sidebar() {
  const [messages, setMessages] = useState<UiMessage[]>([])
  const [input, setInput] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [withContext, setWithContext] = useState(true)
  const bodyRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const el = bodyRef.current
    if (el) el.scrollTop = el.scrollHeight
  }, [messages, loading, error])

  const ask = async (history: ChatMessage[], ui: UiMessage[]) => {
    setMessages(ui)
    setLoading(true)
    setError(null)
    try {
      const res = await sendAiChat(history)
      if (res.ok && res.text) {
        setMessages([...ui, { role: 'assistant', content: res.text }])
      } else {
        setError(res.error || '请求失败，请稍后再试。')
      }
    } catch {
      setError('无法连接到扩展后台，请尝试重新打开侧边栏。')
    } finally {
      setLoading(false)
    }
  }

  const summarizePage = async () => {
    if (loading) return
    setLoading(true)
    setError(null)
    try {
      const tabId = await getActiveTabId()
      const page = await extractPage(tabId)
      if (!page.ok || !page.text) {
        setError(page.error || '未能提取页面内容。')
        return
      }
      const userMsg: UiMessage = {
        role: 'user',
        content: summarizePagePrompt(page.title ?? '', page.url ?? '', page.text),
        display: `总结当前网页：《${page.title ?? '未命名'}》`,
      }
      await ask([userMsg], [userMsg])
    } catch {
      setError('无法访问当前页面（浏览器内置页面不支持），请在普通网页中使用。')
    } finally {
      setLoading(false)
    }
  }

  const send = async () => {
    const text = input.trim()
    if (!text || loading) return
    setInput('')

    const history: ChatMessage[] = messages.map(({ role, content }) => ({ role, content }))
    const userMsg: UiMessage = { role: 'user', content: text }

    if (withContext) {
      try {
        const tabId = await getActiveTabId()
        const page = await extractPage(tabId)
        if (page.ok && page.text) {
          history.unshift({
            role: 'system',
            content: pageContextPrompt(page.title ?? '', page.url ?? '', page.text),
          })
        }
      } catch {
        // Page not accessible (e.g. chrome://) — ask without context.
      }
    }
    await ask([...history, userMsg], [...messages, userMsg])
  }

  const needsKey = error != null && /API Key|设置页/.test(error)

  return (
    <div className="flex h-full flex-col bg-white text-[#111827]">
      <style>{MARKDOWN_CSS}</style>

      {/* header */}
      <div className="flex items-center gap-2 border-b border-gray-100 px-4 py-3">
        <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[#2563EB] text-xs font-bold text-white">
          I
        </span>
        <span className="flex-1 text-sm font-semibold">InstaExplain</span>
        <button
          onClick={() => chrome.runtime.openOptionsPage()}
          className="rounded-md px-2 py-1 text-xs text-gray-500 hover:bg-gray-100"
        >
          设置
        </button>
      </div>

      {/* quick actions */}
      <div className="border-b border-gray-100 px-4 py-3">
        <button
          onClick={summarizePage}
          disabled={loading}
          className="w-full rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:bg-[#C7D4F5]"
        >
          ✨ 总结当前网页
        </button>
      </div>

      {/* messages */}
      <div ref={bodyRef} className="flex-1 overflow-y-auto px-4 py-3">
        {messages.length === 0 && !loading && !error && (
          <div className="mt-10 text-center text-[13px] leading-relaxed text-gray-400">
            <p>点击「总结当前网页」一键读懂本页</p>
            <p className="mt-1">或者在下面直接提问</p>
            <p className="mt-4 text-xs">也可以在网页里划词，使用 解释 / 翻译 / 总结</p>
          </div>
        )}
        {messages.map((m, i) =>
          m.role === 'user' ? (
            <div key={i} className="mb-3 flex justify-end">
              <div className="max-w-[85%] rounded-xl rounded-br-sm bg-[#EFF4FE] px-3 py-2 text-[13px] leading-relaxed">
                {m.display ?? m.content}
              </div>
            </div>
          ) : m.role === 'assistant' ? (
            <div key={i} className="mb-3 rounded-xl rounded-bl-sm border border-gray-100 bg-[#FAFBFC] px-3 py-2">
              <Markdown text={m.content} />
            </div>
          ) : null,
        )}
        {loading && (
          <div className="flex items-center gap-2 py-2 text-[13px] text-gray-500">
            <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#DDE5F5] border-t-[#2563EB]" />
            AI 正在思考…
          </div>
        )}
        {error && (
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-[13px] leading-relaxed text-red-700">
            {error}
            {needsKey && (
              <>
                {' '}
                <button
                  className="text-[#2563EB] underline"
                  onClick={() => chrome.runtime.openOptionsPage()}
                >
                  去设置
                </button>
              </>
            )}
          </div>
        )}
      </div>

      {/* input */}
      <div className="border-t border-gray-100 px-4 py-3">
        <label className="mb-2 flex cursor-pointer items-center gap-1.5 text-xs text-gray-500">
          <input
            type="checkbox"
            checked={withContext}
            onChange={(e) => setWithContext(e.target.checked)}
            className="accent-[#2563EB]"
          />
          提问时附带当前网页内容
        </label>
        <div className="flex items-end gap-2">
          <textarea
            rows={1}
            value={input}
            onChange={(e) => setInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey) {
                e.preventDefault()
                send()
              }
            }}
            placeholder="有什么问题尽管问我"
            className="max-h-24 flex-1 resize-none rounded-2xl border border-gray-200 bg-gray-50 px-3.5 py-2 text-[13px] leading-relaxed outline-none focus:border-[#2563EB] focus:bg-white"
          />
          <button
            onClick={send}
            disabled={!input.trim() || loading}
            className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-[#2563EB] text-sm text-white disabled:bg-[#C7D4F5]"
            title="发送"
          >
            ➤
          </button>
        </div>
      </div>
    </div>
  )
}
