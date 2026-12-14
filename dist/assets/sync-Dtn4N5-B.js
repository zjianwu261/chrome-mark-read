const LOCAL_HL_PREFIX = "web-highlights:";
const SYNC_LINK_PREFIX = "sv:";
const NOTE_MAX = 1e3;
const TOMBSTONES_KEY = "hl-tombstones";
function editHighlights(url, change) {
  const key = LOCAL_HL_PREFIX + url;
  const body = (m) => {
    const { updatedAt: _u, ...rest } = m;
    return JSON.stringify(rest);
  };
  const run = async () => {
    const before = (await chrome.storage.local.get(key))[key] ?? {};
    const saved = JSON.parse(JSON.stringify(before));
    change(saved);
    const now = Date.now();
    for (const [id, m] of Object.entries(saved)) {
      if (!before[id] || body(before[id]) !== body(m)) m.updatedAt = now;
    }
    const gone = Object.keys(before).filter((id) => !(id in saved));
    if (gone.length) {
      const tomb = (await chrome.storage.local.get(TOMBSTONES_KEY))[TOMBSTONES_KEY] ?? {};
      tomb[url] ?? (tomb[url] = {});
      for (const id of gone) tomb[url][id] = now;
      await chrome.storage.local.set({ [TOMBSTONES_KEY]: tomb });
    }
    if (Object.keys(saved).length) await chrome.storage.local.set({ [key]: saved });
    else await chrome.storage.local.remove(key);
  };
  return navigator.locks ? navigator.locks.request(key, run) : run();
}
async function urlKey(url) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url));
  return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function getSyncedLinks() {
  const all = await chrome.storage.sync.get(null);
  return Object.entries(all).filter(([k]) => k.startsWith(SYNC_LINK_PREFIX)).map(([, v]) => v);
}
export {
  LOCAL_HL_PREFIX as L,
  NOTE_MAX as N,
  editHighlights as e,
  getSyncedLinks as g,
  urlKey as u
};
