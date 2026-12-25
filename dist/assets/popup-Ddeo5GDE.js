import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./client-C0CDresp.js";
import { o as openSavedPages } from "./openSaved-Da-QRjnv.js";
import { f as findSamePage, l as listPages } from "./pages-jZNJs9cK.js";
import "./sync-CWEAQQhx.js";
function App() {
  const [saving, setSaving] = reactExports.useState(false);
  const [saveResult, setSaveResult] = reactExports.useState(null);
  const [already, setAlready] = reactExports.useState();
  reactExports.useEffect(() => {
    void (async () => {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if ((tab == null ? void 0 : tab.url) && /^https?:/.test(tab.url)) setAlready(findSamePage(await listPages(), tab.url));
    })().catch(() => {
    });
  }, []);
  const [offline, setOffline] = reactExports.useState(false);
  const [connecting, setConnecting] = reactExports.useState(false);
  const connectDrive = async () => {
    setConnecting(true);
    try {
      const st = await chrome.runtime.sendMessage({ type: "DRIVE_CONNECT" });
      if (st == null ? void 0 : st.connected) {
        setOffline(false);
        setSaveResult({ ok: true, msg: "已连接 Google Drive，正文已开始上传" });
      } else setSaveResult({ ok: false, msg: (st == null ? void 0 : st.lastError) || "没有完成授权" });
    } finally {
      setConnecting(false);
    }
  };
  const openReadLater = () => {
    void openSavedPages().finally(() => window.close());
  };
  const [keys, setKeys] = reactExports.useState({});
  const [loadedKeys, setLoadedKeys] = reactExports.useState(false);
  reactExports.useEffect(() => {
    chrome.commands.getAll().then((all) => {
      setKeys(Object.fromEntries(all.map((c) => [c.name ?? "", c.shortcut ?? ""])));
      setLoadedKeys(true);
    }).catch(() => {
    });
  }, []);
  const missingKeys = [["save-page", "「保存正文」"], ["open-saved", "「稍后阅读」"]].filter(([name]) => !keys[name]).map(([, label]) => label);
  const keyHint = (name, light = false) => keys[name] ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `ml-2 text-[11px] font-normal ${light ? "text-blue-100" : "text-gray-400"}`, children: keys[name] }) : null;
  const savePage = async () => {
    setSaving(true);
    setSaveResult(null);
    try {
      const res = await chrome.runtime.sendMessage({ type: "SAVE_PAGE" });
      setSaveResult(res.ok ? { ok: true, existed: !!res.existed, msg: res.message ?? "已保存" } : { ok: false, msg: res.error || "保存失败" });
      setOffline(res.ok && res.status === "offline");
    } catch (e) {
      setSaveResult({ ok: false, msg: e instanceof Error ? e.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "w-[240px] bg-white p-3 text-[#111827]", children: [
    already && !saveResult && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-xs text-blue-700", children: [
      "这页已经在稍后阅读里（",
      new Date(already.savedAt).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" }),
      " 保存",
      already.archived ? "，已归档" : "",
      "）。再保存不会重复添加，只更新内容。"
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        onClick: savePage,
        disabled: saving,
        className: "mb-2 w-full rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60",
        children: [
          saving ? "保存中…" : already && !saveResult ? "更新正文" : "保存正文",
          keyHint("save-page", true)
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        onClick: openReadLater,
        className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50",
        children: [
          "稍后阅读",
          keyHint("open-saved")
        ]
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: () => {
          void chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
          window.close();
        },
        className: "mt-1.5 w-full text-center text-[11px] text-gray-400 hover:text-[#2563EB]",
        title: "在 Chrome 的扩展快捷键页面里修改",
        children: keys["save-page"] || keys["open-saved"] ? "修改快捷键" : "设置快捷键"
      }
    ),
    loadedKeys && missingKeys.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        onClick: () => {
          void chrome.tabs.create({ url: "chrome://extensions/shortcuts" });
          window.close();
        },
        className: "mt-1.5 w-full rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-left text-[11px] leading-relaxed text-amber-800 hover:bg-amber-100",
        children: [
          missingKeys.join("、"),
          "的快捷键没有生效：Chrome 没有给它分配按键（扩展更新时新加的快捷键不会自动分配，或者和别的扩展冲突）。点这里，在打开的页面里找到 MarkRead 手动设置。"
        ]
      }
    ),
    saveResult && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        className: `mt-2 break-all rounded-lg px-3 py-2 text-xs ${saveResult.ok && saveResult.existed ? "border border-blue-200 bg-blue-50 text-blue-700" : saveResult.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-700" : "border border-red-200 bg-red-50 text-red-700"}`,
        children: saveResult.msg
      }
    ),
    offline && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: () => void connectDrive(),
        disabled: connecting,
        className: "mt-2 w-full rounded-lg border border-[#2563EB] px-3 py-1.5 text-[12px] font-medium text-[#2563EB] hover:bg-blue-50 disabled:opacity-60",
        children: connecting ? "连接中…" : "连接 Google Drive，以后自动上传"
      }
    )
  ] });
}
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(App, {}) })
);
