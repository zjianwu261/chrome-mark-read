/**
 * On-screen touch log for debugging selection on devices we can't attach a debugger to (e-ink readers).
 * Switched on in the phone app's Aa panel (水墨屏模式 → 触摸日志); off by default and costs nothing then.
 */
const KEY = 'mr-touchlog'
export const touchLogOn = () => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
export function setTouchLog(on: boolean) {
  localStorage.setItem(KEY, on ? '1' : '0')
  if (!on) document.getElementById('mr-touchlog')?.remove()
  else tlog('触摸日志已打开')
}
const lines: string[] = []
/** Live line for the stream of moves / selection updates, so the key events above stay readable. */
let status = ''
let moves = 0
export function tlog(msg: string) {
  if (!touchLogOn()) return
  if (msg.startsWith('move')) { moves++; status = `move ×${moves}${msg.slice(4)}${status.includes('｜') ? '｜' + status.split('｜')[1] : ''}`; render(); return }
  if (msg.includes('选区')) { status = `${status.split('｜')[0]}｜${msg}`; render(); return }
  if (moves || status) { lines.push(status); moves = 0; status = '' }
  lines.push(`${new Date().toISOString().slice(17, 22)} ${msg}`)
  while (lines.length > 12) lines.shift()
  render()
}
function render() {
  let el = document.getElementById('mr-touchlog')
  if (!el) {
    el = document.createElement('pre')
    el.id = 'mr-touchlog'
    el.style.cssText = 'position:fixed;left:4px;right:4px;top:calc(env(safe-area-inset-top) + 48px);z-index:99;margin:0;padding:6px 8px;background:#fff;color:#000;border:1px solid #000;font:11px/1.35 monospace;white-space:pre-wrap;pointer-events:none;max-height:40vh;overflow:hidden'
    document.body.appendChild(el)
  }
  el.textContent = [...lines, status].filter(Boolean).join('\n')
}
