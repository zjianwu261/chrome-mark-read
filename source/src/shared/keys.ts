/** Typing goes there: single-key shortcuts stay out. (Pass `e.composedPath()[0]`: the target inside a shadow root.) */
export const isField = (el: EventTarget | null) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
/** H / 1 …, also while a Chinese input method is on (the key is then reported as 'Process'). */
export const keyOf = (e: KeyboardEvent) => e.key.length === 1 ? e.key.toUpperCase() : /^(?:Key|Digit)(.)$/.exec(e.code)?.[1]

/**
 * Runs `act` when `key` is pressed on its own, outside of text fields and with nothing of the selection toolbar open
 * (its buttons have the same kind of keys). On letting go: a field that gets the focus then doesn't get the letter
 * (`atOnce`: right away; an e-book's frames only pass the pressing on).
 */
export function onPlainKey(key: string, act: () => void, atOnce = false): () => void {
  let pressed = false
  const down = (e: KeyboardEvent) => {
    pressed = false
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || keyOf(e) !== key || isField(e.composedPath()[0])) return
    if (document.getElementById('instaexplain-host')?.shadowRoot?.querySelector('.ie-toolbar, .ie-inline')) return
    e.preventDefault()
    if (atOnce) act()
    else pressed = true
  }
  const up = () => { if (pressed) { pressed = false; act() } }
  window.addEventListener('keydown', down)
  window.addEventListener('keyup', up)
  return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up) }
}

/** Runs `act` on Alt + this letter (`shift`: Alt + Shift), wherever the focus is (by its place on the keyboard: a Mac types √ with ⌥V). */
export function onAltKey(key: string, act: () => void, shift = false): () => void {
  const down = (e: KeyboardEvent) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey !== shift || e.repeat || e.code !== 'Key' + key) return
    e.preventDefault()
    act()
  }
  window.addEventListener('keydown', down)
  return () => window.removeEventListener('keydown', down)
}
