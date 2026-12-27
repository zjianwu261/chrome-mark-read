import { Component, StrictMode, type ReactNode } from 'react'
import { createRoot } from 'react-dom/client'
import '../options/index.css'
import './theme.css'
import { SavedPages } from './SavedPages'
import { moveToFront } from '../shared/openSaved'

/** One malformed record must not blank the whole manager page. */
class Guard extends Component<{ children: ReactNode }, { error?: Error }> {
  state: { error?: Error } = {}
  static getDerivedStateFromError(error: Error) { return { error } }
  componentDidCatch(error: Error) { reportError(error) }
  render() {
    if (!this.state.error) return this.props.children
    return (
      <div className="mx-auto max-w-xl p-8 text-sm text-gray-700">
        <h1 className="mb-2 text-base font-semibold">管理页出错了</h1>
        <p className="mb-3 break-words text-red-600">{String(this.state.error.message || this.state.error)}</p>
        <button className="rounded-lg border px-3 py-1.5" onClick={() => location.reload()}>重新加载</button>
      </div>
    )
  }
}

/** Show any error (render, event handler, promise) on the page with its stack, so it can be copied. */
function reportError(err: unknown) {
  const e = err instanceof Error ? err : new Error(String(err))
  let bar = document.getElementById('ie-error-bar')
  if (!bar) {
    bar = document.createElement('div')
    bar.id = 'ie-error-bar'
    bar.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:99999;max-height:45vh;overflow:auto;background:#fef2f2;border-bottom:2px solid #dc2626;padding:10px 14px;font:12px/1.5 ui-monospace,Menlo,monospace;color:#7f1d1d;white-space:pre-wrap'
    const copy = document.createElement('button')
    copy.textContent = '复制错误信息'
    copy.style.cssText = 'float:right;margin-left:8px;padding:2px 8px;border:1px solid #dc2626;border-radius:6px;background:#fff;color:#dc2626;font:12px sans-serif'
    copy.onclick = () => void navigator.clipboard.writeText(bar!.dataset.text ?? '')
    bar.appendChild(copy)
    document.body.appendChild(bar)
  }
  const text = `MarkRead ${chrome.runtime.getManifest().version} 管理页错误\n${e.name}: ${e.message}\n${e.stack ?? ''}`
  bar.dataset.text = ((bar.dataset.text ? bar.dataset.text + '\n\n' : '') + text)
  const pre = document.createElement('div')
  pre.textContent = text
  bar.appendChild(pre)
}
window.addEventListener('error', (ev) => reportError(ev.error ?? ev.message))
window.addEventListener('unhandledrejection', (ev) => reportError(ev.reason))

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Guard><SavedPages /></Guard>
  </StrictMode>,
)

// Opened some other way (a bookmark, the address): to the far left as well. A reload leaves the tab where it was put.
if ((performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined)?.type === 'navigate') {
  void chrome.tabs.getCurrent().then((tab) => { if (tab?.id != null && tab.index > 0) void moveToFront(tab.id) })
}
