/**
 * Notice in the top-right corner of the page for saves started by the shortcut / right-click menu:
 * 正在保存… → 已保存 / 已经保存过（没有重复添加） / 保存失败. Own Shadow DOM, so the page's CSS can't touch it.
 */
import type { SaveToastMessage } from '../shared/messages'

const COLORS: Record<SaveToastMessage['state'], { bg: string; fg: string; border: string; icon: string }> = {
  saving: { bg: '#ffffff', fg: '#374151', border: '#e5e7eb', icon: '⏳' },
  saved: { bg: '#ecfdf5', fg: '#047857', border: '#a7f3d0', icon: '✓' },
  existed: { bg: '#eff6ff', fg: '#1d4ed8', border: '#bfdbfe', icon: 'ℹ︎' },
  error: { bg: '#fef2f2', fg: '#b91c1c', border: '#fecaca', icon: '✕' },
}

let host: HTMLDivElement | undefined
let box: HTMLDivElement | undefined
let timer: ReturnType<typeof setTimeout> | undefined

function ensureBox(): HTMLDivElement {
  if (box && host?.isConnected) return box
  host = document.createElement('div')
  host.id = 'markread-save-toast'
  const shadow = host.attachShadow({ mode: 'open' })
  const style = document.createElement('style')
  style.textContent = `
    .t { position: fixed; top: 16px; right: 16px; z-index: 2147483647; max-width: 360px; box-sizing: border-box;
      display: flex; gap: 10px; align-items: flex-start; padding: 10px 12px; border-radius: 10px; border: 1px solid;
      font: 13px/1.5 -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
      box-shadow: 0 6px 24px rgba(0,0,0,.12); transition: opacity .2s, transform .2s; }
    .t.hide { opacity: 0; transform: translateY(-6px); pointer-events: none; }
    .i { font-weight: 700; }
    .m { flex: 1; word-break: break-word; }
    .b { display: flex; gap: 6px; flex-shrink: 0; }
    button { all: unset; cursor: pointer; font-size: 12px; padding: 0 2px; opacity: .8; }
    button:hover { opacity: 1; text-decoration: underline; }
  `
  box = document.createElement('div')
  box.className = 't hide'
  shadow.append(style, box)
  document.documentElement.appendChild(host)
  return box
}

function show(msg: SaveToastMessage) {
  const el = ensureBox()
  const c = COLORS[msg.state]
  Object.assign(el.style, { background: c.bg, color: c.fg, borderColor: c.border })
  el.replaceChildren()
  const icon = Object.assign(document.createElement('span'), { className: 'i', textContent: c.icon })
  const text = Object.assign(document.createElement('span'), { className: 'm', textContent: msg.text })
  const actions = Object.assign(document.createElement('span'), { className: 'b' })
  if (msg.state !== 'saving') {
    if (msg.state !== 'error') {
      const open = Object.assign(document.createElement('button'), { textContent: '查看' })
      open.onclick = () => { void chrome.runtime.sendMessage({ type: 'OPEN_SAVED' }).catch(() => {}); hide() }
      actions.append(open)
    }
    const close = Object.assign(document.createElement('button'), { textContent: '✕', title: '关闭' })
    close.onclick = hide
    actions.append(close)
  }
  el.append(icon, text, actions)
  el.classList.remove('hide')
  clearTimeout(timer)
  if (msg.state !== 'saving') timer = setTimeout(hide, msg.state === 'error' ? 8000 : 5000)
}

function hide() {
  clearTimeout(timer)
  box?.classList.add('hide')
}

export function listenForSaveToasts() {
  chrome.runtime.onMessage.addListener((msg: SaveToastMessage) => {
    if (msg?.type === 'SAVE_TOAST') show(msg)
    return false
  })
}
