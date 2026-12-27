/** Typing goes there: single-key shortcuts stay out. (Pass `e.composedPath()[0]`: the target inside a shadow root.) */
export const isField = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
/** H / 1 …, also while a Chinese input method is on (the key is then reported as 'Process'). */
export const keyOf = (e: KeyboardEvent) => e.key.length === 1 ? e.key.toUpperCase() : /^(?:Key|Digit)(.)$/.exec(e.code)?.[1]

/**
 * Runs `act` when `key` is pressed on its own, outside of text fields and with nothing of the selection toolbar open
 * (its buttons have the same kind of keys). On letting go: a field that gets the focus then doesn't get the letter.
 */
export function onPlainKey(key: string, act: () => void): () => void {
  let pressed = false
  const down = (e: KeyboardEvent) => {
    pressed = false
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || keyOf(e) !== key || isField(e.composedPath()[0])) return
    if (document.getElementById('instaexplain-host')?.shadowRoot?.querySelector('.ie-toolbar, .ie-inline')) return
    e.preventDefault()
    pressed = true
  }
  const up = () => { if (pressed) { pressed = false; act() } }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
}
