import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import { Settings } from './Settings'

/** A render error must show up as a message, never as a blank settings window. */
class Guard extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto max-w-xl p-8 text-sm text-gray-700">
        <h1 className="mb-2 text-base font-semibold">设置页出错了</h1>
        <pre className="mb-3 whitespace-pre-wrap break-words text-xs text-red-600">{String(this.state.error.stack || this.state.error.message || this.state.error)}</pre>
        <button className="rounded-lg border px-3 py-1.5" onClick={() => location.reload()}>重新加载</button>
      </div>
    )
  }
}

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard><Settings /></Guard>
  </StrictMode>,
)
