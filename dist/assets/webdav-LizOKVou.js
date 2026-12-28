import { g as normalizeUrl, e as editPages } from "./pages-Bb27ehRx.js";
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
const JIANGUOYUN_URL = "https://dav.jianguoyun.com/dav/";
const DAV_FILE_PREFIX = "dav:";
const isDavFile = (id) => !!id && id.startsWith(DAV_FILE_PREFIX);
const isGoogleDriveFile = (id) => !!id && !id.startsWith(DAV_FILE_PREFIX);
export {
  JIANGUOYUN_URL as J,
  READ_POS_PREFIX as R,
  SHELVES_KEY as S,
  READ_DONE as a,
  isGoogleDriveFile as b,
  shelfNames as c,
  SHELF_MAX as d,
  addShelf as e,
  setShelf as f,
  isDavFile as g,
  groupByShelf as h,
  isDone as i,
  hasShelves as j,
  renameShelf as k,
  matchShelf as m,
  posKey as p,
  removeShelf as r,
  shelfOf as s
};
