import { S as SAVED_PAGES_KEY, g as getArticle, d as deleteArticle } from "./markdownCss-DpfKa_Aj.js";
import { j as jsxRuntimeExports } from "./index-Zg-FVpX6.js";
const LOCAL_HL_PREFIX = "web-highlights:";
const SYNC_LINK_PREFIX = "sv:";
function pushExplain(list, entry) {
  const out = list ?? [];
  if (!out.some((e) => e.action === entry.action && e.text.trim() === entry.text.trim())) out.push(entry);
  return out;
}
function dropExplain(list, match) {
  if (!list) return void 0;
  const i = typeof match === "number" ? match : list.findIndex((e) => e.action === match.action && e.text.trim() === match.text.trim());
  if (i >= 0) list.splice(i, 1);
  return list.length ? list : void 0;
}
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
const PAGES_REV_KEY = "pagesRev";
async function listPages() {
  const stored = (await chrome.storage.local.get(SAVED_PAGES_KEY))[SAVED_PAGES_KEY];
  return Array.isArray(stored) ? stored.map(normalizePage).filter((p) => !!p) : [];
}
function normalizePage(p) {
  if (!p || typeof p !== "object") return;
  const r = p;
  const url = typeof r.url === "string" ? r.url : "";
  if (!r.id && !url) return;
  return {
    ...r,
    id: typeof r.id === "string" && r.id ? r.id : "legacy:" + url,
    url,
    title: typeof r.title === "string" && r.title ? r.title : url || "未命名",
    siteName: typeof r.siteName === "string" ? r.siteName : "",
    savedAt: typeof r.savedAt === "string" ? r.savedAt : "",
    size: Number(r.size) || 0
  };
}
function editPages(change) {
  const run = async () => {
    const list = await listPages();
    const next = change(list) ?? list;
    await chrome.storage.local.set({ [SAVED_PAGES_KEY]: next, [PAGES_REV_KEY]: Date.now() });
  };
  return navigator.locks ? navigator.locks.request("instaexplain-pages", run) : run();
}
async function migratePages() {
  const flags = await chrome.storage.local.get("svMigrated");
  const links = flags.svMigrated ? [] : await getSyncedLinks().catch(() => []);
  const legacyIds = /* @__PURE__ */ new Set();
  for (const p of await listPages()) if (p.location || p.filename || p.updatedAt == null) legacyIds.add(p.id);
  const hasArticle = /* @__PURE__ */ new Map();
  for (const id of legacyIds) hasArticle.set(id, !!await getArticle(id).catch(() => void 0));
  const stubIds = await Promise.all(links.map(async (l) => "sv:" + await urlKey(l.u)));
  if (!legacyIds.size && !links.length && flags.svMigrated) return;
  await editPages((list) => {
    const out = list.map((p) => {
      if (!legacyIds.has(p.id)) return p;
      const { location, downloadId, dirFile, filename, ...rest } = p;
      return hasArticle.get(p.id) ? { ...rest, pending: true, updatedAt: Date.now() } : { ...rest, updatedAt: Date.parse(p.savedAt) || Date.now() };
    });
    links.forEach((l, i) => {
      if (out.some((p) => p.url === l.u)) return;
      out.push({ id: stubIds[i], title: l.t, url: l.u, siteName: "", savedAt: l.at, size: 0, updatedAt: Date.parse(l.at) || Date.now() });
    });
    return out;
  });
  await chrome.storage.local.set({ svMigrated: true });
  await dedupePages();
}
const dedupable = (p) => !p.deleted && !!p.url && p.kind !== "pdf" && !p.id.startsWith("sv:");
async function dedupePages() {
  const dropped = [];
  await editPages((list) => {
    var _a;
    const groups = /* @__PURE__ */ new Map();
    for (const p of list) if (dedupable(p)) {
      const k = normalizeUrl(p.url);
      groups.set(k, [...groups.get(k) ?? [], p]);
    }
    const keepPatch = /* @__PURE__ */ new Map();
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      group.sort((a, b) => a.savedAt.localeCompare(b.savedAt) || a.id.localeCompare(b.id));
      const [keep, ...rest] = group;
      const folder = keep.folder || ((_a = rest.find((p) => p.folder)) == null ? void 0 : _a.folder);
      if (folder !== keep.folder) keepPatch.set(keep.id, { folder, updatedAt: Date.now() });
      dropped.push(...rest.map((p) => p.id));
    }
    if (!dropped.length) return;
    const gone = new Set(dropped);
    return list.map((p) => gone.has(p.id) ? { ...p, deleted: true, pending: false, updatedAt: Date.now() } : keepPatch.has(p.id) ? { ...p, ...keepPatch.get(p.id) } : p);
  });
  for (const id of dropped) await deleteArticle(id).catch(() => {
  });
  return dropped.length;
}
const TRACKING = /^(utm_\w+|ref|ref_src|ref_url|fbclid|gclid|mc_cid|mc_eid|si|spm|share_source|share_medium|from|igshid)$/i;
function normalizeUrl(raw) {
  try {
    const u = new URL(raw);
    u.hash = "";
    let host = u.hostname.toLowerCase().replace(/^(www|mobile|m)\./, "");
    if (host === "twitter.com") host = "x.com";
    const isX = host === "x.com";
    const params = [...u.searchParams].filter(([k]) => !TRACKING.test(k) && !(isX && /^(s|t)$/.test(k)));
    params.sort(([a], [b]) => a.localeCompare(b));
    const q = new URLSearchParams(params).toString();
    const path = u.pathname.replace(/\/+$/, "") || "/";
    return `${u.protocol}//${host}${u.port ? ":" + u.port : ""}${path}${q ? "?" + q : ""}`;
  } catch {
    return raw.split("#")[0].trim();
  }
}
const READ_POS_PREFIX = "readPos:";
const posKey = (savedId, url) => savedId ? `${READ_POS_PREFIX}saved:${savedId}` : url ? `${READ_POS_PREFIX}url:${normalizeUrl(url)}` : "";
const READ_DONE = 0.98;
const FOLDERS_KEY = "pageFolders";
const FOLDER_MAX = 40;
const cleanFolderName = (name) => name.replace(/\s+/g, " ").trim().slice(0, FOLDER_MAX);
async function getFolders() {
  const v = (await chrome.storage.sync.get(FOLDERS_KEY))[FOLDERS_KEY];
  return Array.isArray(v) ? v.filter((x) => typeof x === "string" && !!x) : [];
}
async function setFolders(list) {
  await chrome.storage.sync.set({ [FOLDERS_KEY]: [...new Set(list)] });
}
async function createFolder(name) {
  const n = cleanFolderName(name);
  if (!n) return;
  const list = await getFolders();
  if (!list.includes(n)) await setFolders([...list, n]);
  return n;
}
async function moveToFolder(ids, folder) {
  const set = new Set(ids);
  if (folder) await createFolder(folder);
  await editPages((list) => list.map((p) => set.has(p.id) && (p.folder || void 0) !== folder ? { ...p, folder, updatedAt: Date.now() } : p));
}
async function renameFolder(from, to) {
  const n = cleanFolderName(to);
  if (!n || n === from) return;
  const list = await getFolders();
  await setFolders(list.includes(n) ? list.filter((f) => f !== from) : list.map((f) => f === from ? n : f));
  await editPages((pages) => pages.map((p) => p.folder === from ? { ...p, folder: n, updatedAt: Date.now() } : p));
  return n;
}
async function deleteFolder(name) {
  await setFolders((await getFolders()).filter((f) => f !== name));
  await editPages((pages) => pages.map((p) => p.folder === name ? { ...p, folder: void 0, updatedAt: Date.now() } : p));
}
async function setArchived(ids, archived) {
  const set = new Set(ids);
  await editPages((list) => list.map((p) => set.has(p.id) && !!p.archived !== archived ? { ...p, archived: archived || void 0, updatedAt: Date.now() } : p));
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
  FOLDER_MAX as F,
  LOCAL_HL_PREFIX as L,
  NOTE_MAX as N,
  READ_DONE as R,
  SIZE as S,
  THEMES as T,
  WIDTHS as W,
  posKey as a,
  ResizeHandle as b,
  NOTES_WIDTH as c,
  dropExplain as d,
  editHighlights as e,
  savePrefs as f,
  listPages as g,
  deleteFolder as h,
  createFolder as i,
  migratePages as j,
  getFolders as k,
  loadPrefs as l,
  moveToFolder as m,
  normalizeUrl as n,
  onPrefsChanged as o,
  pushExplain as p,
  READ_POS_PREFIX as q,
  renameFolder as r,
  setArchived as s,
  editPages as t
};
