/** Opens the 稍后阅读 page, switching to it if it is already open in some window. */
export async function openSavedPages(): Promise<void> {
  const url = chrome.runtime.getURL('saved/index.html')
  const [open] = await chrome.tabs.query({ url: `${url}*` }).catch(() => [])
  if (open?.id != null) {
    await chrome.tabs.update(open.id, { active: true })
    if (open.windowId != null) await chrome.windows.update(open.windowId, { focused: true })
    return
  }
  await chrome.tabs.create({ url })
}
