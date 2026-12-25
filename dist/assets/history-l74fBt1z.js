import { f as allRecords, h as putRecords, H as HISTORY } from "./idb-DmL6rQjH.js";
const HISTORY_REV_KEY = "historyRev";
function recordHistory(input, force = false) {
  try {
    void chrome.runtime.sendMessage({ type: "HISTORY_ADD", input, force }).catch(() => {
    });
  } catch {
  }
}
const touchHistory = () => chrome.storage.local.set({ [HISTORY_REV_KEY]: Date.now() });
const listHistory = async () => (await allRecords(HISTORY)).filter((r) => r && typeof r === "object" && r.id).map((r) => ({
  ...r,
  kind: r.kind === "dict" ? "dict" : "ai",
  action: String(r.action ?? ""),
  text: String(r.text ?? ""),
  answer: String(r.answer ?? ""),
  url: String(r.url ?? ""),
  title: String(r.title ?? ""),
  at: String(r.at ?? "")
}));
async function putHistory(records) {
  await putRecords(HISTORY, records);
  await touchHistory();
}
async function softDeleteHistory(id) {
  const rec = (await listHistory()).find((r) => r.id === id);
  if (rec) await putHistory([{ ...rec, deleted: true, updatedAt: Date.now() }]);
}
export {
  HISTORY_REV_KEY as H,
  listHistory as l,
  putHistory as p,
  recordHistory as r,
  softDeleteHistory as s
};
