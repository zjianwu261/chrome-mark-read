import { e as editPages, n as normalizeUrl, i as isDocEntry } from "./pages-BNgM8NTI.js";
import { j as jsxRuntimeExports, r as reactExports } from "./idb-CnXp8Jd6.js";
const isField = (el) => el instanceof HTMLElement && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName));
const keyOf = (e) => e.key.length === 1 ? e.key.toUpperCase() : /^(?:Key|Digit)(.)$/.exec(e.code)?.[1];
function onPlainKey(key, act, atOnce = false) {
  let pressed = false;
  const down = (e) => {
    pressed = false;
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey || e.repeat || keyOf(e) !== key || isField(e.composedPath()[0])) return;
    if (document.getElementById("instaexplain-host")?.shadowRoot?.querySelector(".ie-toolbar, .ie-inline")) return;
    e.preventDefault();
    if (atOnce) act();
    else pressed = true;
  };
  const up = () => {
    if (pressed) {
      pressed = false;
      act();
    }
  };
  window.addEventListener("keydown", down);
  window.addEventListener("keyup", up);
  return () => {
    window.removeEventListener("keydown", down);
    window.removeEventListener("keyup", up);
  };
}
function onAltKey(key, act, shift = false) {
  const down = (e) => {
    if (!e.altKey || e.ctrlKey || e.metaKey || e.shiftKey !== shift || e.repeat || e.code !== "Key" + key) return;
    e.preventDefault();
    act();
  };
  window.addEventListener("keydown", down);
  return () => window.removeEventListener("keydown", down);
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
const READ_POS_PREFIX = "readPos:";
const posKey = (savedId, url) => savedId ? `${READ_POS_PREFIX}saved:${savedId}` : url ? `${READ_POS_PREFIX}url:${normalizeUrl(url)}` : "";
const READ_DONE = 0.98;
const isDone = (p, ratio = 0) => p.done ?? ratio >= READ_DONE;
const SHELF_MAX = 24;
const hasShelves = (view) => view === "star" || view === "archive";
const SHELVES_KEY = "emptyShelves";
const cleanShelf = (name) => name.replace(/\s+/g, " ").trim().slice(0, SHELF_MAX).trim();
const shelfOf = (p) => typeof p.shelf === "string" && cleanShelf(p.shelf) || void 0;
const byName = (a, b) => a.localeCompare(b, "zh", { numeric: true });
const shelfNames = (pages, extra = []) => [.../* @__PURE__ */ new Set([...pages.flatMap((p) => shelfOf(p) ?? []), ...extra])].sort(byName);
function groupByShelf(pages, extra = []) {
  return { shelves: shelfNames(pages, extra).map((s) => [s, pages.filter((p) => shelfOf(p) === s)]), loose: pages.filter((p) => !shelfOf(p)) };
}
const matchShelf = (typed, names) => {
  const name = cleanShelf(typed);
  return names.find((n) => n.toLowerCase() === name.toLowerCase()) ?? (name || void 0);
};
const change = (match, shelf) => editPages((l) => l.map((p) => match(p) && !p.deleted && shelfOf(p) !== shelf ? { ...p, shelf, updatedAt: Date.now() } : p));
const editEmpty = async (edit, only) => {
  const cur = (await chrome.storage.local.get(SHELVES_KEY))[SHELVES_KEY] ?? {};
  const next = { ...cur };
  for (const v of only ? [only] : ["star", "archive"]) next[v] = [...new Set(edit(cur[v] ?? []))];
  await chrome.storage.local.set({ [SHELVES_KEY]: next });
};
const setShelf = (id, shelf) => change((p) => p.id === id, shelf);
const addShelf = (view, name) => editEmpty((l) => [...l, name], view);
async function renameShelf(from, to) {
  await editEmpty((l) => l.map((n) => n === from ? to : n));
  await change((p) => shelfOf(p) === from, to);
}
async function removeShelf(name) {
  await editEmpty((l) => l.filter((n) => n !== name));
  await change((p) => shelfOf(p) === name, void 0);
}
const TAG_MAX = 16;
const DOCS_TAG = "PDF·书";
const cleanTag = (name) => name.replace(/[#＃,，、;；"'\s]+/g, " ").trim().slice(0, TAG_MAX);
const unique = (tags) => {
  const seen = /* @__PURE__ */ new Set();
  return tags.map(cleanTag).filter((t) => {
    const k = t.toLowerCase();
    return t && t !== DOCS_TAG && !seen.has(k) && !!seen.add(k);
  });
};
const tagsOf = (p) => unique([...p.folder ? [p.folder] : [], ...p.tags ?? []]);
const allTagsOf = (p) => [...isDocEntry(p) ? [DOCS_TAG] : [], ...tagsOf(p)];
function countTags(pages) {
  const n = /* @__PURE__ */ new Map();
  for (const p of pages) for (const t of allTagsOf(p)) n.set(t, (n.get(t) ?? 0) + 1);
  return [...n].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "zh"));
}
const withTags = (p, tags) => {
  const next = unique(tags);
  return next.join("\n") === tagsOf(p).join("\n") && !p.folder ? p : { ...p, folder: void 0, tags: next.length ? next : void 0, updatedAt: Date.now() };
};
const setTags = (byId) => editPages((l) => l.map((p) => byId[p.id] ? withTags(p, byId[p.id]) : p));
const addTags = (byId) => editPages((l) => l.map((p) => byId[p.id]?.length ? withTags(p, [...tagsOf(p), ...byId[p.id]]) : p));
async function renameTag(from, to) {
  const name = cleanTag(to);
  if (!name || name === from || name === DOCS_TAG) return;
  await editPages((l) => l.map((p) => tagsOf(p).includes(from) ? withTags(p, tagsOf(p).map((t) => t === from ? name : t)) : p));
  return name;
}
const removeTag = (name) => editPages((l) => l.map((p) => tagsOf(p).includes(name) ? withTags(p, tagsOf(p).filter((t) => t !== name)) : p));
function useDismiss(open, box, onClose, { scroll: onScroll = true } = {}) {
  reactExports.useEffect(() => {
    if (!open) return;
    const inside = (e) => e.target instanceof Node && !!box.current?.contains(e.target);
    const click = (e) => {
      if (!inside(e)) {
        e.preventDefault();
        e.stopPropagation();
        onClose();
      }
    };
    const scroll = (e) => {
      if (onScroll && !inside(e)) onClose();
    };
    const esc = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("click", click, true);
    window.addEventListener("scroll", scroll, { capture: true, passive: true });
    window.addEventListener("keydown", esc);
    window.addEventListener("blur", onClose);
    return () => {
      window.removeEventListener("click", click, true);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("keydown", esc);
      window.removeEventListener("blur", onClose);
    };
  }, [open]);
}
export {
  renameTag as A,
  StarIcon as B,
  allTagsOf as C,
  DOCS_TAG as D,
  groupByShelf as E,
  hasShelves as F,
  READ_POS_PREFIX as G,
  removeShelf as H,
  renameShelf as I,
  READ_DONE as R,
  StarButton as S,
  TAG_MAX as T,
  REFETCH_EDITED as a,
  onAltKey as b,
  isDone as c,
  isStarred as d,
  shelfNames as e,
  setDone as f,
  setStarred as g,
  countTags as h,
  isField as i,
  setArchived as j,
  keyOf as k,
  SHELF_MAX as l,
  SHELVES_KEY as m,
  matchShelf as n,
  onPlainKey as o,
  posKey as p,
  addShelf as q,
  setShelf as r,
  shelfOf as s,
  tagsOf as t,
  useDismiss as u,
  setTags as v,
  addTags as w,
  cleanTag as x,
  removeTag as y,
  toInbox as z
};
