const KEY = 'settingsWindowId'

/** Settings open in a small popup window (not a tab); a second request focuses the open one. */
export async function openSettingsWindow(): Promise<void> {
  const { [KEY]: id } = await chrome.storage.session.get(KEY)
  if (typeof id === 'number') {
    try {
      await chrome.windows.update(id, { focused: true })
      return
    } catch { /* closed meanwhile */ }
  }
  const w = await chrome.windows.create({ url: chrome.runtime.getURL('options/index.html'), type: 'popup', width: 660, height: 860, focused: true })
  await chrome.storage.session.set({ [KEY]: w.id })
}
