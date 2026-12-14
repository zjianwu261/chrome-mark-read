import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./index-Zg-FVpX6.js";
/* empty css               */
import { g as getSettings, d as defaultActions, s as saveSettings } from "./storage-BqQ-JXtd.js";
const DEEPSEEK_MODELS = ["deepseek-v4-flash", "deepseek-chat", "deepseek-reasoner"];
const OPENAI_MODELS = ["gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-5"];
const OLLAMA_BASE_URL = "http://localhost:11434";
const OLLAMA_MODELS = ["deepseek-r1", "qwen3", "llama3.1"];
const PROVIDERS = [
  { id: "deepseek", name: "DeepSeek", desc: "高性价比云端模型", models: DEEPSEEK_MODELS, defaultModel: "deepseek-v4-flash" },
  { id: "openai", name: "OpenAI", desc: "GPT 系列云端模型", models: OPENAI_MODELS, defaultModel: "gpt-4.1" },
  { id: "ollama", name: "Ollama", desc: "本地运行，隐私友好", models: OLLAMA_MODELS, defaultModel: "deepseek-r1" }
];
const DEFAULT_BASE_URL = {
  ollama: OLLAMA_BASE_URL
};
function Settings() {
  var _a, _b;
  const [settings, setSettings] = reactExports.useState(null);
  const [saved, setSaved] = reactExports.useState(false);
  const [expanded, setExpanded] = reactExports.useState(null);
  const [drive, setDrive] = reactExports.useState({ connected: false, status: "未连接" });
  const [driveBusy, setDriveBusy] = reactExports.useState(false);
  reactExports.useEffect(() => {
    const show = (s) => s && setDrive(s);
    void chrome.storage.local.get("driveState").then((d) => show(d.driveState));
    const listener = (c, area) => {
      if (area === "local" && c.driveState) show(c.driveState.newValue);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);
  const driveCall = async (type) => {
    setDriveBusy(true);
    try {
      setDrive(await chrome.runtime.sendMessage({ type }));
    } finally {
      setDriveBusy(false);
    }
  };
  reactExports.useEffect(() => {
    getSettings().then(setSettings);
  }, []);
  if (!settings) {
    return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "p-10 text-center text-sm text-gray-400", children: "加载中…" });
  }
  const current = PROVIDERS.find((p) => p.id === settings.provider);
  const [anki, setAnki] = reactExports.useState({});
  const testAnki = async () => {
    var _a2;
    setAnki((x) => ({ ...x, busy: true, message: void 0 }));
    const r = await chrome.runtime.sendMessage({ type: "ANKI_TEST" }).catch((e) => ({ ok: false, error: String(e) }));
    setAnki({ ok: !!(r == null ? void 0 : r.ok), message: (r == null ? void 0 : r.ok) ? `已连接 Anki（${((_a2 = r.decks) == null ? void 0 : _a2.length) ?? 0} 个牌组）` : (r == null ? void 0 : r.error) ?? "连接失败", decks: r == null ? void 0 : r.decks, models: r == null ? void 0 : r.models });
  };
  const update = (patch) => {
    setSettings({ ...settings, ...patch });
    setSaved(false);
  };
  const switchProvider = (id) => {
    const p = PROVIDERS.find((x) => x.id === id);
    update({
      provider: id,
      model: p.models.includes(settings.model) ? settings.model : p.defaultModel,
      baseUrl: id === "ollama" ? settings.baseUrl || OLLAMA_BASE_URL : settings.baseUrl
    });
  };
  const onSave = async () => {
    await saveSettings({ ...settings, model: settings.model.trim() });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };
  const patchAction = (i, patch) => {
    const marksEdited = "label" in patch || "prompt" in patch || "mode" in patch;
    const next = settings.actions.map(
      (a, idx) => idx === i ? { ...a, ...patch, ...marksEdited ? { edited: true } : null } : a
    );
    update({ actions: next });
  };
  const moveAction = (i, dir) => {
    const j = i + dir;
    if (j < 0 || j >= settings.actions.length) return;
    const next = [...settings.actions];
    [next[i], next[j]] = [next[j], next[i]];
    update({ actions: next });
  };
  const removeAction = (i) => {
    update({ actions: settings.actions.filter((_, idx) => idx !== i) });
    if (expanded === i) setExpanded(null);
  };
  const addAction = () => {
    const action = {
      id: `custom-${Date.now().toString(36)}`,
      label: "新按钮",
      mode: "run",
      enabled: true,
      prompt: "请针对下面的内容作答：\n\n{{text}}\n\n【上下文】\n{{context}}"
    };
    update({ actions: [...settings.actions, action] });
    setExpanded(settings.actions.length);
  };
  const resetActions = () => {
    update({ actions: defaultActions() });
    setExpanded(null);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "min-h-screen bg-[#F6F7F9] py-10 text-[#111827]", children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mx-auto max-w-[560px] px-4", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-6 flex items-center gap-3", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex h-9 w-9 items-center justify-center rounded-xl bg-[#2563EB] text-lg font-bold text-white", children: "I" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { className: "text-xl font-semibold", children: "MarkRead 设置" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-[13px] text-gray-500", children: "选择你的 AI 模型服务，配置保存后即刻生效" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "模型服务" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "grid grid-cols-3 gap-3", children: PROVIDERS.map((p) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          onClick: () => switchProvider(p.id),
          className: `rounded-xl border-2 p-3 text-left transition ${settings.provider === p.id ? "border-[#2563EB] bg-[#EFF4FE]" : "border-gray-200 hover:border-gray-300"}`,
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "text-sm font-semibold", children: p.name }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mt-0.5 text-xs text-gray-500", children: p.desc })
          ]
        },
        p.id
      )) })
    ] }),
    settings.provider !== "ollama" && /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-1 text-sm font-semibold", children: "API Key" }),
      settings.provider === "deepseek" && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mb-3 text-xs text-gray-500", children: [
        "在",
        " ",
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "a",
          {
            href: "https://platform.deepseek.com/",
            target: "_blank",
            rel: "noreferrer",
            className: "text-[#2563EB] hover:underline",
            children: "platform.deepseek.com"
          }
        ),
        " ",
        "创建 API Key"
      ] }),
      settings.provider === "openai" && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mb-3 text-xs text-gray-500", children: [
        "在",
        " ",
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "a",
          {
            href: "https://platform.openai.com/api-keys",
            target: "_blank",
            rel: "noreferrer",
            className: "text-[#2563EB] hover:underline",
            children: "platform.openai.com"
          }
        ),
        " ",
        "创建 API Key"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "password",
          value: settings.apiKey,
          onChange: (e) => update({ apiKey: e.target.value.trim() }),
          placeholder: "sk-...",
          className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "模型" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          list: "ie-model-options",
          value: settings.model,
          onChange: (e) => update({ model: e.target.value }),
          placeholder: current.defaultModel,
          className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("datalist", { id: "ie-model-options", children: current.models.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: m }, m)) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-2 text-xs text-gray-400", children: "可选择推荐模型，也可以直接输入自定义模型名" })
    ] }),
    settings.provider === "ollama" && /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "Ollama 地址" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "text",
          value: settings.baseUrl ?? "",
          onChange: (e) => update({ baseUrl: e.target.value.trim() }),
          placeholder: DEFAULT_BASE_URL.ollama,
          className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-2 text-xs text-gray-400", children: [
        "本地默认 ",
        OLLAMA_BASE_URL,
        "，远程 Ollama 服务也可以填这里"
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("h2", { className: "mb-3 text-sm font-semibold", children: [
        "Temperature ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ml-1 font-normal text-gray-500", children: settings.temperature.toFixed(1) })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "range",
          min: 0,
          max: 2,
          step: 0.1,
          value: settings.temperature,
          onChange: (e) => update({ temperature: Number(e.target.value) }),
          className: "w-full accent-[#2563EB]"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-1 flex justify-between text-xs text-gray-400", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "0 · 严谨" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: "2 · 发散" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "查询记录与 Google Drive 同步" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "mb-4 flex items-center gap-2 text-sm", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type: "checkbox",
            className: "h-4 w-4 accent-[#2563EB]",
            checked: settings.autoSaveHistory !== false,
            onChange: (e) => update({ autoSaveHistory: e.target.checked })
          }
        ),
        "自动保存查询记录（词典结果和 AI 解释，不会高亮网页）"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-wrap items-center gap-2 text-sm", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "rounded-lg bg-gray-100 px-3 py-1.5", children: [
          "Google Drive：",
          drive.status
        ] }),
        drive.connected ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: driveBusy, onClick: () => driveCall("DRIVE_SYNC_NOW"), className: "rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50", children: "立即同步" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: driveBusy, onClick: () => driveCall("DRIVE_DISCONNECT"), className: "rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50", children: "断开" })
        ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: driveBusy, onClick: () => driveCall("DRIVE_CONNECT"), className: "rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50", children: "连接 Google Drive" }),
        drive.lastSync && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "text-xs text-gray-500", children: [
          "上次同步：",
          new Date(drive.lastSync).toLocaleString("zh-CN")
        ] })
      ] }),
      drive.lastError && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-2 text-xs text-red-600", children: drive.lastError }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-3 text-xs text-gray-400", children: [
        "保存的正文（",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: "MarkRead/pages" }),
        "）、查询记录和带笔记/解释的高亮都存放在你自己 Google Drive 的 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: "MarkRead" }),
        " 文件夹（只能访问本扩展创建的文件，占用你的免费 15 GB）。 每 15 分钟、改动后约 20 秒、启动时以及点「立即同步」时同步；未连接时保存的正文会先暂存在本机，连接后自动上传。"
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-1 text-sm font-semibold", children: "Anki" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mb-3 text-xs leading-relaxed text-gray-500", children: [
        "划词工具栏上的「Anki」按钮会高亮选中文字，并在 Anki 里新建一张卡片：正面是选中的文字；背面是释义（单个英文单词查词典，其他内容用「解释」的提示词问 AI）、原文句子和来源链接。 需要电脑上开着 Anki，并安装 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("a", { className: "text-[#2563EB] hover:underline", href: "https://ankiweb.net/shared/info/2055492159", target: "_blank", rel: "noreferrer", children: "AnkiConnect" }),
        " 插件（插件代码 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "rounded bg-gray-100 px-1", children: "2055492159" }),
        "）。第一次使用时 Anki 会弹窗询问是否允许，点「是」。"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 grid grid-cols-[72px_1fr] items-center gap-2 text-sm", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "text-gray-600", children: "牌组" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            list: "ie-anki-decks",
            value: settings.ankiDeck ?? "",
            onChange: (e) => update({ ankiDeck: e.target.value }),
            placeholder: "MarkRead（不存在会自动创建）",
            className: "rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "text-gray-600", children: "笔记类型" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            list: "ie-anki-models",
            value: settings.ankiModel ?? "",
            onChange: (e) => update({ ankiModel: e.target.value }),
            placeholder: "留空自动用「问答题 / Basic」",
            className: "rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
          }
        )
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("datalist", { id: "ie-anki-decks", children: (_a = anki.decks) == null ? void 0 : _a.map((d) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: d }, d)) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("datalist", { id: "ie-anki-models", children: (_b = anki.models) == null ? void 0 : _b.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: m }, m)) }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-2 text-sm", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            disabled: anki.busy,
            onClick: () => void testAnki(),
            className: "rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50",
            children: anki.busy ? "连接中…（如 Anki 弹窗请点「是」）" : "测试连接"
          }
        ),
        anki.message && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `text-xs ${anki.ok ? "text-emerald-600" : "text-red-600"}`, children: anki.message })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-2 text-xs text-gray-400", children: [
        "笔记类型的第一个字段放正面、第二个字段放背面。卡片都带 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: "MarkRead" }),
        " 标签；同一牌组里已有相同正面的卡片时不会重复添加。"
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-1 flex items-center justify-between", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "text-sm font-semibold", children: "划词工具栏" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: resetActions, className: "text-xs text-gray-500 hover:text-[#2563EB]", children: "恢复默认" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mb-3 text-xs text-gray-500", children: [
        "自定义划词后弹出的按钮和它们的提示词。「词典」按钮直接查免费词典（dictionaryapi.dev，仅英文单词）， 不经过大模型。占位符：",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "mx-1 rounded bg-gray-100 px-1 py-0.5 text-[11px]", children: "{{text}}" }),
        "选中文字、",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "mx-1 rounded bg-gray-100 px-1 py-0.5 text-[11px]", children: "{{context}}" }),
        "所在段落（取不到上下文时，含该占位符的整个段落会自动省略）。"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "space-y-2", children: settings.actions.map((a, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "rounded-xl border border-gray-200", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-2 p-2.5", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "checkbox",
              checked: a.enabled,
              onChange: (e) => patchAction(i, { enabled: e.target.checked }),
              title: a.enabled ? "显示在工具栏" : "已隐藏",
              className: "h-4 w-4 accent-[#2563EB]"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              value: a.label,
              onChange: (e) => patchAction(i, { label: e.target.value }),
              placeholder: "按钮名称",
              className: "w-28 rounded-lg border border-gray-300 px-2 py-1 text-sm outline-none focus:border-[#2563EB]"
            }
          ),
          a.kind === "anki" ? /* @__PURE__ */ jsxRuntimeExports.jsx(
            "span",
            {
              className: "rounded-lg border border-dashed border-gray-300 px-2 py-1 text-xs text-gray-400",
              title: "高亮选中文字，并在 Anki 里新建一张卡片（设置见下方「Anki」一节）",
              children: "高亮 + 加入 Anki"
            }
          ) : a.kind === "dictionary" ? /* @__PURE__ */ jsxRuntimeExports.jsx(
            "span",
            {
              className: "rounded-lg border border-dashed border-gray-300 px-2 py-1 text-xs text-gray-400",
              title: "直接查免费词典，不走大模型、不需要 API Key",
              children: "查词典"
            }
          ) : /* @__PURE__ */ jsxRuntimeExports.jsxs(
            "select",
            {
              value: a.mode,
              onChange: (e) => patchAction(i, { mode: e.target.value }),
              className: "rounded-lg border border-gray-300 px-2 py-1 text-xs outline-none focus:border-[#2563EB]",
              children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "run", children: "直接生成" }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "chat", children: "先问我" })
              ]
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => moveAction(i, -1),
              disabled: i === 0,
              title: "上移",
              className: "rounded px-1.5 py-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent",
              children: "↑"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => moveAction(i, 1),
              disabled: i === settings.actions.length - 1,
              title: "下移",
              className: "rounded px-1.5 py-0.5 text-gray-400 hover:bg-gray-100 hover:text-gray-700 disabled:opacity-30 disabled:hover:bg-transparent",
              children: "↓"
            }
          ),
          a.kind !== "dictionary" && a.kind !== "anki" && /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => setExpanded(expanded === i ? null : i),
              className: "rounded px-2 py-0.5 text-xs text-[#2563EB] hover:bg-[#EFF4FE]",
              children: expanded === i ? "收起" : "提示词"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => removeAction(i),
              title: "删除",
              className: "rounded px-1.5 py-0.5 text-gray-400 hover:bg-red-50 hover:text-red-500",
              children: "✕"
            }
          )
        ] }),
        expanded === i && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "border-t border-gray-100 p-2.5", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "textarea",
            {
              value: a.prompt,
              onChange: (e) => patchAction(i, { prompt: e.target.value }),
              rows: 10,
              spellCheck: false,
              placeholder: a.mode === "chat" ? "作为对话的系统提示词，可留空" : "提示词模板",
              className: "w-full resize-y rounded-lg border border-gray-300 p-2.5 font-mono text-xs leading-relaxed outline-none focus:border-[#2563EB]"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-1.5 text-xs text-gray-400", children: a.mode === "chat" ? "“先问我”：面板打开后不自动请求，这段作为系统提示词，等你输入问题。" : "“直接生成”：点击按钮后立即把这段提示词发给模型并流式显示。" })
        ] })
      ] }, a.id)) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: addAction,
          className: "mt-3 w-full rounded-lg border border-dashed border-gray-300 py-2 text-sm text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]",
          children: "+ 添加按钮"
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-3", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: onSave,
          className: "rounded-lg bg-[#2563EB] px-6 py-2.5 text-sm font-medium text-white hover:bg-[#1D4ED8]",
          children: "保存设置"
        }
      ),
      saved && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-sm text-emerald-600", children: "已保存 ✓" })
    ] })
  ] }) });
}
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(Settings, {}) })
);
