function lookupWord(word) {
  return chrome.runtime.sendMessage({ type: "DICT_LOOKUP", word });
}
const SAVED_PAGES_KEY = "savedPages";
const AI_STREAM_PORT = "AI_CHAT_STREAM";
function streamAiChat(messages, handlers) {
  let settled = false;
  let port;
  try {
    port = chrome.runtime.connect({ name: AI_STREAM_PORT });
  } catch {
    handlers.onError("无法连接到扩展后台，请尝试刷新页面。");
    return () => {
    };
  }
  port.onMessage.addListener((msg) => {
    if (settled) return;
    if (msg.type === "delta") {
      handlers.onDelta(msg.text);
    } else if (msg.type === "done") {
      settled = true;
      handlers.onDone(msg.text);
      try {
        port.disconnect();
      } catch {
      }
    } else if (msg.type === "error") {
      settled = true;
      handlers.onError(msg.error);
      try {
        port.disconnect();
      } catch {
      }
    }
  });
  port.onDisconnect.addListener(() => {
    if (settled) return;
    settled = true;
    handlers.onError("连接中断，请重试（扩展可能已更新，刷新页面即可）。");
  });
  try {
    port.postMessage({ type: "START", messages });
  } catch {
    settled = true;
    handlers.onError("无法连接到扩展后台，请尝试刷新页面。");
  }
  return () => {
    if (settled) return;
    settled = true;
    try {
      port.disconnect();
    } catch {
    }
  };
}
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
  return withMarksLock(url, async () => {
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
      tomb[url] ??= {};
      for (const id of gone) tomb[url][id] = now;
      await chrome.storage.local.set({ [TOMBSTONES_KEY]: tomb });
    }
    if (Object.keys(saved).length) await chrome.storage.local.set({ [key]: saved });
    else await chrome.storage.local.remove(key);
  });
}
async function withMarksLock(url, run2) {
  if (navigator.locks) await navigator.locks.request(LOCAL_HL_PREFIX + url, run2);
  else await run2();
}
async function urlKey(url) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(url));
  return [...new Uint8Array(digest).slice(0, 8)].map((b) => b.toString(16).padStart(2, "0")).join("");
}
async function getSyncedLinks() {
  const all = await chrome.storage.sync.get(null);
  return Object.entries(all).filter(([k]) => k.startsWith(SYNC_LINK_PREFIX)).map(([, v]) => v);
}
const DB_NAME = "instaexplain";
const ARTICLES = "articles";
const HANDLES = "handles";
const HISTORY = "history";
function open() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, 3);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(ARTICLES)) db.createObjectStore(ARTICLES, { keyPath: "id" });
      if (db.objectStoreNames.contains(HANDLES)) db.deleteObjectStore(HANDLES);
      if (!db.objectStoreNames.contains(HISTORY)) db.createObjectStore(HISTORY, { keyPath: "id" });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
async function run(store, mode, fn) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(store, mode);
      const req = fn(tx.objectStore(store));
      tx.oncomplete = () => resolve(req.result);
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
const putArticle = (a) => run(ARTICLES, "readwrite", (s) => s.put(a)).then(() => void 0);
const getArticle = (id) => run(ARTICLES, "readonly", (s) => s.get(id));
const articleIds = async () => new Set(await run(ARTICLES, "readonly", (s) => s.getAllKeys()));
const deleteArticle = (id) => run(ARTICLES, "readwrite", (s) => s.delete(id)).then(() => void 0);
async function allRecords(store) {
  return run(store, "readonly", (s) => s.getAll());
}
async function putRecords(store, items) {
  if (!items.length) return;
  const db = await open();
  try {
    await new Promise((resolve, reject) => {
      const tx = db.transaction(store, "readwrite");
      const os = tx.objectStore(store);
      for (const item of items) os.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
      tx.onabort = () => reject(tx.error);
    });
  } finally {
    db.close();
  }
}
export {
  HISTORY as H,
  LOCAL_HL_PREFIX as L,
  NOTE_MAX as N,
  SAVED_PAGES_KEY as S,
  putArticle as a,
  articleIds as b,
  deleteArticle as c,
  dropExplain as d,
  editHighlights as e,
  putRecords as f,
  getArticle as g,
  allRecords as h,
  getSyncedLinks as i,
  lookupWord as l,
  pushExplain as p,
  streamAiChat as s,
  urlKey as u
};
