/** To the far left of its window (after the pinned tabs, which Chrome keeps in front). */
export const moveToFront = (tabId: number) => chrome.tabs.move(tabId, { index: 0 }).then(() => undefined, () => undefined)

/** Opens the 稍后阅读 page as the leftmost tab, or switches to it (and moves it there) if it is already open in some window. */
export async function openSavedPages(): Promise<void> {
  const url = chrome.runtime.getURL('saved/index.html')
  const [open] = await chrome.tabs.query({ url: `${url}*` }).catch(() => [])
  if (open?.id != null) {
    await moveToFront(open.id)
    await chrome.tabs.update(open.id, { active: true })
    if (open.windowId != null) await chrome.windows.update(open.windowId, { focused: true })
    return
  }
  await chrome.tabs.create({ url, index: 0 })
}
