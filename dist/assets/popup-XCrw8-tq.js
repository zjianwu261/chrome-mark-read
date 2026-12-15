import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./index-Zg-FVpX6.js";
import { o as openSavedPages } from "./openSaved-Da-QRjnv.js";
function App() {
  const [saving, setSaving] = reactExports.useState(false);
  const [saveResult, setSaveResult] = reactExports.useState(null);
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
  reactExports.useEffect(() => {
    chrome.commands.getAll().then(
      (all) => setKeys(Object.fromEntries(all.map((c) => [c.name ?? "", c.shortcut ?? ""])))
    ).catch(() => {
    });
  }, []);
  const keyHint = (name, light = false) => keys[name] ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `ml-2 text-[11px] font-normal ${light ? "text-blue-100" : "text-gray-400"}`, children: keys[name] }) : null;
  const savePage = async () => {
    setSaving(true);
    setSaveResult(null);
    try {
      const res = await chrome.runtime.sendMessage({ type: "SAVE_PAGE" });
      setSaveResult(res.ok ? { ok: true, msg: res.status === "offline" ? "已保存到这台电脑（还没连接 Google Drive）" : res.message ?? "已保存" } : { ok: false, msg: res.error || "保存失败" });
      setOffline(res.ok && res.status === "offline");
    } catch (e) {
      setSaveResult({ ok: false, msg: e instanceof Error ? e.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "w-[240px] bg-white p-3 text-[#111827]", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        onClick: savePage,
        disabled: saving,
        className: "mb-2 w-full rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60",
        children: [
          saving ? "保存中…" : "保存正文",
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
    saveResult && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        className: `mt-2 break-all rounded-lg px-3 py-2 text-xs ${saveResult.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-700" : "border border-red-200 bg-red-50 text-red-700"}`,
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
