import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./idb-f1tFJXqq.js";
import { I as IMPORT_ACCEPT, i as importFiles } from "./importFiles-qdg61c-3.js";
import { g as getSettings, d as defaultActions, s as saveSettings } from "./storage-DVMC2nf4.js";
import { o as openSavedPages } from "./openSaved-CvMFAU46.js";
import "./pages-Cu8qQTzC.js";
const DEFAULT_DECK = "A1 每时每刻";
const DEFAULT_TAGS = "MarkRead";
const DEFAULT_FRONT = "{{Content}}";
const DEFAULT_BACK = "{{Source}}";
const ANKI_PLACEHOLDERS = [
  ["{{Content}}", "选中的文字"],
  ["{{Source}}", "来源：网页标题，链接到原网页"]
];
function fieldTemplates(settings, model, fields) {
  const saved = settings.ankiFields?.[model] ?? {};
  const byName = (f) => /^content$/i.test(f) ? DEFAULT_FRONT : /^source$/i.test(f) ? DEFAULT_BACK : void 0;
  const named = fields.some((f) => byName(f));
  return Object.fromEntries(fields.map((f, i) => [f, saved[f] ?? (named ? byName(f) ?? "" : i === 0 ? DEFAULT_FRONT : i === 1 ? DEFAULT_BACK : "")]));
}
const input = "rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]";
function AnkiSettings({ settings, update }) {
  const [conn, setConn] = reactExports.useState({ state: "idle", decks: [], models: [] });
  const [fields, setFields] = reactExports.useState([]);
  const [newDeck, setNewDeck] = reactExports.useState(null);
  const connect = async () => {
    setConn((c) => ({ ...c, state: "busy", error: void 0 }));
    const r = await chrome.runtime.sendMessage({ type: "ANKI_TEST" }).catch((e) => ({ ok: false, error: String(e) }));
    setConn(r?.ok ? { state: "ok", decks: r.decks ?? [], models: r.models ?? [], autoModel: r.autoModel } : { state: "error", error: r?.error ?? "连接失败", decks: [], models: [] });
  };
  reactExports.useEffect(() => {
    void connect();
  }, []);
  const deck = settings.ankiDeck?.trim() || DEFAULT_DECK;
  const model = settings.ankiModel?.trim() || conn.autoModel || "";
  reactExports.useEffect(() => {
    if (conn.state !== "ok" || !model) {
      setFields([]);
      return;
    }
    let alive = true;
    void chrome.runtime.sendMessage({ type: "ANKI_FIELDS", model }).then((r) => {
      if (alive) setFields(r?.ok ? r.fields ?? [] : []);
    }, () => {
    });
    return () => {
      alive = false;
    };
  }, [conn.state, model]);
  const templates = model ? fieldTemplates(settings, model, fields) : {};
  const setTemplate = (field, value) => update({
    ankiFields: { ...settings.ankiFields, [model]: { ...templates, [field]: value } }
  });
  const resetTemplates = () => {
    const next = { ...settings.ankiFields };
    delete next[model];
    update({ ankiFields: next });
  };
  const connected = conn.state === "ok";
  const deckOptions = connected && !conn.decks.includes(deck) ? [...conn.decks, deck] : conn.decks;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-1 flex items-center gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "text-sm font-semibold", children: "Anki" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `rounded px-1.5 py-0.5 text-[11px] ${connected ? "bg-emerald-50 text-emerald-700" : conn.state === "busy" ? "bg-gray-100 text-gray-500" : "bg-amber-50 text-amber-700"}`, children: connected ? `已连接 · ${conn.decks.length} 个牌组` : conn.state === "busy" ? "连接中…（Anki 弹窗时请点「是」）" : "未连接" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          disabled: conn.state === "busy",
          onClick: () => void connect(),
          className: "rounded-lg border border-gray-300 px-2.5 py-1 text-xs hover:bg-gray-50 disabled:opacity-50",
          children: connected ? "刷新" : "连接 Anki"
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mb-3 text-xs leading-relaxed text-gray-500", children: [
      "划词工具栏的「Anki」按钮会高亮选中文字，并按下面的设置新建一张卡片（只放选中的文字和来源，不调用 AI）。需要电脑上开着 Anki，并安装",
      " ",
      /* @__PURE__ */ jsxRuntimeExports.jsx("a", { className: "text-[#2563EB] hover:underline", href: "https://ankiweb.net/shared/info/2055492159", target: "_blank", rel: "noreferrer", children: "AnkiConnect" }),
      " ",
      "插件（Anki → 工具 → 插件 → 获取插件，代码 ",
      /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "rounded bg-gray-100 px-1", children: "2055492159" }),
      "，装完重启 Anki）。"
    ] }),
    conn.state === "error" && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mb-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-700", children: conn.error }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-3 grid grid-cols-[72px_1fr] items-center gap-2 text-sm", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "text-gray-600", children: "牌组" }),
      connected && newDeck === null ? /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "select",
        {
          value: deck,
          className: input,
          onChange: (e) => e.target.value === "\0new" ? setNewDeck("") : update({ ankiDeck: e.target.value }),
          children: [
            deckOptions.map((d) => /* @__PURE__ */ jsxRuntimeExports.jsxs("option", { value: d, children: [
              d,
              conn.decks.includes(d) ? "" : "（将自动创建）"
            ] }, d)),
            /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "\0new", children: "＋ 新建牌组…" })
          ]
        }
      ) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex gap-2", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            autoFocus: newDeck !== null,
            className: `${input} flex-1`,
            placeholder: "牌组名称，可用 :: 表示子牌组，如 英语::MarkRead",
            value: newDeck ?? settings.ankiDeck ?? "",
            onChange: (e) => newDeck !== null ? setNewDeck(e.target.value) : update({ ankiDeck: e.target.value })
          }
        ),
        newDeck !== null && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              className: "rounded-lg bg-[#2563EB] px-3 text-xs text-white disabled:opacity-50",
              disabled: !newDeck.trim(),
              onClick: () => {
                update({ ankiDeck: newDeck.trim() });
                setNewDeck(null);
              },
              children: "确定"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "rounded-lg border border-gray-300 px-3 text-xs", onClick: () => setNewDeck(null), children: "取消" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "text-gray-600", children: "笔记类型" }),
      connected ? /* @__PURE__ */ jsxRuntimeExports.jsxs("select", { value: settings.ankiModel ?? "", className: input, onChange: (e) => update({ ankiModel: e.target.value }), children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("option", { value: "", children: [
          "自动（",
          conn.autoModel ?? "templateHighlight",
          "）"
        ] }),
        conn.models.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: m, children: m }, m))
      ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          className: input,
          value: settings.ankiModel ?? "",
          placeholder: "留空自动用 templateHighlight（没有时用「问答题 / Basic」）",
          onChange: (e) => update({ ankiModel: e.target.value })
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "text-gray-600", children: "标签" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          className: input,
          value: settings.ankiTags ?? DEFAULT_TAGS,
          placeholder: "空格分隔，可留空",
          onChange: (e) => update({ ankiTags: e.target.value })
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "rounded-xl border border-gray-200 p-3", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex items-center", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("h3", { className: "text-[13px] font-medium", children: [
          "卡片模板",
          model ? ` · ${model}` : ""
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
        model && settings.ankiFields?.[model] && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: resetTemplates, className: "text-xs text-gray-500 hover:text-[#2563EB]", children: "恢复默认" })
      ] }),
      !connected ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-xs text-gray-400", children: "连接 Anki 后，可以在这里给笔记类型的每个字段设置内容。默认：叫 Content / Source 的字段分别放选中的文字和来源；没有这两个名字时，第一个字段放选中的文字，第二个字段放来源。" }) : !fields.length ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-xs text-gray-400", children: "读取字段中…" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "space-y-2", children: fields.map((f, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "mb-0.5 block text-xs text-gray-600", children: [
          f,
          i === 0 ? "（卡片正面，不能为空）" : ""
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "textarea",
          {
            rows: f === fields[0] ? 1 : 2,
            value: templates[f] ?? "",
            onChange: (e) => setTemplate(f, e.target.value),
            placeholder: "留空则这个字段不填",
            className: "w-full rounded-lg border border-gray-300 px-2.5 py-1.5 font-mono text-[12px] outline-none focus:border-[#2563EB]"
          }
        )
      ] }, f)) }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-2 flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-gray-500", children: [
        ANKI_PLACEHOLDERS.map(([k, desc]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "rounded bg-gray-100 px-1 text-[#2563EB]", children: k }),
          " ",
          desc
        ] }, k)),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
          "可以写 HTML，如 ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "rounded bg-gray-100 px-1", children: "<hr>" }),
          " ",
          /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "rounded bg-gray-100 px-1", children: "<br>" })
        ] })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-2 text-xs text-gray-400", children: "同一牌组里已经有相同正面的卡片时不会重复添加。改完记得点页面底部的「保存设置」。" })
  ] });
}
function ImportSection() {
  const input2 = reactExports.useRef(null);
  const [busy, setBusy] = reactExports.useState("");
  const [over, setOver] = reactExports.useState(false);
  const [result, setResult] = reactExports.useState();
  const run = async (files) => {
    if (busy || !files.length) return;
    setResult(void 0);
    setBusy("正在导入…");
    try {
      setResult(await importFiles(files, void 0, setBusy));
    } catch (e) {
      setResult({ message: `导入失败：${e instanceof Error ? e.message : String(e)}`, failed: true });
    } finally {
      setBusy("");
    }
  };
  const show = (id) => {
    if (window.parent !== window) window.parent.postMessage({ source: "markread-settings", type: "open-page", id }, location.origin);
    else void openSavedPages();
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4 rounded-2xl border border-gray-200 bg-white p-5", "data-import": true, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "导入 PDF / 电子书" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        disabled: !!busy,
        onClick: () => input2.current?.click(),
        onDragOver: (e) => {
          if (e.dataTransfer.types.includes("Files")) {
            e.preventDefault();
            e.dataTransfer.dropEffect = "copy";
            setOver(true);
          }
        },
        onDragLeave: () => setOver(false),
        onDrop: (e) => {
          e.preventDefault();
          setOver(false);
          void run(e.dataTransfer.files);
        },
        className: `w-full rounded-xl border border-dashed px-4 py-6 text-sm disabled:opacity-60 ${over ? "border-[#2563EB] bg-[#EFF4FE] text-[#2563EB]" : "border-gray-300 text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]"}`,
        children: busy || "点这里选择文件，或把文件拖进来（可多选）"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "input",
      {
        ref: input2,
        type: "file",
        accept: IMPORT_ACCEPT,
        multiple: true,
        hidden: true,
        onChange: (e) => {
          void run([...e.target.files ?? []]);
          e.target.value = "";
        }
      }
    ),
    result && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: `mt-3 text-sm ${result.failed ? "text-red-600" : "text-emerald-600"}`, children: [
      result.message,
      result.lastId && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ml-2 text-[#2563EB] hover:underline", onClick: () => show(result.lastId), children: "去看看 →" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-3 text-xs text-gray-400", children: "支持 PDF、EPUB、MOBI、AZW3、FB2、CBZ。导入后在稍后阅读的 Inbox 和「PDF / 电子书」里，并同步到 Google Drive。" })
  ] });
}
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
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-[13px] text-gray-500", children: "导入文件、模型服务、同步和工具栏；改动后点最下面的「保存设置」生效" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(ImportSection, {}),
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
    /* @__PURE__ */ jsxRuntimeExports.jsx(AnkiSettings, { settings, update }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-1 flex items-center justify-between", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "text-sm font-semibold", children: "划词工具栏" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: resetActions, className: "text-xs text-gray-500 hover:text-[#2563EB]", children: "恢复默认" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mb-3 text-xs text-gray-500", children: [
        "自定义划词后弹出的按钮和它们的提示词。占位符：",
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
              title: "高亮选中文字，并在 Anki 里新建一张卡片：选中的文字 + 来源（设置见上方「Anki」一节）",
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
class Guard extends reactExports.Component {
  state = {};
  static getDerivedStateFromError(error) {
    return { error };
  }
  render() {
    if (!this.state.error) return this.props.children;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mx-auto max-w-xl p-8 text-sm text-gray-700", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { className: "mb-2 text-base font-semibold", children: "设置页出错了" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("pre", { className: "mb-3 whitespace-pre-wrap break-words text-xs text-red-600", children: String(this.state.error.stack || this.state.error.message || this.state.error) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "rounded-lg border px-3 py-1.5", onClick: () => location.reload(), children: "重新加载" })
    ] });
  }
}
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(Guard, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(Settings, {}) }) })
);
