// Only replace top-level navigations which Chrome would display as a PDF.
// Do not replay POST requests or interfere with attachment downloads.
const inlinePdf = new Map<number, string>()
chrome.webRequest.onHeadersReceived.addListener((request) => {
  const header = (name: string) => request.responseHeaders
    ?.find((item) => item.name.toLowerCase() === name)?.value ?? ''
  if (request.method === 'GET' && request.statusCode >= 200 && request.statusCode < 300
    && /^application\/pdf(?:\s*;|$)/i.test(header('content-type').trim())
    && !/^attachment/i.test(header('content-disposition').trim())) {
    inlinePdf.set(request.tabId, request.url)
  } else {
    inlinePdf.delete(request.tabId)
  }
}, { urls: ['https://*/*', 'http://*/*'], types: ['main_frame'] }, ['responseHeaders'])

chrome.tabs.onRemoved.addListener((id) => inlinePdf.delete(id))

chrome.webNavigation.onCommitted.addListener(async ({ tabId, frameId, url }) => {
  if (frameId !== 0) return
  const observed = inlinePdf.get(tabId)
  inlinePdf.delete(tabId)
  const source = new URL(url)
  const hash = new URLSearchParams(source.hash.slice(1))
  if (hash.has('insta-native')) return
  if (source.protocol === 'file:') {
    if (!/\.pdf$/i.test(source.pathname) || !await chrome.extension.isAllowedFileSchemeAccess()) return
  } else if (url.split('#')[0] !== observed?.split('#')[0]) return

  const tab = await chrome.tabs.get(tabId)
  if ((tab.pendingUrl || tab.url) !== url) return
  await chrome.tabs.update(tabId, { url: chrome.runtime.getURL('pdf/index.html#' + encodeURIComponent(url)) })
}, { url: [{ schemes: ['file', 'http', 'https'] }] })
