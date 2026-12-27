import "./modulepreload-polyfill-DaKOjhqt.js";
import { c as clientExports, j as jsxRuntimeExports } from "./idb-CnXp8Jd6.js";
import { S as SHADOW_CSS, I as InlineExplanation } from "./InlineExplanation-Dl8cDr5_.js";
import { g as getSettings, D as DEFAULT_ACTIONS, r as recordHistory } from "./history-DhTeAvVJ.js";
import "./Markdown-CW9qZT3w.js";
const root = clientExports.createRoot(document.getElementById("root"));
const key = location.hash.slice(1);
async function openExplanation() {
  const [data, settings] = await Promise.all([chrome.storage.session.get(key), getSettings()]);
  await chrome.storage.session.remove(key);
  const text = data[key];
  if (!text) {
    root.render("未获取到选中文字，请重新选择可复制的文字，再右键解释。");
    return;
  }
  const action = settings.actions.find((item) => item.id === "explain") ?? DEFAULT_ACTIONS.find((item) => item.id === "explain");
  root.render(/* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("style", { children: SHADOW_CSS + `
      #root .ie-inline { position: fixed; inset: 0 !important; width: 100% !important;
        max-width: none; height: 100% !important; border: 0; border-radius: 0; }
      #root .ie-inline-body { flex: 1; max-height: none; min-height: 0; }
      #root .ie-resize-handle, #root .ie-inline:before { display: none; }
    ` }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      InlineExplanation,
      {
        highlight: { id: 0, range: document.createRange(), text, context: "", action: { ...action, mode: "run", kind: void 0 } },
        onClose: () => window.close(),
        autoSave: false,
        source: { url: "", title: "" },
        onSave: async (entry) => {
          recordHistory({ kind: "ai", action: entry.action, text, answer: entry.text, url: "", title: "" }, true);
        }
      }
    )
  ] }));
}
openExplanation().catch((error) => root.render(`打开解释失败：${String(error)}`));
