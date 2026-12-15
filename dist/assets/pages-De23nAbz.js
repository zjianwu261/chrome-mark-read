import { S as SAVED_PAGES_KEY, g as getArticle, d as deleteArticle } from "./idb-COUos-tq.js";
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
function findSamePage(list, url) {
  const key = normalizeUrl(url);
  return list.filter(dedupable).filter((p) => normalizeUrl(p.url) === key).sort((a, b) => a.savedAt.localeCompare(b.savedAt) || a.id.localeCompare(b.id))[0];
}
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
export {
  LOCAL_HL_PREFIX as L,
  NOTE_MAX as N,
  editPages as a,
  dropExplain as d,
  editHighlights as e,
  findSamePage as f,
  listPages as l,
  migratePages as m,
  normalizeUrl as n,
  pushExplain as p
};
