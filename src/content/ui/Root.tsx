import { useEffect, useRef, useState } from 'react'
import type { ChatMessage } from '../../shared/types'
import {
  explainPrompt,
  translatePrompt,
  summarizePrompt,
  selectionContextPrompt,
} from '../../prompts'
import { Toolbar, type ToolbarAction } from './Toolbar'
import { FloatingPanel } from './FloatingPanel'

interface ToolbarState {
  x: number
  y: number
  text: string
}

interface PanelState {
  title: string
  messages: ChatMessage[]
}

interface Props {
  /** The shadow host element, used to tell "click inside our UI" from "click outside". */
  host: HTMLElement
}

export function Root({ host }: Props) {
  const [toolbar, setToolbar] = useState<ToolbarState | null>(null)
  const [panel, setPanel] = useState<PanelState | null>(null)
  const selectedTextRef = useRef('')

  useEffect(() => {
    const onMouseUp = (e: MouseEvent) => {
      if (e.composedPath().includes(host)) return
      // Let the selection settle before reading it.
      setTimeout(() => {
        const sel = window.getSelection()
        const text = sel?.toString().trim() ?? ''
        if (!sel || sel.isCollapsed || text.length < 2) {
          setToolbar(null)
          return
        }
        selectedTextRef.current = text
        const rect = sel.getRangeAt(0).getBoundingClientRect()
        setToolbar({
          x: Math.max(8, rect.left + window.scrollX),
          y: rect.bottom + window.scrollY + 8,
          text,
        })
      }, 0)
    }

    const onMouseDown = (e: MouseEvent) => {
      if (!e.composedPath().includes(host)) setToolbar(null)
    }

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setToolbar(null)
        setPanel(null)
      }
    }

    document.addEventListener('mouseup', onMouseUp)
    document.addEventListener('mousedown', onMouseDown)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('mouseup', onMouseUp)
      document.removeEventListener('mousedown', onMouseDown)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [host])

  const onAction = (action: ToolbarAction) => {
    const text = selectedTextRef.current || toolbar?.text || ''
    setToolbar(null)
    if (!text) return
    switch (action) {
      case 'explain':
        setPanel({ title: '解释', messages: [{ role: 'user', content: explainPrompt(text) }] })
        break
      case 'translate':
        setPanel({ title: '翻译', messages: [{ role: 'user', content: translatePrompt(text) }] })
        break
      case 'summary':
        setPanel({ title: '总结', messages: [{ role: 'user', content: summarizePrompt(text) }] })
        break
      case 'ask':
        setPanel({
          title: '问 AI',
          messages: [
            { role: 'system', content: selectionContextPrompt(text) },
            { role: 'assistant', content: `已选中一段内容，想问我什么？\n\n> ${text.length > 200 ? text.slice(0, 200) + '…' : text}` },
          ],
        })
        break
    }
  }

  return (
    <>
      {toolbar && <Toolbar x={toolbar.x} y={toolbar.y} onAction={onAction} />}
      {panel && (
        <FloatingPanel title={panel.title} initialMessages={panel.messages} onClose={() => setPanel(null)} />
      )}
    </>
  )
}
