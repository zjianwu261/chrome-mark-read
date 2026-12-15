import { createRoot } from 'react-dom/client'
import { InlineExplanation } from '../content/ui/InlineExplanation'
import { SHADOW_CSS } from '../content/styles'
import { DEFAULT_ACTIONS } from '../prompts'
import { recordHistory } from '../shared/history'
import { getSettings } from '../shared/storage'

const root = createRoot(document.getElementById('root')!)
const key = location.hash.slice(1)

async function openExplanation() {
  const [data, settings] = await Promise.all([chrome.storage.session.get(key), getSettings()])
  await chrome.storage.session.remove(key)
  const text = data[key]
  if (!text) {
    root.render('未获取到选中文字，请重新选择可复制的文字，再右键解释。')
    return
  }
  const action = settings.actions.find((item) => item.id === 'explain')
    ?? DEFAULT_ACTIONS.find((item) => item.id === 'explain')!
  root.render(<>
    <style>{SHADOW_CSS + `
      #root .ie-inline { position: fixed; inset: 0 !important; width: 100% !important;
        max-width: none; height: 100% !important; border: 0; border-radius: 0; }
      #root .ie-inline-body { flex: 1; max-height: none; min-height: 0; }
      #root .ie-resize-handle, #root .ie-inline:before { display: none; }
    `}</style>
    <InlineExplanation highlight={{ id: 0, range: document.createRange(), text, context: '', action: { ...action, mode: 'run', kind: undefined } }}
      onClose={() => window.close()}
      autoSave={false}
      source={{ url: '', title: '' }}
      onSave={async (entry) => {
        // No page here to highlight: the answer goes to the lookup history (even when auto-save is off).
        recordHistory({ kind: 'ai', action: entry.action, text, answer: entry.text, url: '', title: '' }, true)
      }} />
  </>)
}

openExplanation().catch((error) => root.render(`打开解释失败：${String(error)}`))
