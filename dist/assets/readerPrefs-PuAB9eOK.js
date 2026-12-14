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
const WIDTHS = {
  narrow: { label: "窄", max: 640 },
  medium: { label: "中", max: 800 },
  wide: { label: "宽", max: 1e3 },
  full: { label: "全宽", max: "none" }
};
const THEMES = {
  light: { label: "浅色", swatch: "#ffffff" },
  sepia: { label: "米色", swatch: "#f4ecd8" },
  dark: { label: "深色", swatch: "#1e1f22" }
};
const PREFS_KEY = "readerPrefs";
const DEFAULT_PREFS = { theme: "light", font: "sans", size: 17, width: "medium", sidebar: true };
const SIZE = { min: 13, max: 26 };
async function loadPrefs() {
  const d = await chrome.storage.local.get(PREFS_KEY);
  return { ...DEFAULT_PREFS, ...d[PREFS_KEY] ?? {} };
}
function savePrefs(prefs) {
  return chrome.storage.local.set({ [PREFS_KEY]: prefs });
}
function onPrefsChanged(cb) {
  const listener = (changes, area) => {
    if (area === "local" && changes[PREFS_KEY]) cb({ ...DEFAULT_PREFS, ...changes[PREFS_KEY].newValue ?? {} });
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
export {
  DEFAULT_PREFS as D,
  LOCAL_HL_PREFIX as L,
  NOTE_MAX as N,
  SIZE as S,
  THEMES as T,
  WIDTHS as W,
  editHighlights as e,
  getSyncedLinks as g,
  loadPrefs as l,
  onPrefsChanged as o,
  savePrefs as s,
  urlKey as u
};
