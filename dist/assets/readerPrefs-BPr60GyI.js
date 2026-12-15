import { n as normalizeUrl, a as editPages } from "./pages-De23nAbz.js";
import { j as jsxRuntimeExports } from "./index-Zg-FVpX6.js";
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
  NOTES_WIDTH as N,
  READ_DONE as R,
  SIZE as S,
  THEMES as T,
  WIDTHS as W,
  ResizeHandle as a,
  savePrefs as b,
  createFolder as c,
  deleteFolder as d,
  READ_POS_PREFIX as e,
  getFolders as g,
  loadPrefs as l,
  moveToFolder as m,
  onPrefsChanged as o,
  posKey as p,
  renameFolder as r,
  setArchived as s
};
