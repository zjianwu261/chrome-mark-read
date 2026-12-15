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
  SAVED_PAGES_KEY as S,
  putRecords as a,
  allRecords as b,
  deleteArticle as d,
  getArticle as g,
  lookupWord as l,
  putArticle as p,
  streamAiChat as s
};
