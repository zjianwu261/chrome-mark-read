import { S as SAVED_PAGES_KEY, i as getSyncedLinks, g as getArticle, u as urlKey, k as deleteArticle } from "./idb-ufl7348O.js";
const BOOK_MIME = {
  epub: "application/epub+zip",
  mobi: "application/x-mobipocket-ebook",
  azw3: "application/vnd.amazon.ebook",
  azw: "application/vnd.amazon.ebook",
  prc: "application/x-mobipocket-ebook",
  fb2: "application/x-fictionbook+xml",
  fbz: "application/x-zip-compressed-fb2",
  cbz: "application/vnd.comicbook+zip"
};
const BOOK_ACCEPT = Object.keys(BOOK_MIME).map((e) => "." + e).join(",");
function bookFormat(name) {
  const ext = name.match(/\.([a-z0-9]+)$/i)?.[1].toLowerCase();
  return ext && ext in BOOK_MIME ? ext : void 0;
}
const isFileEntry = (p) => p.kind === "pdf" || p.kind === "ebook";
const isConvertedBook = (p) => !!p.url?.startsWith("markread://book/");
const isDocEntry = (p) => isFileEntry(p) || isConvertedBook(p);
const fileBadge = (p) => p.kind === "pdf" ? "PDF" : p.kind === "ebook" ? (p.format ?? "BOOK").toUpperCase() : isConvertedBook(p) ? "网页版" : "";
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
    ...r.tags !== void 0 ? { tags: Array.isArray(r.tags) ? r.tags.filter((t) => typeof t === "string") : void 0 } : {},
    size: Number(r.size) || 0
  };
}
function editPages(change) {
  const run = async () => {
    const list = await listPages();
    const before = JSON.stringify(list);
    const next = change(list) ?? list;
    if (JSON.stringify(next) === before) return;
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
const dedupable = (p) => !p.deleted && !!p.url && !isFileEntry(p) && !p.id.startsWith("sv:");
function findSamePage(list, url) {
  const key = normalizeUrl(url);
  return list.filter(dedupable).filter((p) => normalizeUrl(p.url) === key).sort((a, b) => a.savedAt.localeCompare(b.savedAt) || a.id.localeCompare(b.id))[0];
}
async function dedupePages() {
  const dropped = [];
  await editPages((list) => {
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
      const tags = [...new Set(group.flatMap((p) => [...p.folder ? [p.folder] : [], ...p.tags ?? []]))];
      const had = [...keep.folder ? [keep.folder] : [], ...keep.tags ?? []];
      const shelf = keep.shelf ? void 0 : rest.find((p) => p.shelf)?.shelf;
      if (tags.length > had.length || shelf) keepPatch.set(keep.id, { ...tags.length > had.length ? { tags, folder: void 0 } : {}, ...shelf ? { shelf } : {}, updatedAt: Date.now() });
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
export {
  BOOK_MIME as B,
  isDocEntry as a,
  fileBadge as b,
  BOOK_ACCEPT as c,
  bookFormat as d,
  editPages as e,
  findSamePage as f,
  normalizeUrl as g,
  isFileEntry as i,
  listPages as l,
  migratePages as m,
  normalizePage as n
};
