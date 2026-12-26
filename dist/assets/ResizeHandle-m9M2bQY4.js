import { n as normalizeUrl, e as editPages } from "./pages-Dmezn2Po.js";
import { j as jsxRuntimeExports } from "./idb-DmL6rQjH.js";
const READ_POS_PREFIX = "readPos:";
const posKey = (savedId, url) => savedId ? `${READ_POS_PREFIX}saved:${savedId}` : url ? `${READ_POS_PREFIX}url:${normalizeUrl(url)}` : "";
const READ_DONE = 0.98;
const isDone = (p, ratio = 0) => p.done ?? ratio >= READ_DONE;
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
async function askAndDelete(p) {
  if (!confirm(`删除「${p.title}」？Google Drive 上的文件也会移到回收站，其他设备上同样消失。`)) return false;
  const res = await chrome.runtime.sendMessage({ type: "PAGE_DELETE", id: p.id }).catch((e) => ({ ok: false, error: String(e) }));
  if (!res?.ok) alert(`没能删除：${res?.error ?? "后台没有响应"}`);
  return !!res?.ok;
}
const STARRED = 5;
const isStarred = (p) => p.rating === STARRED;
function StarIcon({ on, size = 14 }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsx("svg", { width: size, height: size, viewBox: "0 0 20 20", "aria-hidden": true, children: /* @__PURE__ */ jsxRuntimeExports.jsx(
    "path",
    {
      d: "M10 1.8l2.5 5.3 5.8.7-4.3 4 1.1 5.7L10 14.7 4.9 17.5 6 11.8 1.7 7.8l5.8-.7z",
      fill: on ? "#F59E0B" : "none",
      stroke: on ? "#F59E0B" : "currentColor",
      strokeWidth: "1.5",
      strokeLinejoin: "round"
    }
  ) });
}
function StarButton({ on, onChange, size = 14, label = false, className = "", style }) {
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "button",
    {
      type: "button",
      "aria-pressed": on,
      "aria-label": "星标",
      title: on ? "取消星标" : "加星标：想反复读的，离开 Inbox，在「★ 星标」里找",
      style,
      className: `inline-flex items-center gap-1 ${className}`,
      onClick: (e) => {
        e.stopPropagation();
        onChange(!on);
      },
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(StarIcon, { on, size }),
        label && (on ? "已加星" : "星标")
      ]
    }
  );
}
async function setArchived(ids, archived) {
  const set = new Set(ids);
  await editPages((list) => list.map((p) => set.has(p.id) && !!p.archived !== archived ? { ...p, archived: archived || void 0, updatedAt: Date.now() } : p));
}
const REFETCH_EDITED = "这篇的正文你编辑过。重新抓取会用原网页的内容覆盖，你的改动会丢掉。继续？";
async function setDone(ids, done) {
  const set = new Set(ids);
  await editPages((list) => list.map((p) => set.has(p.id) && p.done !== done ? { ...p, done, updatedAt: Date.now() } : p));
}
async function toInbox(id) {
  await editPages((list) => list.map((p) => p.id === id && (p.archived || p.done !== false || isStarred(p)) ? { ...p, archived: void 0, done: false, ...isStarred(p) ? { rating: void 0 } : {}, updatedAt: Date.now() } : p));
}
async function setStarred(id, on) {
  await editPages((list) => list.map((p) => p.id === id && isStarred(p) !== on ? { ...p, rating: on ? STARRED : void 0, updatedAt: Date.now() } : p));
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
export {
  DEFAULT_PREFS as D,
  NOTES_WIDTH as N,
  ResizeHandle as R,
  StarButton as S,
  THEMES as T,
  WIDTHS as W,
  setDone as a,
  askAndDelete as b,
  setArchived as c,
  savePrefs as d,
  READ_DONE as e,
  isDone as f,
  REFETCH_EDITED as g,
  SIZE as h,
  isStarred as i,
  StarIcon as j,
  READ_POS_PREFIX as k,
  loadPrefs as l,
  onPrefsChanged as o,
  posKey as p,
  setStarred as s,
  toInbox as t
};
