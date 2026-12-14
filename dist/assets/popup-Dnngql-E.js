import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./index-Zg-FVpX6.js";
function App() {
  const [saving, setSaving] = reactExports.useState(false);
  const [saveResult, setSaveResult] = reactExports.useState(null);
  const openSettings = () => {
    chrome.runtime.openOptionsPage();
    window.close();
  };
  const openReadLater = () => {
    void chrome.tabs.create({ url: chrome.runtime.getURL("saved/index.html") });
    window.close();
  };
  const savePage = async () => {
    setSaving(true);
    setSaveResult(null);
    try {
      const res = await chrome.runtime.sendMessage({ type: "SAVE_PAGE" });
      setSaveResult(res.ok ? { ok: true, msg: res.message ?? "已保存" } : { ok: false, msg: res.error || "保存失败" });
    } catch (e) {
      setSaveResult({ ok: false, msg: e instanceof Error ? e.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "w-[240px] bg-white p-3 text-[#111827]", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: savePage,
        disabled: saving,
        className: "mb-2 w-full rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60",
        children: saving ? "保存中…" : "保存正文"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: openReadLater,
        className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50",
        children: "稍后阅读"
      }
    ),
    saveResult && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        className: `mt-2 break-all rounded-lg px-3 py-2 text-xs ${saveResult.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-700" : "border border-red-200 bg-red-50 text-red-700"}`,
        children: saveResult.msg
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mt-2 flex", children: /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: openSettings,
        className: "rounded-md px-1.5 py-1 text-[15px] leading-none text-gray-500 hover:bg-gray-100 hover:text-gray-800",
        title: "设置",
        "aria-label": "设置",
        children: "⚙"
      }
    ) })
  ] });
}
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(App, {}) })
);
