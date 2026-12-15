async function openSavedPages() {
  const url = chrome.runtime.getURL("saved/index.html");
  const [open] = await chrome.tabs.query({ url: `${url}*` }).catch(() => []);
  if ((open == null ? void 0 : open.id) != null) {
    await chrome.tabs.update(open.id, { active: true });
    if (open.windowId != null) await chrome.windows.update(open.windowId, { focused: true });
    return;
  }
  await chrome.tabs.create({ url });
}
export {
  openSavedPages as o
};
