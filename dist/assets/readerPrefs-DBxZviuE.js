import { g as getArticle, p as putArticle } from "./markdownCss-DpfKa_Aj.js";
import { j as jsxRuntimeExports } from "./index-Zg-FVpX6.js";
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
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const textLength = (html) => html.replace(/<[^>]*>/g, "").replace(/\s+/g, "").length;
const MIN_TEXT = 300;
const remoteKey = (url) => `url:${url}`;
function waitComplete(tabId, timeout) {
  return new Promise((resolve) => {
    const done = () => {
      chrome.tabs.onUpdated.removeListener(listener);
      clearTimeout(timer);
      resolve();
    };
    const listener = (id, change) => {
      if (id === tabId && change.status === "complete") done();
    };
    const timer = setTimeout(done, timeout);
    chrome.tabs.onUpdated.addListener(listener);
    void chrome.tabs.get(tabId).then((t) => {
      if (t.status === "complete") done();
    }, done);
  });
}
async function fetchRemoteArticle(url, titleHint) {
  const cached = await getArticle(remoteKey(url)).catch(() => void 0);
  if (cached) return cached;
  const tab = await chrome.tabs.create({ url, active: false });
  try {
    if (tab.id == null) throw new Error("无法打开原网页。");
    await waitComplete(tab.id, 3e4);
    await sleep(1500);
    const started = Date.now();
    let best;
    let lastError = "";
    for (; ; ) {
      try {
        const res = await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_ARTICLE" }, { frameId: 0 });
        if ((res == null ? void 0 : res.ok) && res.content) {
          if (!best || textLength(res.content) > textLength(best.content ?? "")) best = res;
          if (textLength(res.content) >= MIN_TEXT) break;
        } else lastError = (res == null ? void 0 : res.error) ?? "";
      } catch (e) {
        lastError = e instanceof Error ? e.message : String(e);
      }
      if (Date.now() - started > 8e3) break;
      await sleep(1500);
    }
    if (!(best == null ? void 0 : best.content) || textLength(best.content) < 20) {
      const unreachable = !lastError || /Receiving end|Could not establish|Cannot access|connection/i.test(lastError);
      throw new Error(unreachable ? "无法读取原网页（页面没有加载成功，或浏览器不允许扩展访问它）。" : lastError);
    }
    const article = {
      id: remoteKey(url),
      title: best.title || titleHint || url,
      url,
      siteName: best.siteName || new URL(url).hostname,
      byline: best.byline || "",
      content: best.content,
      savedAt: (/* @__PURE__ */ new Date()).toISOString()
    };
    await putArticle(article).catch(() => {
    });
    return article;
  } finally {
    if (tab.id != null) void chrome.tabs.remove(tab.id).catch(() => {
    });
  }
}
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, Math.round(v)));
function ResizeHandle({ width, min, max, defaultWidth, edge, onChange, onCommit, style }) {
  const onPointerDown = (e) => {
    if (e.button !== 0) return;
    e.preventDefault();
    const el = e.currentTarget;
    el.setPointerCapture(e.pointerId);
    const startX = e.clientX;
    const startW = width;
    let last = width;
    const frames = [...document.querySelectorAll("iframe")];
    frames.forEach((f) => {
      f.style.pointerEvents = "none";
    });
    const prevCursor = document.body.style.cursor;
    const prevSelect = document.body.style.userSelect;
    document.body.style.cursor = "col-resize";
    document.body.style.userSelect = "none";
    const move = (ev) => {
      const dx = ev.clientX - startX;
      last = clamp(startW + (edge === "right" ? dx : -dx), min, max);
      onChange(last);
    };
    const up = () => {
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", up);
      frames.forEach((f) => {
        f.style.pointerEvents = "";
      });
      document.body.style.cursor = prevCursor;
      document.body.style.userSelect = prevSelect;
      onCommit(last);
    };
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", up);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx(
    "div",
    {
      role: "separator",
      "aria-orientation": "vertical",
      title: "拖动调整宽度，双击恢复默认",
      onPointerDown,
      onDoubleClick: () => {
        onChange(defaultWidth);
        onCommit(defaultWidth);
      },
      className: "group absolute top-0 z-30 h-full w-2 cursor-col-resize",
      style: { [edge === "right" ? "right" : "left"]: -4, ...style },
      children: /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mx-auto h-full w-0.5 bg-transparent transition-colors group-hover:bg-[#2563EB]/60" })
    }
  );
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
const DEFAULT_PREFS = { theme: "light", font: "sans", size: 17, width: "medium", sidebar: true, notesWidth: 360 };
const NOTES_WIDTH = { min: 240, max: 640 };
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
  ResizeHandle as R,
  SIZE as S,
  THEMES as T,
  WIDTHS as W,
  NOTES_WIDTH as a,
  editHighlights as e,
  fetchRemoteArticle as f,
  getSyncedLinks as g,
  loadPrefs as l,
  onPrefsChanged as o,
  savePrefs as s,
  urlKey as u
};
