import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./index-Zg-FVpX6.js";
import { g as getSettings } from "./storage-BQfGF-vo.js";
const PROVIDER_LABEL = {
  deepseek: "DeepSeek",
  openai: "OpenAI",
  ollama: "Ollama"
};
function App() {
  const [settings, setSettings] = reactExports.useState(null);
  const [saving, setSaving] = reactExports.useState(false);
  const [saveResult, setSaveResult] = reactExports.useState(null);
  const windowId = reactExports.useRef();
  reactExports.useEffect(() => {
    getSettings().then(setSettings);
    void chrome.windows.getCurrent().then((w) => {
      windowId.current = w.id;
    });
  }, []);
  const openSettings = () => chrome.runtime.openOptionsPage();
  const openSavedPages = () => chrome.tabs.create({ url: chrome.runtime.getURL("saved/index.html") });
  const openReader = () => {
    if (windowId.current == null) return;
    void chrome.sidePanel.open({ windowId: windowId.current }).then(() => window.close());
  };
  const savePage = async () => {
    setSaving(true);
    setSaveResult(null);
    try {
      const res = await chrome.runtime.sendMessage({ type: "SAVE_PAGE" });
      if (res.ok) {
        setSaveResult({ ok: true, msg: res.message ?? "已保存" });
      } else {
        setSaveResult({ ok: false, msg: res.error || "保存失败" });
      }
    } catch (e) {
      setSaveResult({ ok: false, msg: e instanceof Error ? e.message : "保存失败" });
    } finally {
      setSaving(false);
    }
  };
  const needsKey = settings && settings.provider !== "ollama" && !settings.apiKey;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "w-[300px] bg-white p-4 text-[#111827]", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-3 flex items-center gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex h-7 w-7 items-center justify-center rounded-lg bg-[#2563EB] text-sm font-bold text-white", children: "I" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-base font-semibold", children: "MarkRead" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mb-3 rounded-xl border border-gray-200 bg-gray-50 p-3 text-[13px] leading-relaxed", children: settings ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex justify-between", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-gray-500", children: "模型服务" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-medium", children: PROVIDER_LABEL[settings.provider] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex justify-between", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-gray-500", children: "模型" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "font-medium", children: settings.model || "未设置" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex justify-between", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-gray-500", children: "API Key" }),
        settings.provider === "ollama" ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-gray-400", children: "本地模型，无需 Key" }) : settings.apiKey ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-emerald-600", children: "已配置 ✓" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-red-500", children: "未配置" })
      ] })
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-gray-400", children: "加载中…" }) }),
    needsKey && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mb-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700", children: "还没有配置 API Key，请先到设置页填写后再使用。" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: openReader,
        className: "mb-2 w-full rounded-lg bg-[#111827] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#374151]",
        children: "阅读模式（侧边栏）"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: savePage,
          disabled: saving,
          className: "flex-1 rounded-lg bg-[#2563EB] px-3 py-2 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60",
          children: saving ? "保存中…" : "保存正文"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: openSavedPages,
          className: "rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50",
          title: "查看已保存的页面",
          children: "管理"
        }
      )
    ] }),
    saveResult && /* @__PURE__ */ jsxRuntimeExports.jsx(
      "div",
      {
        className: `mb-2 rounded-lg px-3 py-2 text-xs ${saveResult.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-700" : "border border-red-200 bg-red-50 text-red-700"}`,
        children: saveResult.msg
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: openSettings,
        className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-[13px] font-medium hover:bg-gray-50",
        children: "打开设置"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-3 text-center text-xs text-gray-400", children: "在任意网页选中文字，即可解释 / 翻译 / 总结 / 追问" })
  ] });
}
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(App, {}) })
);
