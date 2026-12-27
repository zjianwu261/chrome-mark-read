const moveToFront = (tabId) => chrome.tabs.move(tabId, { index: 0 }).then(() => void 0, () => void 0);
async function openSavedPages() {
  const url = chrome.runtime.getURL("saved/index.html");
  const [open] = await chrome.tabs.query({ url: `${url}*` }).catch(() => []);
  if (open?.id != null) {
    await moveToFront(open.id);
    await chrome.tabs.update(open.id, { active: true });
    if (open.windowId != null) await chrome.windows.update(open.windowId, { focused: true });
    return;
  }
  await chrome.tabs.create({ url, index: 0 });
}
export {
  moveToFront as m,
  openSavedPages as o
};
