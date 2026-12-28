import "./pages-Bb27ehRx.js";
import { g as getSettings } from "./history-7GHG0gtK.js";
const TAG_QUEUE_KEY = "tagQueue";
const MAX = 500;
async function readTagQueue() {
  const v = (await chrome.storage.local.get(TAG_QUEUE_KEY))[TAG_QUEUE_KEY];
  return Array.isArray(v?.items) ? v : { items: [] };
}
function edit(change) {
  const run = async () => {
    await chrome.storage.local.set({ [TAG_QUEUE_KEY]: change(await readTagQueue()) });
  };
  return navigator.locks ? navigator.locks.request("markread-tag-queue", run) : run();
}
async function tagNew(ids, opts = {}) {
  try {
    if (!ids.length || (await getSettings()).autoTag === false) return;
    await edit((q) => {
      const had = new Set(q.items.map((j) => j.id));
      return { ...q, items: [...q.items, ...ids.filter((id) => !had.has(id)).map((id) => ({ id, ...opts.add ? { add: true } : {} }))].slice(-MAX) };
    });
  } catch (e) {
    console.warn("[MarkRead] 没能安排 AI 标签：", e);
  }
}
const clearTagQueue = () => edit(() => ({ items: [] }));
export {
  TAG_QUEUE_KEY as T,
  clearTagQueue as c,
  tagNew as t
};
