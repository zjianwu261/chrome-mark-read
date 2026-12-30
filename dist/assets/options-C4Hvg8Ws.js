import "./modulepreload-polyfill-DaKOjhqt.js";
import { r as reactExports, j as jsxRuntimeExports, a as articleIds, g as getArticle, L as LOCAL_HL_PREFIX, T as TOMBSTONES_KEY, b as putArticle, c as clientExports } from "./idb-ufl7348O.js";
import { b as buildCleanHtml, a as buildZip, r as readZip, p as parsePageHtml, o as ocrProviderLabel, I as IMPORT_ACCEPT, l as loadOcrConfig, O as OCR_CONFIG_KEY, i as importFiles, M as MINERU_MODELS, c as MISTRAL_OCR_MODEL, d as MINERU_BASE, e as MISTRAL_OCR_BASE, s as saveOcrConfig, C as CUSTOM_CLIENT_ID_KEY, W as WEBDAV_CONFIG_KEY, D as DEEPSEEK_MODELS, f as OPENAI_MODELS, g as OLLAMA_MODELS, h as OLLAMA_BASE_URL, j as providerLabel } from "./drive-DiInlDW2.js";
import { l as listHistory, m as mergeHistory, p as putHistory, s as softDeleteHistory, H as HISTORY_REV_KEY, g as getSettings, d as defaultActions, a as saveSettings } from "./history-7GHG0gtK.js";
import { l as listPages, n as normalizePage, B as BOOK_MIME, e as editPages, i as isFileEntry, f as findSamePage } from "./pages-Bb27ehRx.js";
import { S as SHELVES_KEY, R as READ_POS_PREFIX, J as JIANGUOYUN_URL } from "./webdav-LizOKVou.js";
import { M as MARKDOWN_CSS, a as Markdown } from "./Markdown-BhKcp7lp.js";
import { o as openSavedPages } from "./openSaved-3uJ6kg7k.js";
import "./preload-helper-DChMlIcJ.js";
import "./tagQueue-lCHsH8Ym.js";
function mergeMark(a, b) {
  const ta = a.updatedAt ?? 0;
  const tb = b.updatedAt ?? 0;
  let win = ta > tb ? a : tb > ta ? b : a.trunc && !b.trunc ? b : a;
  const lose = win === a ? b : a;
  if (win.trunc && !lose.trunc && lose.explain) {
    const { trunc: _t, ...rest } = win;
    win = { ...rest, explain: lose.explain };
  }
  return win;
}
function mergeHighlights(local, remote) {
  const marks = {};
  const tombstones = {};
  const urls = /* @__PURE__ */ new Set([...Object.keys(local.marks), ...Object.keys(remote.marks), ...Object.keys(local.tombstones), ...Object.keys(remote.tombstones)]);
  for (const url of urls) {
    const ids = /* @__PURE__ */ new Set([...Object.keys(local.marks[url] ?? {}), ...Object.keys(remote.marks[url] ?? {})]);
    const tomb = {};
    for (const id of /* @__PURE__ */ new Set([...Object.keys(local.tombstones[url] ?? {}), ...Object.keys(remote.tombstones[url] ?? {})])) {
      tomb[id] = Math.max(local.tombstones[url]?.[id] ?? 0, remote.tombstones[url]?.[id] ?? 0);
    }
    const out = {};
    for (const id of ids) {
      const l = local.marks[url]?.[id];
      const r = remote.marks[url]?.[id];
      const m = l && r ? mergeMark(l, r) : l ?? r;
      if ((tomb[id] ?? 0) > (m.updatedAt ?? 0)) continue;
      out[id] = m;
    }
    if (Object.keys(out).length) marks[url] = out;
    if (Object.keys(tomb).length) tombstones[url] = tomb;
  }
  return { version: 1, marks, tombstones };
}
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
const MIN_READ = 0.01;
function mergeReading(a, b) {
  const out = { ...a };
  for (const [id, e] of Object.entries(b)) {
    if (!e || !(Number(e.at) > 0)) continue;
    const cur = out[id];
    if (!cur || e.at > cur.at) out[id] = { ratio: Number(e.ratio) || 0, at: Number(e.at) };
  }
  return out;
}
const dec = new TextDecoder();
const stripLocalFlags = (p) => {
  const { pending: _p, uploadError: _e, fileTrashed: _f, driveFileId: _d, ...rest } = p;
  return rest;
};
const pageExt = (p) => p.kind === "pdf" ? "pdf" : p.kind === "ebook" ? p.format || "epub" : "html";
async function exportBackup(opts = {}) {
  opts.onProgress?.("正在读取文章列表…");
  const pages = (await listPages()).filter((p) => !p.deleted);
  let local = await articleIds().catch(() => /* @__PURE__ */ new Set());
  if (opts.includeRemote) {
    const missing = pages.filter((p) => p.driveFileId && !local.has(p.id));
    const dl = opts.downloadRemote ?? ((id) => chrome.runtime.sendMessage({ type: "PAGE_DOWNLOAD", id }).catch(() => ({ ok: false })));
    for (let i = 0; i < missing.length; i++) {
      opts.onProgress?.(`正在从云端下载未缓存内容 ${i + 1}/${missing.length}…`);
      await dl(missing[i].id).catch(() => {
      });
    }
    if (missing.length) local = await articleIds().catch(() => /* @__PURE__ */ new Set());
  }
  const entries = [];
  let files = 0;
  let missingFiles = 0;
  for (let i = 0; i < pages.length; i++) {
    const p = pages[i];
    if (i % 10 === 0) opts.onProgress?.(`正在打包文章与文件 ${i + 1}/${pages.length}…`);
    const art = await getArticle(p.id).catch(() => void 0);
    if (!art) {
      missingFiles++;
      continue;
    }
    const ext = pageExt(p);
    const path = `pages/${p.id}.${ext}`;
    if (art.pdf) {
      entries.push({ name: path, data: new Uint8Array(await art.pdf.arrayBuffer()) });
      files++;
    } else if (art.book) {
      entries.push({ name: path, data: new Uint8Array(await art.book.arrayBuffer()) });
      files++;
    } else {
      entries.push({ name: path, data: buildCleanHtml(art) });
      files++;
    }
  }
  opts.onProgress?.("正在打包高亮、阅读进度与查询记录…");
  const all = await chrome.storage.local.get(null);
  const marks = {};
  let highlightCount = 0;
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(LOCAL_HL_PREFIX)) continue;
    const rec = v;
    marks[k.slice(LOCAL_HL_PREFIX.length)] = rec;
    highlightCount += Object.keys(rec).length;
  }
  const tombstones = all[TOMBSTONES_KEY] ?? {};
  const hlFile = { version: 1, marks, tombstones };
  const pos = {};
  const posPrefix = READ_POS_PREFIX + "saved:";
  for (const [k, v] of Object.entries(all)) {
    if (!k.startsWith(posPrefix)) continue;
    const r = v;
    if (r && Number(r.ratio) > MIN_READ && Number(r.at) > 0) pos[k.slice(posPrefix.length)] = { ratio: Number(r.ratio), at: Number(r.at) };
  }
  const readingFile = { version: 1, pos };
  const history = (await listHistory().catch(() => [])).filter((h) => !h.deleted);
  const shelves = all[SHELVES_KEY] ?? {};
  const exportedAt = (/* @__PURE__ */ new Date()).toISOString();
  const stats = { pages: pages.length, files, missingFiles, highlights: highlightCount, history: history.length };
  entries.unshift(
    { name: "manifest.json", data: JSON.stringify({ version: 1, exportedAt, stats }, null, 2) },
    { name: "pages.json", data: JSON.stringify({ version: 1, records: pages.map(stripLocalFlags) }) },
    { name: "highlights.json", data: JSON.stringify(hlFile) },
    { name: "reading.json", data: JSON.stringify(readingFile) },
    { name: "history.json", data: JSON.stringify({ version: 1, records: history }) },
    { name: "shelves.json", data: JSON.stringify(shelves) }
  );
  opts.onProgress?.("正在生成压缩包…");
  const zipBytes = buildZip(entries);
  const blob = new Blob([zipBytes], { type: "application/zip" });
  const day = exportedAt.slice(0, 10);
  return { blob, filename: `MarkRead-backup-${day}.zip`, stats };
}
function readJson(files, name) {
  const bytes = files.get(name);
  if (!bytes) return void 0;
  try {
    return JSON.parse(dec.decode(bytes));
  } catch {
    return void 0;
  }
}
async function importBackup(input2, opts = {}) {
  opts.onProgress?.("正在解析备份文件…");
  const files = await readZip(input2);
  const pagesData = readJson(files, "pages.json");
  const hlData = readJson(files, "highlights.json");
  const readingData = readJson(files, "reading.json");
  const historyData = readJson(files, "history.json");
  const shelvesData = readJson(files, "shelves.json");
  if (!pagesData && !hlData && !historyData && !readingData) {
    throw new Error("这不是有效的 MarkRead 备份文件（缺少 pages.json 等数据）");
  }
  let pagesAdded = 0;
  let pagesUpdated = 0;
  let filesRestored = 0;
  const now = Date.now();
  const incomingPages = (pagesData?.records ?? []).map(normalizePage).filter((p) => !!p && !p.deleted);
  const restoredIds = /* @__PURE__ */ new Set();
  for (let i = 0; i < incomingPages.length; i++) {
    const p = incomingPages[i];
    if (i % 10 === 0) opts.onProgress?.(`正在导入文章与文件 ${i + 1}/${incomingPages.length}…`);
    const ext = pageExt(p);
    const raw = files.get(`pages/${p.id}.${ext}`);
    if (!raw) continue;
    if (p.kind === "pdf") {
      await putArticle({ id: p.id, title: p.title, url: p.url, siteName: p.siteName, byline: p.byline ?? "", content: "", savedAt: p.savedAt, pdf: new Blob([raw], { type: "application/pdf" }) });
      restoredIds.add(p.id);
      filesRestored++;
    } else if (p.kind === "ebook") {
      const fmt = p.format || "epub";
      await putArticle({ id: p.id, title: p.title, url: p.url, siteName: p.siteName, byline: p.byline ?? "", content: "", savedAt: p.savedAt, book: new Blob([raw], { type: BOOK_MIME[fmt] ?? "application/octet-stream" }) });
      restoredIds.add(p.id);
      filesRestored++;
    } else {
      const htmlText = dec.decode(raw);
      const parsed = parsePageHtml(htmlText);
      await putArticle({
        id: p.id,
        title: parsed?.title || p.title,
        url: parsed?.url || p.url,
        siteName: parsed?.siteName ?? p.siteName,
        byline: parsed?.byline ?? p.byline ?? "",
        content: parsed ? parsed.content : htmlText,
        savedAt: parsed?.savedAt || p.savedAt
      });
      restoredIds.add(p.id);
      filesRestored++;
    }
  }
  if (incomingPages.length) {
    await editPages((current) => {
      const byId = new Map(current.map((p) => [p.id, p]));
      for (const inc of incomingPages) {
        const clean = stripLocalFlags(inc);
        const existing = byId.get(inc.id) ?? (!isFileEntry(inc) && inc.url ? findSamePage([...byId.values()], inc.url) : void 0);
        const hasFile = restoredIds.has(inc.id);
        if (!existing || existing.deleted) {
          byId.set(inc.id, { ...clean, ...hasFile ? { pending: true } : {}, updatedAt: Math.max(now, inc.updatedAt || 0) });
          pagesAdded++;
        } else if ((inc.updatedAt || 0) > (existing.updatedAt || 0) || hasFile && !existing.driveFileId) {
          const merged = {
            ...existing,
            ...clean,
            id: existing.id,
            driveFileId: existing.driveFileId,
            ...hasFile && existing.id === inc.id ? { pending: true } : {},
            updatedAt: Math.max(now, inc.updatedAt || 0, existing.updatedAt || 0)
          };
          byId.set(existing.id, merged);
          pagesUpdated++;
        }
      }
      return [...byId.values()].sort((a, b) => (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
    });
  }
  let highlightsMerged = 0;
  if (hlData?.marks || hlData?.tombstones) {
    opts.onProgress?.("正在合并高亮与笔记…");
    const all = await chrome.storage.local.get(null);
    const localMarks = {};
    for (const [k, v] of Object.entries(all)) if (k.startsWith(LOCAL_HL_PREFIX)) localMarks[k.slice(LOCAL_HL_PREFIX.length)] = v;
    const localFull = { marks: localMarks, tombstones: all[TOMBSTONES_KEY] ?? {} };
    const remoteFull = { marks: hlData.marks ?? {}, tombstones: hlData.tombstones ?? {} };
    const merged = mergeHighlights(localFull, remoteFull);
    const writes = { [TOMBSTONES_KEY]: merged.tombstones };
    for (const [url, rec] of Object.entries(merged.marks)) {
      writes[LOCAL_HL_PREFIX + url] = rec;
      highlightsMerged += Object.keys(rec).length;
    }
    await chrome.storage.local.set(writes);
  }
  if (readingData?.pos) {
    const posPrefix = READ_POS_PREFIX + "saved:";
    const all = await chrome.storage.local.get(null);
    const localPos = {};
    for (const [k, v] of Object.entries(all)) {
      if (!k.startsWith(posPrefix)) continue;
      const r = v;
      if (r && Number(r.ratio) > MIN_READ && Number(r.at) > 0) localPos[k.slice(posPrefix.length)] = { ratio: Number(r.ratio), at: Number(r.at) };
    }
    const mergedPos = mergeReading(localPos, readingData.pos);
    const writes = {};
    for (const [id, e] of Object.entries(mergedPos)) {
      if (e.ratio > MIN_READ) writes[posPrefix + id] = { ratio: e.ratio, at: e.at };
    }
    if (Object.keys(writes).length) await chrome.storage.local.set(writes);
  }
  let historyMerged = 0;
  if (historyData?.records?.length) {
    opts.onProgress?.("正在合并查询记录…");
    const merged = mergeHistory(await listHistory().catch(() => []), historyData.records);
    await putHistory(merged);
    historyMerged = historyData.records.length;
  }
  if (shelvesData && (shelvesData.star?.length || shelvesData.archive?.length)) {
    const cur = (await chrome.storage.local.get(SHELVES_KEY))[SHELVES_KEY] ?? {};
    const next = {
      star: [.../* @__PURE__ */ new Set([...cur.star ?? [], ...shelvesData.star ?? []])],
      archive: [.../* @__PURE__ */ new Set([...cur.archive ?? [], ...shelvesData.archive ?? []])]
    };
    await chrome.storage.local.set({ [SHELVES_KEY]: next });
  }
  void chrome.runtime?.sendMessage?.({ type: "DRIVE_SYNC_NOW" })?.catch?.(() => {
  });
  return { pagesAdded, pagesUpdated, filesRestored, highlightsMerged, historyMerged };
}
function BackupSection({ connected }) {
  const [includeRemote, setIncludeRemote] = reactExports.useState(true);
  const [busy, setBusy] = reactExports.useState(false);
  const [status, setStatus] = reactExports.useState();
  const fileRef = reactExports.useRef(null);
  const onExport = async () => {
    setBusy(true);
    setStatus({ text: "准备导出…" });
    try {
      const { blob, filename, stats } = await exportBackup({
        includeRemote: connected && includeRemote,
        onProgress: (text) => setStatus({ text })
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1e4);
      const mb = (blob.size / (1024 * 1024)).toFixed(2);
      setStatus({
        text: `已导出 ${filename}（${mb} MB）：${stats.pages} 篇文章/笔记（含 ${stats.files} 份正文文件${stats.missingFiles ? `，${stats.missingFiles} 篇未下载` : ""}）、${stats.highlights} 条高亮、${stats.history} 条查询记录。`
      });
    } catch (e) {
      setStatus({ text: `导出失败：${e instanceof Error ? e.message : String(e)}`, error: true });
    } finally {
      setBusy(false);
    }
  };
  const onImport = async (file) => {
    setBusy(true);
    setStatus({ text: `正在导入 ${file.name}…` });
    try {
      const stats = await importBackup(await file.arrayBuffer(), {
        onProgress: (text) => setStatus({ text })
      });
      setStatus({
        text: `导入完成：新增 ${stats.pagesAdded} 篇、更新 ${stats.pagesUpdated} 篇（恢复 ${stats.filesRestored} 份正文/文件）、合并 ${stats.highlightsMerged} 条高亮、${stats.historyMerged} 条查询记录${connected ? "，正在同步到当前云盘。" : "（连接云盘后自动上传）。"}`
      });
    } catch (e) {
      setStatus({ text: `导入失败：${e instanceof Error ? e.message : String(e)}`, error: true });
    } finally {
      setBusy(false);
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-2 text-sm font-semibold", children: "备份与迁移（导出 / 导入）" }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mb-3 text-xs leading-relaxed text-gray-500", children: [
      "打包导出全部文章、贴图笔记、PDF、电子书、高亮、阅读进度和查询记录（标准 ",
      /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: ".zip" }),
      "）。切换不同账号或不同网盘时本机旧缓存会自动清空；如需把旧账号数据搬家到新网盘（如 Google Drive ↔ 坚果云），先在旧账号点「导出备份」，切到新账号后再「导入备份」即可完整迁移。"
    ] }),
    connected && /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "mb-3 flex items-center gap-2 text-xs text-gray-600", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "checkbox",
          className: "h-3.5 w-3.5 accent-[#2563EB]",
          checked: includeRemote,
          disabled: busy,
          onChange: (e) => setIncludeRemote(e.target.checked)
        }
      ),
      "导出前自动从云端下载本机未缓存的文章 / 文件（完整迁移推荐）"
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-wrap items-center gap-2 text-sm", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          type: "button",
          disabled: busy,
          onClick: () => void onExport(),
          className: "rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50",
          children: "导出备份（.zip）"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          type: "button",
          disabled: busy,
          onClick: () => fileRef.current?.click(),
          className: "rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50",
          children: "导入备份（.zip）"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          ref: fileRef,
          type: "file",
          accept: ".zip,application/zip",
          className: "hidden",
          onChange: (e) => {
            const f = e.target.files?.[0];
            e.target.value = "";
            if (f) void onImport(f);
          }
        }
      )
    ] }),
    status && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: `mt-2.5 text-xs leading-relaxed ${status.error ? "text-red-600" : "text-gray-600"}`, role: "status", children: status.text })
  ] });
}
const FILTERS = [["all", "全部"], ["dict", "单词"], ["ai", "解释"]];
const dayOf = (iso) => new Date(iso).toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
const timeOf = (iso) => new Date(iso).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
const firstLine = (s) => (s ?? "").replace(/[#*`>_]/g, "").split("\n").find((l) => l.trim())?.trim().slice(0, 80) ?? "";
function toMarkdown(rows) {
  const out = ["# MarkRead 查询记录", "", `导出于 ${(/* @__PURE__ */ new Date()).toLocaleString("zh-CN")}，共 ${rows.length} 条`, ""];
  let day = "";
  for (const r of rows) {
    const d = dayOf(r.at);
    if (d !== day) {
      day = d;
      out.push(`## ${d}`, "");
    }
    out.push(
      `### ${(r.text ?? "").replace(/\s+/g, " ").slice(0, 120)}`,
      "",
      `${r.action} · ${timeOf(r.at)}${r.title || r.url ? ` · [${r.title || r.url}](${r.url})` : ""}`,
      "",
      (r.answer ?? "").trim(),
      ""
    );
  }
  return out.join("\n");
}
function Row({ r, onOpen, onDelete }) {
  const [open, setOpen] = reactExports.useState(true);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("li", { className: "rounded-xl border border-gray-200 bg-white p-3", "data-history": r.id, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-start gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "min-w-0 flex-1", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "text-sm font-medium break-words", children: (r.text ?? "").length > 160 ? (r.text ?? "").slice(0, 160) + "…" : r.text }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-0.5 flex flex-wrap items-center gap-x-2 text-xs text-gray-500", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-gray-100 px-1.5 py-0.5", children: r.action }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: timeOf(r.at) }),
          (r.title || r.url) && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "max-w-[320px] truncate text-[#2563EB] hover:underline", onClick: onOpen, title: "在阅读模式中打开", children: r.title || r.url })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onDelete, className: "flex-none rounded-lg border border-gray-200 px-2 py-1 text-xs text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600", children: "删除" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { open: true, className: "mt-1.5", onToggle: (e) => setOpen(e.currentTarget.open), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("summary", { className: "cursor-pointer text-xs text-gray-500", children: [
        open ? "" : `${firstLine(r.answer)}… `,
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-[#2563EB]", children: open ? "收起" : "展开" })
      ] }),
      open && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mt-1 text-sm", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Markdown, { text: r.answer }) })
    ] })
  ] });
}
function HistoryList({ q, openReader }) {
  const [rows, setRows] = reactExports.useState([]);
  const [filter, setFilter] = reactExports.useState("all");
  reactExports.useEffect(() => {
    const load = () => void listHistory().then((all) => setRows(all.filter((r) => !r.deleted).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""))));
    load();
    const listener = (c, area) => {
      if (area === "local" && c[HISTORY_REV_KEY]) load();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);
  const shown = reactExports.useMemo(() => rows.filter((r) => (filter === "all" || r.kind === filter) && (!q || [r.text, r.answer, r.title].some((s) => (s ?? "").toLowerCase().includes(q)))), [rows, filter, q]);
  const days = reactExports.useMemo(() => {
    const m = /* @__PURE__ */ new Map();
    for (const r of shown) {
      const d = dayOf(r.at);
      m.set(d, [...m.get(d) ?? [], r]);
    }
    return [...m];
  }, [shown]);
  const exportMd = () => {
    const url = URL.createObjectURL(new Blob([toMarkdown(shown)], { type: "text/markdown;charset=utf-8" }));
    const name = `MarkRead-查询记录-${(/* @__PURE__ */ new Date()).toISOString().slice(0, 10)}.md`;
    void chrome.downloads.download({ url, filename: `MarkRead/${name}`, saveAs: false }).finally(() => setTimeout(() => URL.revokeObjectURL(url), 1e4));
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("style", { children: MARKDOWN_CSS }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-3 flex items-center gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "inline-flex gap-1 rounded-lg bg-gray-200/70 p-0.5", children: FILTERS.map(([id, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => setFilter(id),
          className: `rounded-md px-2.5 py-1 text-xs ${filter === id ? "bg-white font-medium shadow-sm" : "text-gray-500"}`,
          children: label
        },
        id
      )) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: exportMd,
          disabled: !shown.length,
          className: "rounded-lg border border-gray-300 bg-white px-3 py-1.5 text-xs hover:bg-gray-50 disabled:opacity-50",
          children: "导出 Markdown"
        }
      )
    ] }),
    days.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-20 text-center text-sm text-gray-400", children: q ? "没有匹配的记录" : "还没有查询记录。在网页上用「解释」或「词典」查询后会自动出现在这里。" }) : days.map(([day, list]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("h3", { className: "mb-1.5 text-xs font-semibold text-gray-500", children: [
        day,
        "（",
        list.length,
        "）"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "space-y-2", children: list.map((r) => /* @__PURE__ */ jsxRuntimeExports.jsx(Row, { r, onOpen: () => openReader(r.url, r.title), onDelete: () => void softDeleteHistory(r.id) }, r.id)) })
    ] }, day))
  ] });
}
function HistorySection() {
  const [open, setOpen] = reactExports.useState(false);
  const [q, setQ] = reactExports.useState("");
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { className: "mb-4 rounded-xl border border-gray-200", onToggle: (e) => setOpen(e.currentTarget.open), "data-history-section": true, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("summary", { className: "cursor-pointer px-3 py-2 text-sm text-[#2563EB]", children: "查看查询记录" }),
    open && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "max-h-[480px] overflow-y-auto border-t border-gray-200 bg-[#F6F7F9] p-3", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "search",
          value: q,
          onChange: (e) => setQ(e.target.value),
          placeholder: "搜索查询记录…",
          className: "mb-3 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#2563EB]"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        HistoryList,
        {
          q: q.trim().toLowerCase(),
          openReader: (url, title) => void chrome.tabs.create({ url: chrome.runtime.getURL(`reader/index.html?url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`) })
        }
      )
    ] })
  ] });
}
function ImportSection() {
  const input2 = reactExports.useRef(null);
  const [busy, setBusy] = reactExports.useState("");
  const [over, setOver] = reactExports.useState(false);
  const [result, setResult] = reactExports.useState();
  const [ocrCfg, setOcrCfg] = reactExports.useState();
  const [pdfOcr, setPdfOcr] = reactExports.useState(false);
  reactExports.useEffect(() => {
    const load = () => void loadOcrConfig().then((cfg) => {
      setOcrCfg(cfg);
      if (!cfg) setPdfOcr(false);
    });
    load();
    const onChanged = (c, area) => {
      if (area === "local" && c[OCR_CONFIG_KEY]) load();
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);
  const run = async (files) => {
    if (busy || !files.length) return;
    setResult(void 0);
    setBusy("正在导入…");
    try {
      setResult(await importFiles(files, void 0, setBusy, { pdfOcr: pdfOcr && !!ocrCfg }));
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
    /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "导入 PDF / 电子书 / HTML" }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: `mb-3 flex items-start gap-2 text-xs ${ocrCfg ? "text-gray-700" : "text-gray-400"}`, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          type: "checkbox",
          className: "mt-0.5 h-4 w-4 accent-[#2563EB]",
          disabled: !ocrCfg || !!busy,
          checked: pdfOcr && !!ocrCfg,
          onChange: (e) => setPdfOcr(e.target.checked)
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
        "导入 PDF 时直接用 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("strong", { children: ocrCfg ? ocrProviderLabel(ocrCfg.provider) : "OCR" }),
        " 转成高还原 HTML 文章（保留图片、表格、公式，直接支持一键重点词汇标注）",
        !ocrCfg && " — 请先在下方填写 Mistral OCR 或 MinerU API Key"
      ] })
    ] }),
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
    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-3 text-xs text-gray-400", children: "支持 PDF、EPUB、MOBI、AZW3、FB2、CBZ 以及本地 HTML 文件（可保留内嵌图片与 MathML 公式）。导入后进入稍后阅读 Inbox，HTML 直接作为文章阅读并支持一键重点词汇标注，自动同步到云端。" })
  ] });
}
function OcrSettings() {
  const [provider, setProvider] = reactExports.useState("mistral");
  const [apiKey, setApiKey] = reactExports.useState("");
  const [model, setModel] = reactExports.useState("");
  const [baseUrl, setBaseUrl] = reactExports.useState("");
  const [savedCfg, setSavedCfg] = reactExports.useState();
  const [status, setStatus] = reactExports.useState("");
  reactExports.useEffect(() => {
    const sync = async () => {
      const cfg = await loadOcrConfig();
      setSavedCfg(cfg);
      if (cfg) {
        setProvider(cfg.provider);
        setApiKey(cfg.apiKey);
        setModel(cfg.model ?? "");
        setBaseUrl(cfg.baseUrl ?? "");
      }
    };
    void sync();
    const onChanged = (c, area) => {
      if (area === "local" && c[OCR_CONFIG_KEY]) void sync();
    };
    chrome.storage.onChanged.addListener(onChanged);
    return () => chrome.storage.onChanged.removeListener(onChanged);
  }, []);
  const switchProvider = (next) => {
    setProvider(next);
    setModel("");
    setBaseUrl("");
    setStatus("");
  };
  const save = async () => {
    if (!apiKey.trim()) {
      setStatus("请先填入 API Key / Token");
      return;
    }
    await saveOcrConfig({ provider, apiKey: apiKey.trim(), model: model.trim() || void 0, baseUrl: baseUrl.trim() || void 0 });
    setStatus(`已保存 ${ocrProviderLabel(provider)} 配置`);
    setTimeout(() => setStatus(""), 2500);
  };
  const clear = async () => {
    await saveOcrConfig(void 0);
    setApiKey("");
    setModel("");
    setBaseUrl("");
    setStatus("已清除 OCR 配置");
    setTimeout(() => setStatus(""), 2500);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4 rounded-2xl border border-gray-200 bg-white p-5", "data-ocr-settings": true, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex items-center justify-between gap-2", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "text-sm font-semibold", children: "PDF 高还原转网页（OCR）" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `rounded-full px-2.5 py-0.5 text-xs ${savedCfg ? "bg-emerald-50 text-emerald-700" : "bg-gray-100 text-gray-500"}`, children: savedCfg ? `已配置 ${ocrProviderLabel(savedCfg.provider)}` : "未配置" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mb-3 text-xs leading-relaxed text-gray-500", children: "将外部 PDF（含扫描版、双栏论文、英文期刊）高还原转成 HTML 文章，完整保留高清插图、表格与数学公式（原生 MathML），导入后即可直接一键标注英文重点词汇。凭据仅保存在本机。" }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mb-3 grid grid-cols-2 gap-2.5", children: [
      ["mistral", "Mistral OCR", "速度快、单次直出图文公式（console.mistral.ai）"],
      ["mineru", "MinerU 官方 API", "学术论文 / 复杂表格公式极强（mineru.net）"]
    ].map(([id, name, desc]) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
      "button",
      {
        type: "button",
        onClick: () => switchProvider(id),
        className: `rounded-xl border-2 p-3 text-left transition ${provider === id ? "border-[#2563EB] bg-[#EFF4FE]" : "border-gray-200 hover:border-gray-300"}`,
        children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "text-sm font-semibold", children: name }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mt-0.5 text-xs text-gray-500", children: desc })
        ]
      },
      id
    )) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "space-y-2.5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "mb-1 block text-xs text-gray-500", children: provider === "mineru" ? "MinerU API Token（在 mineru.net 官网 → API 管理申请）" : "Mistral API Key（在 console.mistral.ai → API Keys 申请）" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type: "password",
            value: apiKey,
            onChange: (e) => setApiKey(e.target.value),
            placeholder: provider === "mineru" ? "粘贴 MinerU Bearer Token" : "粘贴 Mistral API Key",
            className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
          }
        )
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "grid grid-cols-2 gap-2.5", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "mb-1 block text-xs text-gray-500", children: "模型版本（可选）" }),
          provider === "mineru" ? /* @__PURE__ */ jsxRuntimeExports.jsx(
            "select",
            {
              value: model || "vlm",
              onChange: (e) => setModel(e.target.value),
              className: "w-full rounded-lg border border-gray-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#2563EB]",
              children: MINERU_MODELS.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: m, children: m === "vlm" ? "vlm（高精度视觉，推荐）" : "pipeline（经典版面）" }, m))
            }
          ) : /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "text",
              value: model,
              onChange: (e) => setModel(e.target.value),
              placeholder: MISTRAL_OCR_MODEL,
              className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "mb-1 block text-xs text-gray-500", children: "自定义接口地址（可选）" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "text",
              value: baseUrl,
              onChange: (e) => setBaseUrl(e.target.value),
              placeholder: provider === "mineru" ? MINERU_BASE : MISTRAL_OCR_BASE,
              className: "w-full rounded-lg border border-gray-300 px-3 py-2 text-sm outline-none focus:border-[#2563EB]"
            }
          )
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-2 pt-1", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            type: "button",
            onClick: () => void save(),
            className: "rounded-lg bg-[#2563EB] px-4 py-1.5 text-sm font-medium text-white hover:bg-[#1D4ED8]",
            children: "保存 OCR 配置"
          }
        ),
        savedCfg && /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            type: "button",
            onClick: () => void clear(),
            className: "rounded-lg border border-gray-300 px-3 py-1.5 text-sm text-gray-600 hover:bg-gray-50",
            children: "清除"
          }
        ),
        status && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-xs text-emerald-600", children: status })
      ] })
    ] })
  ] });
}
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
  const [cloudTab, setCloudTab] = reactExports.useState("google");
  const [davUrl, setDavUrl] = reactExports.useState(JIANGUOYUN_URL);
  const [davUser, setDavUser] = reactExports.useState("");
  const [davPass, setDavPass] = reactExports.useState("");
  const [customClientId, setCustomClientId] = reactExports.useState("");
  const [clientSaved, setClientSaved] = reactExports.useState(false);
  const [copiedRedirect, setCopiedRedirect] = reactExports.useState(false);
  const redirectUri = chrome.identity?.getRedirectURL?.() ?? "";
  reactExports.useEffect(() => {
    const show = (s) => {
      if (!s) return;
      setDrive(s);
      if (s.connected && s.provider) setCloudTab(s.provider);
    };
    void chrome.storage.local.get(["driveState", CUSTOM_CLIENT_ID_KEY, WEBDAV_CONFIG_KEY]).then((d) => {
      show(d.driveState);
      setCustomClientId(String(d[CUSTOM_CLIENT_ID_KEY] ?? ""));
      const dav = d[WEBDAV_CONFIG_KEY];
      if (dav?.url) setDavUrl(dav.url);
      if (dav?.username) setDavUser(dav.username);
      if (dav?.password) setDavPass(dav.password);
    });
    const listener = (c, area) => {
      if (area === "local" && c.driveState) show(c.driveState.newValue);
      if (area === "local" && c[CUSTOM_CLIENT_ID_KEY]) setCustomClientId(String(c[CUSTOM_CLIENT_ID_KEY].newValue ?? ""));
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);
  const driveCall = async (type, extra) => {
    setDriveBusy(true);
    try {
      setDrive(await chrome.runtime.sendMessage({ type, ...extra }));
    } finally {
      setDriveBusy(false);
    }
  };
  const saveClientId = async () => {
    const val = customClientId.trim();
    if (val) await chrome.storage.local.set({ [CUSTOM_CLIENT_ID_KEY]: val });
    else await chrome.storage.local.remove(CUSTOM_CLIENT_ID_KEY);
    setCustomClientId(val);
    setClientSaved(true);
    setTimeout(() => setClientSaved(false), 2500);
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
        /* @__PURE__ */ jsxRuntimeExports.jsxs("h1", { className: "text-xl font-semibold", children: [
          "MarkRead 设置 ",
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "text-xs font-normal text-gray-400", children: [
            "v",
            chrome.runtime.getManifest().version
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-[13px] text-gray-500", children: "导入文件、模型服务、同步和工具栏；改动后点最下面的「保存设置」生效" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(ImportSection, {}),
    /* @__PURE__ */ jsxRuntimeExports.jsx(OcrSettings, {}),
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
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "查询记录与云同步（Google Drive / 坚果云）" }),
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
      /* @__PURE__ */ jsxRuntimeExports.jsx(HistorySection, {}),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-3 flex flex-wrap items-center gap-2 text-sm", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded-lg bg-gray-100 px-3 py-1.5", children: drive.connected ? `${providerLabel(drive.provider)}：${drive.status}${drive.email ? `（${drive.email}）` : ""}` : `云同步：${drive.status}` }),
        drive.connected && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: driveBusy, onClick: () => driveCall("DRIVE_SYNC_NOW"), className: "rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50", children: "立即同步" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: driveBusy, onClick: () => driveCall("DRIVE_DISCONNECT"), className: "rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50", children: "断开" })
        ] }),
        drive.lastSync && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "text-xs text-gray-500", children: [
          "上次同步：",
          new Date(drive.lastSync).toLocaleString("zh-CN")
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mb-3 grid grid-cols-2 gap-2.5", children: [
        ["google", "Google Drive", "免费 15 GB，手机版直连同步"],
        ["webdav", "坚果云 / WebDAV", "国内直连速度快，支持 NAS / Alist"]
      ].map(([id, name, desc]) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          type: "button",
          onClick: () => setCloudTab(id),
          className: `rounded-xl border-2 p-2.5 text-left transition ${cloudTab === id ? "border-[#2563EB] bg-[#EFF4FE]" : "border-gray-200 hover:border-gray-300"}`,
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-1.5 text-sm font-semibold", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: name }),
              drive.connected && (drive.provider ?? "google") === id && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-emerald-100 px-1.5 py-0.5 text-[10px] font-medium text-emerald-700", children: "使用中" })
            ] }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mt-0.5 text-xs text-gray-500", children: desc })
          ]
        },
        id
      )) }),
      cloudTab === "google" ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
        !drive.connected ? /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-wrap items-center gap-2 text-sm", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { disabled: driveBusy, onClick: () => driveCall("DRIVE_CONNECT"), className: "rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50", children: "连接 Google Drive" }),
          !customClientId.trim() && /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              disabled: driveBusy,
              onClick: () => driveCall("DRIVE_CONNECT", { mode: "web" }),
              className: "rounded-lg border border-gray-300 px-3 py-1.5 hover:bg-gray-50 disabled:opacity-50",
              title: "弹出 Google 登录窗口，选择任意 Google 账户登录（Edge / Brave 或非当前 Chrome 账户适用）",
              children: "选择其他 Google 账户"
            }
          )
        ] }) : (drive.provider ?? "google") !== "google" && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-xs text-amber-700", children: "当前正在使用坚果云同步；如需切换到 Google Drive，请先点上面的「断开」。" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { className: "mt-3 rounded-xl border border-gray-200 bg-gray-50/70 px-3 py-2 text-xs text-gray-600", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("summary", { className: "cursor-pointer select-none font-medium text-gray-700", children: [
            "高级：自定义 Google OAuth Client ID",
            customClientId.trim() ? "（已启用）" : "（可选）"
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-2 leading-relaxed text-gray-500", children: "留空时使用内置配置，支持任意已授权的 Google 账户登录。如果你想使用自己的 Google Cloud 项目，在控制台创建一个「Web 应用」类型的 OAuth 客户端 ID，并把下方重定向 URI 加入「已获授权的重定向 URI」，然后把 Client ID 填在这里：" }),
          redirectUri && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-2 flex items-center gap-2", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("code", { className: "min-w-0 flex-1 truncate rounded border border-gray-200 bg-white px-2 py-1 text-[11px] text-gray-700", title: redirectUri, children: redirectUri }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "button",
              {
                type: "button",
                onClick: () => {
                  void navigator.clipboard.writeText(redirectUri);
                  setCopiedRedirect(true);
                  setTimeout(() => setCopiedRedirect(false), 2e3);
                },
                className: "flex-none rounded border border-gray-300 bg-white px-2 py-1 text-[11px] hover:bg-gray-50",
                children: copiedRedirect ? "已复制 ✓" : "复制 URI"
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-2 flex items-center gap-2", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                type: "text",
                value: customClientId,
                onChange: (e) => {
                  setCustomClientId(e.target.value);
                  setClientSaved(false);
                },
                placeholder: "xxx.apps.googleusercontent.com（留空使用默认）",
                className: "min-w-0 flex-1 rounded-lg border border-gray-300 bg-white px-2.5 py-1.5 text-xs outline-none focus:border-[#2563EB]"
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", onClick: () => void saveClientId(), className: "flex-none rounded-lg bg-[#2563EB] px-3 py-1.5 text-xs text-white hover:bg-[#1D4ED8]", children: "保存" }),
            clientSaved && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-none text-emerald-600", children: "已保存 ✓" })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-1.5 text-[11px] text-gray-400", children: "切换 Client ID 后，请先点「断开」再重新连接 Google Drive；手机版（PWA）也需填入同一个项目下的 Web Client ID。" })
        ] })
      ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "space-y-2.5 text-sm", children: [
        drive.connected && (drive.provider ?? "google") !== "webdav" && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-xs text-amber-700", children: "当前正在使用 Google Drive 同步；如需切换到坚果云，请先点上面的「断开」。" }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "mb-1 block text-xs text-gray-500", children: "WebDAV 服务器地址" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "url",
              value: davUrl,
              onChange: (e) => setDavUrl(e.target.value),
              placeholder: JIANGUOYUN_URL,
              className: "w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "grid grid-cols-2 gap-2.5", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "mb-1 block text-xs text-gray-500", children: "坚果云账号（邮箱）" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                type: "text",
                value: davUser,
                onChange: (e) => setDavUser(e.target.value),
                placeholder: "name@example.com",
                autoComplete: "username",
                className: "w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("label", { className: "mb-1 block text-xs text-gray-500", children: "应用密码（非登录密码）" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx(
              "input",
              {
                type: "password",
                value: davPass,
                onChange: (e) => setDavPass(e.target.value),
                placeholder: "16 位应用密码",
                autoComplete: "current-password",
                className: "w-full rounded-lg border border-gray-300 px-3 py-1.5 text-sm outline-none focus:border-[#2563EB]"
              }
            )
          ] })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-wrap items-center gap-2", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              type: "button",
              disabled: driveBusy || drive.connected && (drive.provider ?? "google") !== "webdav",
              onClick: () => driveCall("WEBDAV_CONNECT", { config: { url: davUrl, username: davUser, password: davPass } }),
              className: "rounded-lg bg-[#2563EB] px-3 py-1.5 text-white hover:bg-[#1D4ED8] disabled:opacity-50",
              children: drive.connected && drive.provider === "webdav" ? "更新并重新连接" : "连接坚果云"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-xs text-gray-400", children: "在坚果云网页版「账户信息 → 安全选项 → 第三方应用管理」添加应用获取密码" })
        ] })
      ] }),
      drive.lastError && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-2 text-xs text-red-600", children: drive.lastError }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-3 text-xs text-gray-400", children: [
        "保存的正文和笔记（",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: "MarkRead/pages" }),
        "）、查询记录和带笔记/解释的高亮都存放在你所选网盘的 ",
        /* @__PURE__ */ jsxRuntimeExports.jsx("code", { children: "MarkRead" }),
        " 文件夹中。 每 15 分钟、改动后约 20 秒、启动时以及点「立即同步」时同步；未连接时保存的正文会先暂存在本机，首次连接后自动上传。切换到其他账号或网盘时，会自动清空本机旧账号缓存并拉取新账号数据（不影响旧账号云端文件）。"
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(BackupSection, { connected: drive.connected }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-6 rounded-2xl border border-gray-200 bg-white p-5", "data-auto-tag": true, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "mb-3 text-sm font-semibold", children: "AI 标签" }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "flex items-center gap-2 text-sm", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("input", { type: "checkbox", className: "h-4 w-4 accent-[#2563EB]", checked: settings.autoTag !== false, onChange: (e) => update({ autoTag: e.target.checked }) }),
        "保存或导入新文章后自动打主题标签"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-3 text-xs text-gray-400", children: "用上面选的模型，每篇 1–3 个标签，优先用你已有的标签。文章的标题、来源、开头约 240 字（PDF 和电子书约 600 字，含书名、简介和目录），以及已有标签和部分文章标题会发给该模型服务。以前的文章可以在稍后阅读的「标签」里一次打完。没打成的（没网、Key 无效、余额不足等）会自动再试，原因显示在稍后阅读的列表上方。" })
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
