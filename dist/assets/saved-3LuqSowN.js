const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./bookToHtml-C_RKp32F.js","./view-CwOrNA2S.js","./preload-helper-BbOs9S9B.js"])))=>i.map(i=>d[i]);
var __defProp = Object.defineProperty;
var __defNormalProp = (obj, key, value) => key in obj ? __defProp(obj, key, { enumerable: true, configurable: true, writable: true, value }) : obj[key] = value;
var __publicField = (obj, key, value) => __defNormalProp(obj, typeof key !== "symbol" ? key + "" : key, value);
import { r as reactExports, j as jsxRuntimeExports, c as clientExports } from "./client-C0CDresp.js";
/* empty css               */
import { _ as __vitePreload } from "./preload-helper-BbOs9S9B.js";
import { n as normalizeUrl, i as isDocEntry, a as BOOK_ACCEPT, b as fileBadge, c as isFileEntry, m as migratePages, l as listPages, d as bookFormat, B as BOOK_MIME, e as editPages } from "./pages-BU7vzBuP.js";
import { M as MARKDOWN_CSS, s as softDeleteHistory, l as listHistory, H as HISTORY_REV_KEY, a as Markdown, p as putHistory } from "./Markdown-DjJw-V-8.js";
import { g as getArticle, e as editHighlights, a as putArticle, b as deleteArticle, L as LOCAL_HL_PREFIX } from "./idb-DAQptKq1.js";
import { D as DEFAULT_PREFS, l as loadPrefs, o as onPrefsChanged, S as SIZE, W as WIDTHS, T as THEMES, b as savePrefs, s as setRating, c as setArchived, m as moveToFolder, F as FOLDER_MAX, e as deleteFolder, r as renameFolder, f as createFolder, R as ResizeHandle, d as READ_DONE, a as Stars, g as getFolders, h as READ_POS_PREFIX } from "./ResizeHandle-DeQkmE5P.js";
const FILTERS = [["all", "全部"], ["dict", "单词"], ["ai", "解释"]];
const dayOf = (iso) => new Date(iso).toLocaleDateString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit" });
const timeOf = (iso) => new Date(iso).toLocaleTimeString("zh-CN", { hour: "2-digit", minute: "2-digit" });
const firstLine = (s) => {
  var _a;
  return ((_a = (s ?? "").replace(/[#*`>_]/g, "").split("\n").find((l) => l.trim())) == null ? void 0 : _a.trim().slice(0, 80)) ?? "";
};
function toMarkdown(rows) {
  const out = ["# MarkRead 查询记录", "", `导出于 ${(/* @__PURE__ */ new Date()).toLocaleString("zh-CN")}，共 ${rows.length} 条`, ""];
  let day2 = "";
  for (const r of rows) {
    const d = dayOf(r.at);
    if (d !== day2) {
      day2 = d;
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
function HistoryTab({ q, openReader }) {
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
    days.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-20 text-center text-sm text-gray-400", children: q ? "没有匹配的记录" : "还没有查询记录。在网页上用「解释」或「词典」查询后会自动出现在这里。" }) : days.map(([day2, list]) => /* @__PURE__ */ jsxRuntimeExports.jsxs("section", { className: "mb-4", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("h3", { className: "mb-1.5 text-xs font-semibold text-gray-500", children: [
        day2,
        "（",
        list.length,
        "）"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "space-y-2", children: list.map((r) => /* @__PURE__ */ jsxRuntimeExports.jsx(Row, { r, onOpen: () => openReader(r.url, r.title), onDelete: () => void softDeleteHistory(r.id) }, r.id)) })
    ] }, day2))
  ] });
}
function ReaderControls({ onOpenSettings }) {
  const [prefs, setPrefs] = reactExports.useState(DEFAULT_PREFS);
  reactExports.useEffect(() => {
    void loadPrefs().then(setPrefs);
    return onPrefsChanged(setPrefs);
  }, []);
  const update = (patch) => {
    const next = { ...prefs, ...patch };
    setPrefs(next);
    void savePrefs(next);
  };
  const chip = (on) => `border border-gray-200 px-2 py-1 text-[12px] disabled:opacity-40 ${on ? "bg-gray-100 font-medium" : "bg-white hover:bg-gray-50"}`;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex-none space-y-2 border-t border-gray-200 bg-white px-4 py-3", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-1.5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "flex", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: `${chip(prefs.font === "sans")} rounded-l-md`, onClick: () => update({ font: "sans" }), children: "无衬线" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: `${chip(prefs.font === "serif")} -ml-px rounded-r-md`, style: { fontFamily: "serif" }, onClick: () => update({ font: "serif" }), children: "衬线" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: `${chip(false)} w-8 rounded-md`, disabled: prefs.size <= SIZE.min, onClick: () => update({ size: prefs.size - 1 }), title: "缩小", children: "A−" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "w-6 text-center text-[11px] text-gray-500", children: prefs.size }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: `${chip(false)} w-8 rounded-md`, disabled: prefs.size >= SIZE.max, onClick: () => update({ size: prefs.size + 1 }), title: "放大", children: "A+" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-1.5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex", role: "group", "aria-label": "正文宽度", title: "正文宽度", children: Object.keys(WIDTHS).map((w, i, all) => /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: `${chip(prefs.width === w)} ${i === 0 ? "rounded-l-md" : i === all.length - 1 ? "rounded-r-md" : ""} ${i ? "-ml-px" : ""}`,
          onClick: () => update({ width: w }),
          children: WIDTHS[w].label
        },
        w
      )) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: `${chip(prefs.sidebar)} rounded-md`,
          title: "显示/隐藏右侧批注栏（窗口足够宽时）",
          onClick: () => update({ sidebar: !prefs.sidebar }),
          children: "批注栏"
        }
      )
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-1.5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: onOpenSettings,
          title: "设置",
          "aria-label": "设置",
          className: "rounded-md border border-gray-200 bg-white px-2 py-1 text-[14px] leading-none text-gray-600 hover:bg-gray-50",
          children: "⚙"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
      Object.keys(THEMES).map((t) => /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => update({ theme: t }),
          title: THEMES[t].label,
          "aria-label": THEMES[t].label,
          className: "h-6 w-6 rounded-full border-2",
          style: { background: THEMES[t].swatch, borderColor: prefs.theme === t ? "#2563eb" : "#c7c7cc" }
        },
        t
      ))
    ] })
  ] });
}
const api = () => chrome.readingList;
async function listReadingList() {
  const rl = api();
  if (!rl) throw new Error("这个版本的 Chrome 不支持读取阅读清单（需要 Chrome 120 或更新版本）。");
  return (await rl.query({})).sort((a, b) => b.creationTime - a.creationTime);
}
const RL_IMPORT_KEY = "readingListImport";
function useImportJobs() {
  const [jobs, setJobs] = reactExports.useState([]);
  reactExports.useEffect(() => {
    const show = (v) => setJobs(Array.isArray(v) ? v : []);
    void chrome.storage.local.get(RL_IMPORT_KEY).then((d) => show(d[RL_IMPORT_KEY]));
    const listener = (c, area) => {
      if (area === "local" && c[RL_IMPORT_KEY]) show(c[RL_IMPORT_KEY].newValue);
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);
  return jobs;
}
const host = (url) => {
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return url;
  }
};
const day = (ms) => new Date(ms).toLocaleDateString("zh-CN", { month: "2-digit", day: "2-digit" });
function ReadingListImport({ savedUrls, onClose }) {
  const [entries, setEntries] = reactExports.useState(null);
  const [error, setError] = reactExports.useState("");
  const [startMsg, setStartMsg] = reactExports.useState();
  const [picked, setPicked] = reactExports.useState(/* @__PURE__ */ new Set());
  const jobs = useImportJobs();
  const jobOf = (url) => jobs.find((j) => j.url === url);
  const queued = (url) => {
    var _a;
    const s = (_a = jobOf(url)) == null ? void 0 : _a.state;
    return s === "waiting" || s === "working";
  };
  const running = jobs.some((j) => j.state === "waiting" || j.state === "working");
  reactExports.useEffect(() => {
    listReadingList().then(setEntries, (e) => setError(e instanceof Error ? e.message : String(e)));
  }, []);
  const isSaved = (e) => {
    var _a;
    return savedUrls.has(normalizeUrl(e.url)) || ((_a = jobOf(e.url)) == null ? void 0 : _a.state) === "done";
  };
  const selectable = (entries ?? []).filter((e) => !isSaved(e) && !queued(e.url));
  const toggle = (url) => setPicked((s) => {
    const n = new Set(s);
    if (n.has(url)) n.delete(url);
    else n.add(url);
    return n;
  });
  const allPicked = selectable.length > 0 && selectable.every((e) => picked.has(e.url));
  const start = async () => {
    const todo = (entries ?? []).filter((e) => picked.has(e.url) && !isSaved(e) && !queued(e.url));
    if (!todo.length) return;
    setStartMsg(void 0);
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: "RL_IMPORT", items: todo.map((e) => ({ url: e.url, title: e.title })) });
    } catch (e) {
      res = { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
    if (!(res == null ? void 0 : res.ok) || typeof res.queued !== "number") {
      setStartMsg({ ok: false, text: (res == null ? void 0 : res.error) || "后台没有响应。请到 chrome://extensions 点 MarkRead 的「重新加载」↻，再打开这个窗口重试。" });
      return;
    }
    setPicked(/* @__PURE__ */ new Set());
    if (!res.queued) {
      setStartMsg({ ok: true, text: `选中的 ${res.skipped ?? 0} 篇都已经在稍后阅读里了，没有重复导入。` });
      return;
    }
    onClose(res.skipped ? `已开始后台导入 ${res.queued} 篇；${res.skipped} 篇已在稍后阅读里，跳过。` : void 0);
  };
  const count = selectable.filter((e) => picked.has(e.url)).length;
  return /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-6", onClick: () => onClose(), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex max-h-full w-[560px] flex-col rounded-2xl bg-white shadow-xl", onClick: (e) => e.stopPropagation(), children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-2 border-b border-gray-100 px-5 py-3", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "min-w-0 flex-1", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("h2", { className: "text-[15px] font-semibold", children: "从 Chrome 阅读清单导入" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "text-[12px] text-gray-500", children: "在手机 Chrome 里点 ⋮ →「添加到阅读清单」，同步到这台电脑后会出现在这里。" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => onClose(), className: "rounded-md px-2 py-1 text-gray-400 hover:bg-gray-100 hover:text-gray-700", "aria-label": "关闭", children: "✕" })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "min-h-[160px] flex-1 overflow-y-auto px-2 py-2", children: error ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "px-3 py-10 text-center text-[13px] text-red-600", children: error }) : entries === null ? /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "py-10 text-center text-[13px] text-gray-400", children: "读取中…" }) : entries.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "px-3 py-10 text-center text-[13px] leading-relaxed text-gray-400", children: [
      "阅读清单是空的。",
      /* @__PURE__ */ jsxRuntimeExports.jsx("br", {}),
      "确认手机和电脑的 Chrome 登录了同一个 Google 账户，并开启了同步。"
    ] }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { children: entries.map((e) => {
      const saved = isSaved(e);
      const st = jobOf(e.url);
      return /* @__PURE__ */ jsxRuntimeExports.jsx("li", { children: /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: `flex items-start gap-2.5 rounded-lg px-3 py-2 ${saved ? "opacity-55" : "cursor-pointer hover:bg-gray-50"}`, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type: "checkbox",
            className: "mt-0.5",
            disabled: saved || queued(e.url),
            checked: saved || queued(e.url) || picked.has(e.url),
            onChange: () => toggle(e.url)
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "min-w-0 flex-1", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "line-clamp-2 text-[13px] font-medium leading-snug", children: e.title || e.url }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "mt-0.5 flex flex-wrap items-center gap-x-2 text-[11px] text-gray-500", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "max-w-[260px] truncate", children: host(e.url) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: day(e.creationTime) }),
            e.hasBeenRead && !saved && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-gray-100 px-1", children: "已读" }),
            saved && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-emerald-50 px-1 text-emerald-700", children: (st == null ? void 0 : st.skipped) ? "已在稍后阅读里，跳过" : "已保存" }),
            (st == null ? void 0 : st.state) === "waiting" && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-gray-400", children: "排队中" }),
            (st == null ? void 0 : st.state) === "working" && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-[#2563EB]", children: "提取中…" }),
            (st == null ? void 0 : st.state) === "failed" && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "text-red-600", title: st.error, children: [
              "失败：",
              st.error,
              "（可再勾选重试）"
            ] })
          ] })
        ] })
      ] }) }, e.url);
    }) }) }),
    startMsg && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: `border-t border-gray-100 px-5 py-2 text-[12px] ${startMsg.ok ? "text-emerald-700" : "text-red-600"}`, children: startMsg.text }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex items-center gap-2 border-t border-gray-100 px-5 py-3", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { className: "flex items-center gap-1.5 text-[12px] text-gray-600", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type: "checkbox",
            disabled: !selectable.length,
            checked: allPicked,
            onChange: () => setPicked(allPicked ? /* @__PURE__ */ new Set() : new Set(selectable.map((e) => e.url)))
          }
        ),
        "全选未保存的"
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-[11px] text-gray-400", children: running ? "后台导入中，进度显示在左栏" : "点导入后在后台进行，保存后标为已读" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => void start(),
          disabled: !count,
          className: "rounded-lg bg-[#2563EB] px-3 py-1.5 text-[13px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-50",
          children: `导入选中${count ? `（${count}）` : ""}`
        }
      )
    ] })
  ] }) });
}
const ALL = "*";
const UNFILED = "";
const ARCHIVE = "\0archive";
const FIVE = "\0five";
const DOCS = "\0docs";
const PAGE_DRAG_TYPE = "application/x-markread-page";
function FolderBar({ folders, counts, total, archivedCount, fiveCount, docsCount, selected, onSelect }) {
  const [creating, setCreating] = reactExports.useState(false);
  const [renaming, setRenaming] = reactExports.useState(false);
  const [draft, setDraft] = reactExports.useState("");
  const [dropOver, setDropOver] = reactExports.useState();
  const chip = (on, over) => `max-w-full truncate rounded-full border px-2.5 py-0.5 text-[12px] ${over ? "border-[#2563EB] bg-blue-50 text-[#2563EB]" : on ? "border-[#2563EB] bg-[#2563EB] text-white" : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`;
  const dropProps = (target) => target === ALL || target === DOCS ? {} : {
    onDragOver: (e) => {
      if (e.dataTransfer.types.includes(PAGE_DRAG_TYPE)) {
        e.preventDefault();
        e.dataTransfer.dropEffect = "move";
        setDropOver(target);
      }
    },
    onDragLeave: () => setDropOver((d) => d === target ? void 0 : d),
    onDrop: (e) => {
      e.preventDefault();
      setDropOver(void 0);
      const id = e.dataTransfer.getData(PAGE_DRAG_TYPE);
      if (id) void (target === FIVE ? setRating(id, 5) : target === ARCHIVE ? setArchived([id], true) : moveToFolder([id], target || void 0));
    }
  };
  const submitCreate = async () => {
    const name = await createFolder(draft);
    setCreating(false);
    setDraft("");
    if (name) onSelect(name);
  };
  const submitRename = async () => {
    const name = await renameFolder(selected, draft);
    setRenaming(false);
    setDraft("");
    if (name) onSelect(name);
  };
  const remove = async () => {
    const n = counts[selected] ?? 0;
    if (!confirm(`删除文件夹「${selected}」？${n ? `里面的 ${n} 篇会移到「未分类」，不会被删除。` : ""}`)) return;
    await deleteFolder(selected);
    onSelect(ALL);
  };
  const input = (onSubmit, onCancel, placeholder) => /* @__PURE__ */ jsxRuntimeExports.jsx(
    "input",
    {
      autoFocus: true,
      value: draft,
      maxLength: FOLDER_MAX,
      placeholder,
      onChange: (e) => setDraft(e.target.value),
      onKeyDown: (e) => {
        if (e.key === "Enter") onSubmit();
        else if (e.key === "Escape") onCancel();
      },
      onBlur: () => draft.trim() ? onSubmit() : onCancel(),
      className: "w-28 rounded-full border border-[#2563EB] bg-white px-2.5 py-0.5 text-[12px] outline-none"
    }
  );
  const isFolder = selected !== ALL && selected !== UNFILED && selected !== ARCHIVE && selected !== FIVE && selected !== DOCS;
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-wrap items-center gap-1.5", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: chip(selected === ALL, false), onClick: () => onSelect(ALL), children: [
        "全部 ",
        total
      ] }),
      (folders.length > 0 || (counts[UNFILED] ?? 0) < total) && /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: chip(selected === UNFILED, dropOver === UNFILED),
          onClick: () => onSelect(UNFILED),
          ...dropProps(UNFILED),
          title: "没有放进文件夹的文章",
          children: [
            "未分类 ",
            counts[UNFILED] ?? 0
          ]
        }
      ),
      folders.map((f) => renaming && f === selected ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: input(() => void submitRename(), () => {
        setRenaming(false);
        setDraft("");
      }, "新名称") }, f) : /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: chip(selected === f, dropOver === f),
          onClick: () => onSelect(f),
          ...dropProps(f),
          onDoubleClick: () => {
            onSelect(f);
            setDraft(f);
            setRenaming(true);
          },
          title: `${f}（双击重命名，可把文章拖到这里）`,
          children: [
            f,
            " ",
            counts[f] ?? 0
          ]
        },
        f
      )),
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: chip(selected === DOCS, false),
          onClick: () => onSelect(DOCS),
          title: "导入的 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ），以及转成网页的版本",
          children: [
            "📚 PDF / 电子书 ",
            docsCount
          ]
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: chip(selected === FIVE, dropOver === FIVE),
          onClick: () => onSelect(FIVE),
          ...dropProps(FIVE),
          title: "打了五星的文章（含已归档的；可把文章拖到这里打五星）",
          children: [
            "★ 五星 ",
            fiveCount
          ]
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          className: chip(selected === ARCHIVE, dropOver === ARCHIVE),
          onClick: () => onSelect(ARCHIVE),
          ...dropProps(ARCHIVE),
          title: "归档的文章不在「全部」和文件夹里显示（可把文章拖到这里归档）",
          children: [
            "🗄 归档 ",
            archivedCount
          ]
        }
      ),
      creating ? input(() => void submitCreate(), () => {
        setCreating(false);
        setDraft("");
      }, "文件夹名称") : /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          className: "rounded-full border border-dashed border-gray-300 px-2.5 py-0.5 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]",
          onClick: () => {
            setDraft("");
            setCreating(true);
          },
          children: "＋ 文件夹"
        }
      )
    ] }),
    isFolder && !renaming && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-1.5 flex gap-3 text-[11px] text-gray-500", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "hover:text-[#2563EB]", onClick: () => {
        setDraft(selected);
        setRenaming(true);
      }, children: "重命名" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "hover:text-red-600", onClick: () => void remove(), children: "删除文件夹" })
    ] })
  ] });
}
async function readHighlights() {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all).filter(([k]) => k.startsWith(LOCAL_HL_PREFIX)).map(([k, v]) => ({ url: k.slice(LOCAL_HL_PREFIX.length), marks: Object.entries(v && typeof v === "object" ? v : {}).filter(([, m]) => m && typeof m === "object").map(([id, m]) => ({ id, text: String(m.text ?? ""), note: m.note, explain: Array.isArray(m.explain) ? m.explain.filter((e) => e && typeof e === "object") : void 0 })) })).filter((p) => p.marks.length > 0);
}
const LAYOUT_KEY = "savedLayout";
const LEFT = { min: 260, max: 640, def: 360 };
const SORTS = { added: "最近添加", read: "最近阅读", rating: "评分", title: "标题" };
function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
const formatDate = (iso) => new Date(iso).toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
async function migrateExplanations() {
  const d = await chrome.storage.local.get(["savedExplanations", "historyMigrated", "deviceId"]);
  if (d.historyMigrated) return;
  const old = d.savedExplanations ?? [];
  const device = d.deviceId ?? crypto.randomUUID();
  const usable = (Array.isArray(old) ? old : []).filter((x) => x && (x.text || x.answer));
  await putHistory(usable.map((x) => {
    const at = typeof x.at === "string" && x.at ? x.at : (/* @__PURE__ */ new Date()).toISOString();
    return {
      id: typeof x.id === "string" && x.id ? x.id : crypto.randomUUID(),
      kind: "ai",
      action: String(x.action ?? "解释"),
      text: String(x.text ?? ""),
      answer: String(x.answer ?? ""),
      url: String(x.url ?? ""),
      title: "",
      at,
      device,
      updatedAt: Date.parse(at) || Date.now()
    };
  }));
  await chrome.storage.local.set({ historyMigrated: true, deviceId: device });
}
function SavedPages() {
  var _a;
  const [pages, setPages] = reactExports.useState(null);
  const [theme, setTheme] = reactExports.useState("light");
  reactExports.useEffect(() => {
    void loadPrefs().then((p) => setTheme(p.theme));
    return onPrefsChanged((p) => setTheme(p.theme));
  }, []);
  const [localIds, setLocalIds] = reactExports.useState(/* @__PURE__ */ new Set());
  const [search, setSearch] = reactExports.useState("");
  const [notice, setNotice] = reactExports.useState("");
  const [tab, setTab] = reactExports.useState("pages");
  const [drive, setDrive] = reactExports.useState({ connected: false, status: "未连接" });
  const [highlights, setHighlights] = reactExports.useState([]);
  const [syncUsed, setSyncUsed] = reactExports.useState(0);
  const [folderList, setFolderList] = reactExports.useState([]);
  const [progress, setProgress] = reactExports.useState({});
  const [readAt, setReadAt] = reactExports.useState({});
  const [sel, setSel] = reactExports.useState();
  const frame = reactExports.useRef(null);
  const hlList = reactExports.useRef(null);
  const [readingUrl, setReadingUrl] = reactExports.useState("");
  const [hlScope, setHlScope] = reactExports.useState("screen");
  const hlAll = hlScope === "all";
  const [visibleMarks, setVisibleMarks] = reactExports.useState();
  reactExports.useEffect(() => {
    setReadingUrl("");
    setFocusMark(void 0);
    setVisibleMarks(void 0);
  }, [sel == null ? void 0 : sel.src]);
  const [focusMark, setFocusMark] = reactExports.useState();
  reactExports.useEffect(() => {
    const onMessage = (e) => {
      var _a2;
      if (e.origin !== location.origin || e.source !== ((_a2 = frame.current) == null ? void 0 : _a2.contentWindow)) return;
      const d = e.data;
      if ((d == null ? void 0 : d.source) !== "markread-reader" || !d.url) return;
      if (d.type === "open") {
        setReadingUrl(d.url);
        setFocusMark(void 0);
      }
      if (d.type === "visible" && Array.isArray(d.ids)) setVisibleMarks(d.ids);
      if (d.type === "mark" && d.id) setFocusMark({ url: d.url, id: d.id, n: Date.now() });
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const sameUrl = (a, b) => !!a && !!b && normalizeUrl(a) === normalizeUrl(b);
  reactExports.useEffect(() => {
    var _a2;
    if (tab !== "highlights" || !hlList.current) return;
    const sel2 = focusMark ? `[data-mark-id="${CSS.escape(focusMark.id)}"]` : "[data-current-page]";
    (_a2 = hlList.current.querySelector(sel2)) == null ? void 0 : _a2.scrollIntoView({ block: focusMark ? "center" : "start", behavior: "smooth" });
  }, [tab, readingUrl, focusMark]);
  const gotoMark = (url, id) => {
    var _a2;
    setFocusMark({ url, id, n: Date.now() });
    if (sameUrl(url, readingUrl) && ((_a2 = frame.current) == null ? void 0 : _a2.contentWindow)) frame.current.contentWindow.postMessage({ source: "markread-page", type: "goto", id }, location.origin);
    else if (url.startsWith("book:")) openReader("", "", url.slice(5));
    else openReader(url, url, void 0, id);
  };
  const [importing, setImporting] = reactExports.useState(false);
  const importJobs = useImportJobs();
  const [settingsOpen, setSettingsOpen] = reactExports.useState(false);
  reactExports.useEffect(() => {
    if (!settingsOpen) return;
    const onKey = (e) => {
      if (e.key === "Escape") setSettingsOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [settingsOpen]);
  const [connecting, setConnecting] = reactExports.useState(false);
  const connectDrive = async () => {
    setConnecting(true);
    try {
      const st = await chrome.runtime.sendMessage({ type: "DRIVE_CONNECT" });
      if (st) setDrive(st);
    } finally {
      setConnecting(false);
    }
  };
  const [layout, setLayout] = reactExports.useState({ left: LEFT.def, leftHidden: false });
  reactExports.useEffect(() => {
    void chrome.storage.local.get(LAYOUT_KEY).then((d) => d[LAYOUT_KEY] && setLayout((l) => ({ ...l, ...d[LAYOUT_KEY] })));
  }, []);
  const saveLayout = (patch) => setLayout((l) => {
    const next = { ...l, ...patch };
    void chrome.storage.local.set({ [LAYOUT_KEY]: next });
    return next;
  });
  reactExports.useEffect(() => {
    const load = async () => {
      await migratePages();
      const list = (await listPages()).filter((p) => !p.deleted).sort((a, b) => (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
      setPages(list);
      setFolderList(await getFolders());
      setHighlights(await readHighlights());
      setDrive((await chrome.storage.local.get("driveState")).driveState ?? { connected: false, status: "未连接" });
      await migrateExplanations();
      setSyncUsed(await chrome.storage.sync.getBytesInUse(null));
      const have = /* @__PURE__ */ new Set();
      await Promise.all(list.map(async (p) => {
        if (await getArticle(p.id).catch(() => void 0)) have.add(p.id);
      }));
      setLocalIds(have);
      const all = await chrome.storage.local.get(null);
      const positions = Object.entries(all).filter(([k]) => k.startsWith(READ_POS_PREFIX + "saved:")).map(([k, v]) => [k.slice((READ_POS_PREFIX + "saved:").length), v]);
      setProgress(Object.fromEntries(positions.map(([id, v]) => [id, Number(v == null ? void 0 : v.ratio) || 0])));
      setReadAt(Object.fromEntries(positions.map(([id, v]) => [id, (Number(v == null ? void 0 : v.ratio) || 0) > 0.01 ? Number(v == null ? void 0 : v.at) || 0 : 0])));
    };
    void load();
    const listener = (changes, area) => {
      var _a2;
      const keys = Object.keys(changes);
      if (area === "local" && keys.length && keys.every((k) => k.startsWith(READ_POS_PREFIX) || k === "readerPrefs")) {
        const upd = {};
        for (const k of keys) if (k.startsWith(READ_POS_PREFIX + "saved:")) upd[k.slice((READ_POS_PREFIX + "saved:").length)] = Number((_a2 = changes[k].newValue) == null ? void 0 : _a2.ratio) || 0;
        if (Object.keys(upd).length) setProgress((p) => ({ ...p, ...upd }));
        const at = {};
        for (const k of keys) if (k.startsWith(READ_POS_PREFIX + "saved:")) {
          const v = changes[k].newValue;
          if ((Number(v == null ? void 0 : v.ratio) || 0) > 0.01) at[k.slice((READ_POS_PREFIX + "saved:").length)] = Number(v == null ? void 0 : v.at) || 0;
        }
        if (Object.keys(at).length) setReadAt((r) => ({ ...r, ...at }));
        return;
      }
      void load();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => chrome.storage.onChanged.removeListener(listener);
  }, []);
  const [refetch, setRefetch] = reactExports.useState({});
  const [reloadNonce, setReloadNonce] = reactExports.useState(0);
  const refetchPage = async (p) => {
    setRefetch((r) => ({ ...r, [p.id]: "正在重新抓取…" }));
    const res = await chrome.runtime.sendMessage({ type: "PAGE_REFETCH", id: p.id }).catch((e) => ({ ok: false, error: String(e) }));
    setRefetch((r) => {
      const { [p.id]: _x, ...rest } = r;
      return (res == null ? void 0 : res.ok) ? rest : { ...rest, [p.id]: `失败：${(res == null ? void 0 : res.error) ?? "后台没有响应"}` };
    });
    if (res == null ? void 0 : res.ok) setReloadNonce((n) => n + 1);
  };
  const remove = async (p) => {
    if (!confirm(`删除「${p.title}」？Google Drive 上的文件也会移到回收站，其他设备上同样消失。`)) return;
    setSel((cur) => (cur == null ? void 0 : cur.key) === p.id ? void 0 : cur);
    await editPages((list) => list.map((x) => x.id === p.id ? { ...x, deleted: true, pending: false, updatedAt: Date.now() } : x));
    await deleteArticle(p.id).catch(() => {
    });
    void chrome.runtime.sendMessage({ type: "DRIVE_SYNC_NOW" }).catch(() => {
    });
  };
  const clearHighlights = async (url) => {
    if (confirm("删除这个网页上的全部高亮？其他设备上也会一起删除。")) await editHighlights(url, (saved) => {
      for (const k of Object.keys(saved)) delete saved[k];
    });
  };
  const readerSrc = (url, title, id, hl) => {
    var _a2;
    const pdf = id ? (pages ?? []).find((p) => p.id === id && p.kind === "pdf") : void 0;
    if (pdf) return chrome.runtime.getURL(`pdf/index.html#saved=${encodeURIComponent(pdf.id)}`);
    const book = id ? (pages ?? []).find((p) => p.id === id && p.kind === "ebook") : void 0;
    if (book) return chrome.runtime.getURL(`book/index.html#saved=${encodeURIComponent(book.id)}&embed=1`);
    const cand = id ?? ((_a2 = (pages ?? []).find((p) => p.url === url)) == null ? void 0 : _a2.id);
    const q2 = cand ? `saved=${encodeURIComponent(cand)}` : `url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;
    return chrome.runtime.getURL(`reader/index.html?${q2}&embed=1${hl ? `&hl=${encodeURIComponent(hl)}` : ""}`);
  };
  const openReader = (url, title, id, hl) => setSel({ key: id ?? url, src: readerSrc(url, title, id, hl) });
  const [converting, setConverting] = reactExports.useState({});
  const convertBook = async (p) => {
    const say = (m) => setConverting((c) => ({ ...c, [p.id]: m }));
    say("正在读取…");
    try {
      let art = await getArticle(p.id).catch(() => void 0);
      const fileOf = (a) => p.kind === "pdf" ? a == null ? void 0 : a.pdf : a == null ? void 0 : a.book;
      if (!fileOf(art)) {
        const res = await chrome.runtime.sendMessage({ type: "PAGE_DOWNLOAD", id: p.id }).catch(() => void 0);
        if (!(res == null ? void 0 : res.ok)) throw new Error((res == null ? void 0 : res.error) ?? "文件不在这台电脑上，也没能从 Google Drive 下载。");
        art = await getArticle(p.id).catch(() => void 0);
      }
      const file = fileOf(art);
      if (!file) throw new Error("找不到这个文件。");
      const progress2 = (done, total) => say(`正在转换 ${done}/${total}…`);
      let out;
      if (p.kind === "pdf") {
        const { pdfToArticle } = await __vitePreload(async () => {
          const { pdfToArticle: pdfToArticle2 } = await import("./pdfToHtml-D22N-BZB.js");
          return { pdfToArticle: pdfToArticle2 };
        }, true ? [] : void 0, import.meta.url);
        const r = await pdfToArticle(file, p.title, progress2);
        out = { ...r, chapters: r.pages };
      } else {
        const { bookToArticle } = await __vitePreload(async () => {
          const { bookToArticle: bookToArticle2 } = await import("./bookToHtml-C_RKp32F.js");
          return { bookToArticle: bookToArticle2 };
        }, true ? __vite__mapDeps([0,1,2]) : void 0, import.meta.url);
        out = await bookToArticle(file, p.format ?? "epub", p.title, progress2);
      }
      if (!out.chapters || !out.content.trim()) throw new Error("没有读出任何正文。");
      const id = crypto.randomUUID();
      const savedAt = (/* @__PURE__ */ new Date()).toISOString();
      const url = `markread://book/${id}`;
      const title = p.title || out.title;
      await putArticle({ id, title, url, siteName: p.kind === "pdf" ? "PDF · 网页版" : "电子书 · 网页版", byline: out.byline, content: out.content, savedAt });
      await editPages((l) => [{ id, title, url, siteName: p.kind === "pdf" ? "PDF · 网页版" : "电子书 · 网页版", byline: out.byline || void 0, savedAt, size: new Blob([out.content]).size, pending: true, folder: p.folder, updatedAt: Date.now() }, ...l]);
      setConverting((c) => {
        const { [p.id]: _, ...rest } = c;
        return rest;
      });
      setNotice(`已转成网页：「${title}」（${out.chapters} ${p.kind === "pdf" ? "页" : "章"}）。原来的${p.kind === "pdf" ? " PDF" : "电子书"}保留，可以对比后删掉不要的那个。`);
      openReader(url, title, id);
      void chrome.runtime.sendMessage({ type: "DRIVE_SYNC_NOW" }).catch(() => {
      });
    } catch (e) {
      say(`失败：${e instanceof Error ? e.message : String(e)}`);
    }
  };
  const pdfInput = reactExports.useRef(null);
  const [pdfBusy, setPdfBusy] = reactExports.useState("");
  const importPdfs = async (files) => {
    var _a2;
    const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
    const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name));
    if (!list.length) {
      setNotice("只能导入 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）。");
      return;
    }
    const folderNow = layout.folder && layout.folder !== ALL && layout.folder !== UNFILED && layout.folder !== ARCHIVE && layout.folder !== FIVE && layout.folder !== DOCS ? layout.folder : void 0;
    let lastId = "";
    const existing = (await listPages()).filter((p) => isFileEntry(p) && !p.deleted);
    const skipped = [];
    let added = 0;
    let failed = false;
    for (const [i, f] of list.entries()) {
      setPdfBusy(`正在导入 ${i + 1}/${list.length}：${f.name}`);
      const format = isPdf(f) ? void 0 : bookFormat(f.name);
      const title = f.name.replace(/\.[a-z0-9]+$/i, "") || (format ? "电子书" : "PDF");
      const dup = existing.find((p) => p.title === title && p.size === f.size);
      if (dup) {
        skipped.push(f.name);
        lastId = dup.id;
        continue;
      }
      try {
        const id = crypto.randomUUID();
        const savedAt = (/* @__PURE__ */ new Date()).toISOString();
        if (format) {
          await putArticle({ id, title, url: "", siteName: "电子书", byline: "", content: "", savedAt, book: new Blob([f], { type: BOOK_MIME[format] }) });
          await editPages((l) => [{ id, title, url: "", siteName: "电子书", savedAt, size: f.size, pending: true, kind: "ebook", format, folder: folderNow, updatedAt: Date.now() }, ...l]);
        } else {
          await putArticle({ id, title, url: "", siteName: "本地 PDF", byline: "", content: "", savedAt, pdf: new Blob([f], { type: "application/pdf" }) });
          await editPages((l) => [{ id, title, url: "", siteName: "本地 PDF", savedAt, size: f.size, pending: true, kind: "pdf", folder: folderNow, updatedAt: Date.now() }, ...l]);
        }
        lastId = id;
        added++;
        existing.push({ id, title, url: "", siteName: "", savedAt, size: f.size, kind: format ? "ebook" : "pdf", updatedAt: 0 });
      } catch (e) {
        failed = true;
        setNotice(`导入「${f.name}」失败：${e instanceof Error ? e.message : String(e)}`);
      }
    }
    setPdfBusy("");
    if (failed) ;
    else if (skipped.length) {
      setNotice(`${added ? `已导入 ${added} 个文件；` : ""}${skipped.length === 1 ? `「${skipped[0]}」` : `${skipped.length} 个文件`}之前已经导入过，没有重复添加${added ? "" : "，已为你打开"}。`);
    } else if (added) {
      setNotice(`已导入 ${added} 个文件。`);
    }
    if (lastId) {
      const isBook = ((_a2 = (await listPages()).find((p) => p.id === lastId)) == null ? void 0 : _a2.kind) === "ebook";
      setSel({ key: lastId, src: chrome.runtime.getURL(`${isBook ? "book" : "pdf"}/index.html#saved=${encodeURIComponent(lastId)}${isBook ? "&embed=1" : ""}`) });
    }
    void chrome.runtime.sendMessage({ type: "DRIVE_SYNC_NOW" }).catch(() => {
    });
  };
  const q = search.trim().toLowerCase();
  const folders = [.../* @__PURE__ */ new Set([...folderList, ...(pages ?? []).map((p) => p.folder).filter((f) => !!f)])];
  const folderCounts = {};
  const live = (pages ?? []).filter((p) => !p.archived);
  const archivedCount = ((pages == null ? void 0 : pages.length) ?? 0) - live.length;
  const fiveCount = (pages ?? []).filter((p) => p.rating === 5).length;
  const docsCount = live.filter(isDocEntry).length;
  for (const p of live) folderCounts[p.folder ?? UNFILED] = (folderCounts[p.folder ?? UNFILED] ?? 0) + 1;
  const folder = layout.folder ?? ALL;
  const activeFolder = folder === ALL || folder === UNFILED || folder === ARCHIVE || folder === FIVE || folder === DOCS || folders.includes(folder) ? folder : ALL;
  const shown = (pages ?? []).filter((p) => (activeFolder === FIVE ? p.rating === 5 : activeFolder === DOCS ? !p.archived && isDocEntry(p) : activeFolder === ARCHIVE ? !!p.archived : !p.archived && (activeFolder === ALL || (p.folder ?? UNFILED) === activeFolder)) && (!q || [p.title, p.url, p.siteName].some((s) => (s ?? "").toLowerCase().includes(q))));
  const sort = layout.sort ?? "added";
  if (sort === "title") shown.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url, "zh"));
  else if (sort === "rating") shown.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
  else if (sort === "read") shown.sort((a, b) => (readAt[b.id] ?? 0) - (readAt[a.id] ?? 0) || (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
  const totalSize = (pages ?? []).reduce((s, p) => s + p.size, 0);
  const currentForHl = sel ?? (live[0] ? { key: live[0].id } : void 0);
  const readingNow = readingUrl || ((_a = (pages ?? []).find((p) => p.id === (currentForHl == null ? void 0 : currentForHl.key))) == null ? void 0 : _a.url) || (currentForHl == null ? void 0 : currentForHl.key) || "";
  const pageHighlights = highlights.filter((h) => sameUrl(h.url, readingNow));
  const pageMarkCount = pageHighlights.reduce((n, h) => n + h.marks.length, 0);
  const titleOf = (url) => {
    var _a2;
    return ((_a2 = url.startsWith("book:") ? (pages ?? []).find((p) => p.id === url.slice(5)) : (pages ?? []).find((p) => sameUrl(p.url, url))) == null ? void 0 : _a2.title) || url;
  };
  const screenHighlights = visibleMarks ? pageHighlights.map((h) => ({ ...h, marks: visibleMarks.map((id) => h.marks.find((m) => m.id === id)).filter((m) => !!m) })).filter((h) => h.marks.length) : pageHighlights;
  const shownHighlights = (hlScope === "all" ? highlights : hlScope === "screen" ? screenHighlights : pageHighlights).filter((h) => !q || (h.url ?? "").toLowerCase().includes(q) || h.marks.some((m) => [m.text ?? "", m.note ?? ""].some((t) => t.toLowerCase().includes(q))));
  const syncPercent = Math.round(syncUsed / chrome.storage.sync.QUOTA_BYTES * 100);
  const first = live[0];
  const pendingCount = (pages ?? []).filter((p) => p.pending).length;
  const current = sel ?? (first ? { key: first.id, src: readerSrc(first.url, first.title, first.id) } : void 0);
  const tabClass = (on) => `flex-1 rounded-lg px-2 py-1 text-[13px] ${on ? "bg-white font-medium shadow-sm" : "text-gray-500 hover:text-gray-800"}`;
  const btn = "rounded-md border border-gray-200 px-2 py-0.5 text-[11px] text-gray-500 hover:bg-gray-50";
  const delBtn = "rounded-md border border-gray-200 px-2 py-0.5 text-[11px] text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600";
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "page-theme flex h-screen overflow-hidden bg-[#F6F7F9] text-[#111827]", "data-theme": theme, children: [
    !layout.leftHidden && /* @__PURE__ */ jsxRuntimeExports.jsxs("aside", { className: "relative flex flex-none flex-col border-r border-gray-200 bg-[#F6F7F9]", style: { width: layout.left }, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        ResizeHandle,
        {
          edge: "right",
          width: layout.left,
          min: LEFT.min,
          max: LEFT.max,
          defaultWidth: LEFT.def,
          onChange: (w) => setLayout((l) => ({ ...l, left: w })),
          onCommit: (w) => saveLayout({ left: w })
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex-none px-4 pb-2 pt-4", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-3 flex items-center gap-2.5", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex h-8 w-8 flex-none items-center justify-center rounded-lg bg-[#2563EB] text-base font-bold text-white", children: "I" }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "min-w-0 flex-1", children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { className: "text-[15px] font-semibold leading-tight", children: "稍后阅读" }),
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "p",
              {
                className: "truncate text-[11px] text-gray-500",
                "data-drive-status": true,
                title: [`Google 账户同步空间已用 ${syncPercent}%（${formatSize(syncUsed)} / 100 KB）`, drive.lastError ?? ""].filter(Boolean).join("\n"),
                children: [
                  "共 ",
                  live.length,
                  " 篇",
                  archivedCount ? `（归档 ${archivedCount}）` : "",
                  " · ",
                  formatSize(totalSize),
                  " · Drive：",
                  drive.status,
                  drive.lastSync ? ` · ${formatDate(drive.lastSync)}` : "",
                  " · v",
                  chrome.runtime.getManifest().version
                ]
              }
            )
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => saveLayout({ leftHidden: true }),
              title: "隐藏左栏",
              "aria-label": "隐藏左栏",
              className: "flex-none rounded-md px-1.5 py-0.5 text-[15px] leading-none text-gray-400 hover:bg-gray-200/70 hover:text-gray-700",
              children: "«"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex gap-1.5", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "search",
              placeholder: "搜索标题、网址或站点…",
              value: search,
              onChange: (e) => setSearch(e.target.value),
              className: "min-w-0 flex-1 rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#2563EB]"
            }
          ),
          tab === "pages" && /* @__PURE__ */ jsxRuntimeExports.jsx(
            "select",
            {
              value: sort,
              onChange: (e) => saveLayout({ sort: e.target.value }),
              "aria-label": "排序",
              title: "排序",
              className: "flex-none rounded-lg border border-gray-200 bg-white px-1.5 py-1.5 text-[12px] text-gray-600 outline-none focus:border-[#2563EB]",
              children: Object.keys(SORTS).map((k) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: k, children: SORTS[k] }, k))
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex gap-1 rounded-xl bg-gray-200/70 p-1", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: tabClass(tab === "pages"), onClick: () => setTab("pages"), children: [
            "正文 ",
            live.length
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { className: tabClass(tab === "highlights"), onClick: () => setTab("highlights"), children: [
            "高亮 ",
            pageMarkCount
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: tabClass(tab === "history"), onClick: () => setTab("history"), children: "查询记录" })
        ] }),
        !drive.connected && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[12px] leading-relaxed text-amber-800", "data-drive-banner": true, children: [
          /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { children: [
            "Google Drive ",
            drive.status === "需要重新连接" ? "授权已失效" : "还没连接",
            pendingCount ? `，${pendingCount} 篇只存在这台电脑上（标着「待上传」）` : "",
            "。 连接一次后，以后保存的正文都会自动上传。"
          ] }),
          drive.lastError && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mt-0.5 text-red-600", children: drive.lastError }),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => void connectDrive(),
              disabled: connecting,
              className: "mt-1.5 rounded-md bg-[#2563EB] px-2.5 py-1 text-[12px] font-medium text-white hover:bg-[#1D4ED8] disabled:opacity-60",
              children: connecting ? "连接中…（请在弹出的窗口里授权）" : "连接 Google Drive"
            }
          )
        ] }),
        notice && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-2 flex items-center rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-800", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-1", children: notice }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setNotice(""), className: "px-1", children: "✕" })
        ] })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "div",
        {
          className: "min-h-0 flex-1 overflow-y-auto px-4 pb-3",
          onDragOver: (e) => {
            if (tab === "pages" && e.dataTransfer.types.includes("Files")) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }
          },
          onDrop: (e) => {
            if (tab === "pages" && e.dataTransfer.files.length) {
              e.preventDefault();
              void importPdfs(e.dataTransfer.files);
            }
          },
          children: tab === "history" ? /* @__PURE__ */ jsxRuntimeExports.jsx(HistoryTab, { q, openReader: (u, t) => openReader(u, t || u) }) : tab === "highlights" ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex items-center gap-2 text-[12px] text-gray-500", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 flex-1 truncate", children: hlScope === "screen" ? "正文当前这一屏的划线与解释" : hlScope === "article" ? `这篇文章的全部划线（${pageMarkCount}）` : "所有网页的划线" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "flex flex-none gap-0.5 rounded-lg bg-gray-200/70 p-0.5", children: [["screen", "当前屏"], ["article", "整篇"], ["all", "全部"]].map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  onClick: () => setHlScope(k),
                  className: `rounded-md px-1.5 py-0.5 text-[11px] ${hlScope === k ? "bg-white font-medium shadow-sm" : "hover:text-gray-800"}`,
                  children: label
                },
                k
              )) })
            ] }),
            shownHighlights.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] text-gray-400", children: q ? "没有匹配的结果" : hlAll ? "还没有高亮。在网页上选中文字，点工具栏里的「高亮」或「解释」。" : !pageMarkCount ? "这篇还没有高亮和解释。在右边正文里选中文字，点「高亮」或「解释」。" : `这一屏没有划线。这篇共 ${pageMarkCount} 条，读到有划线的地方会显示在这里。` }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("ul", { ref: hlList, className: "space-y-2", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("style", { children: MARKDOWN_CSS }),
              shownHighlights.map((h) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
                "li",
                {
                  "data-current-page": sameUrl(h.url, readingUrl) || void 0,
                  className: `scroll-mt-2 rounded-xl border bg-white p-3 ${sameUrl(h.url, readingUrl) || (current == null ? void 0 : current.key) === h.url ? "border-[#2563EB]" : "border-gray-200"}`,
                  children: [
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex items-center gap-1.5", children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsx(
                        "button",
                        {
                          onClick: () => h.url.startsWith("book:") ? openReader("", "", h.url.slice(5)) : openReader(h.url, h.url),
                          title: h.url,
                          className: "min-w-0 flex-1 truncate text-left text-[13px] font-medium text-[#2563EB] hover:underline",
                          children: titleOf(h.url)
                        }
                      ),
                      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => clearHighlights(h.url), className: delBtn, children: "删除" })
                    ] }),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "space-y-1.5", children: h.marks.map((m) => {
                      var _a2;
                      return /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "li",
                        {
                          "data-mark-id": m.id,
                          className: `border-l-[3px] bg-yellow-50 px-2 py-1 text-[12px] leading-relaxed transition-shadow ${(focusMark == null ? void 0 : focusMark.id) === m.id && sameUrl(focusMark.url, h.url) ? "border-[#2563EB] ring-2 ring-[#2563EB]/40" : "border-yellow-300"}`,
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx(
                              "button",
                              {
                                className: "block text-left hover:text-[#2563EB]",
                                title: "在右侧定位到这条高亮",
                                onClick: () => gotoMark(h.url, m.id),
                                children: m.text
                              }
                            ),
                            m.note && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "mt-1 whitespace-pre-wrap border-t border-yellow-200 pt-1 text-gray-600", "data-note": true, children: m.note }),
                            (_a2 = m.explain) == null ? void 0 : _a2.map((e, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { open: hlScope === "screen", className: "group mt-1 text-gray-600", children: [
                              /* @__PURE__ */ jsxRuntimeExports.jsxs("summary", { className: "cursor-pointer", children: [
                                e.action,
                                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "group-open:hidden", children: [
                                  " · ",
                                  (e.text ?? "").replace(/\s+/g, " ").slice(0, 30),
                                  "…"
                                ] }),
                                " ",
                                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-[#2563EB] group-open:hidden", children: "展开" }),
                                /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "hidden text-[#2563EB] group-open:inline", children: "收起" })
                              ] }),
                              /* @__PURE__ */ jsxRuntimeExports.jsx(Markdown, { text: e.text })
                            ] }, `${hlScope}-${i}`))
                          ]
                        },
                        m.id
                      );
                    }) })
                  ]
                },
                h.url
              ))
            ] })
          ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex gap-1.5", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  onClick: () => setImporting(true),
                  title: "导入在手机等其他设备上加入 Chrome 阅读清单的网页",
                  className: "flex-1 rounded-xl border border-dashed border-gray-300 px-2 py-2 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]",
                  children: "＋ 阅读清单"
                }
              ),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  onClick: () => {
                    var _a2;
                    return (_a2 = pdfInput.current) == null ? void 0 : _a2.click();
                  },
                  disabled: !!pdfBusy,
                  title: "从电脑选择 PDF 或电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）导入，也可以直接把文件拖到列表里",
                  className: "flex-1 rounded-xl border border-dashed border-gray-300 px-2 py-2 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB] disabled:opacity-60",
                  children: "＋ PDF / 电子书"
                }
              ),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "input",
                {
                  ref: pdfInput,
                  type: "file",
                  accept: `application/pdf,.pdf,${BOOK_ACCEPT}`,
                  multiple: true,
                  hidden: true,
                  onChange: (e) => {
                    var _a2;
                    if ((_a2 = e.target.files) == null ? void 0 : _a2.length) void importPdfs(e.target.files);
                    e.target.value = "";
                  }
                }
              )
            ] }),
            pdfBusy && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mb-2 truncate text-[11px] text-[#2563EB]", children: pdfBusy }),
            (() => {
              const left = importJobs.filter((j) => j.state === "waiting" || j.state === "working").length;
              const done = importJobs.filter((j) => j.state === "done").length;
              const failed = importJobs.filter((j) => j.state === "failed").length;
              if (!left && !failed) return null;
              return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-2 flex items-center gap-2 rounded-lg bg-blue-50 px-2.5 py-1.5 text-[11px] text-[#2563EB]", "data-rl-progress": true, children: [
                /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "min-w-0 flex-1 truncate", children: [
                  left ? `阅读清单后台导入中：${done}/${done + left + failed}` : `阅读清单导入完成：${done} 篇成功`,
                  failed ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "text-red-600", children: [
                    "，",
                    failed,
                    " 篇失败"
                  ] }) : null
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "flex-none underline", onClick: () => setImporting(true), children: "查看" }),
                !left && /* @__PURE__ */ jsxRuntimeExports.jsx(
                  "button",
                  {
                    className: "flex-none text-gray-400 hover:text-gray-700",
                    title: "清除导入记录",
                    "aria-label": "清除导入记录",
                    onClick: () => void chrome.runtime.sendMessage({ type: "RL_IMPORT_CLEAR" }),
                    children: "✕"
                  }
                )
              ] });
            })(),
            pages !== null && pages.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx(
              FolderBar,
              {
                folders,
                counts: folderCounts,
                total: live.length,
                archivedCount,
                fiveCount,
                docsCount,
                selected: activeFolder,
                onSelect: (f) => saveLayout({ folder: f })
              }
            ),
            pages === null ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] text-gray-400", children: "加载中…" }) : shown.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] leading-relaxed text-gray-400", children: q ? "没有匹配的结果" : activeFolder === ARCHIVE ? "没有归档的文章。" : activeFolder === FIVE ? "还没有五星的文章。给文章打五星，或把文章拖到「★ 五星」上。" : activeFolder === DOCS ? "还没有 PDF 和电子书。点上面的「＋ PDF / 电子书」，或把文件拖到列表里。" : activeFolder !== ALL ? "这个文件夹里还没有文章。可以把左边列表里的文章拖到上面的文件夹上。" : "还没有保存任何网页。在网页上点扩展图标 →「保存正文」，或按 Alt+Shift+S。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "space-y-1.5", children: shown.map((p) => {
              var _a2, _b, _c, _d;
              const onlyElsewhere = !localIds.has(p.id);
              const active = (current == null ? void 0 : current.key) === p.id;
              return /* @__PURE__ */ jsxRuntimeExports.jsxs(
                "li",
                {
                  "data-page": p.id,
                  onClick: () => openReader(p.url, p.title, p.id),
                  draggable: true,
                  onDragStart: (e) => {
                    e.dataTransfer.setData(PAGE_DRAG_TYPE, p.id);
                    e.dataTransfer.effectAllowed = "move";
                  },
                  className: `group relative cursor-pointer overflow-hidden rounded-xl border bg-white px-3 py-2.5 ${active ? "border-[#2563EB] shadow-sm" : "border-gray-200 hover:border-gray-300"}`,
                  children: [
                    (progress[p.id] ?? 0) > 0.01 && /* @__PURE__ */ jsxRuntimeExports.jsx(
                      "div",
                      {
                        className: `absolute bottom-0 left-0 h-[3px] ${(progress[p.id] ?? 0) >= READ_DONE ? "bg-emerald-400" : "bg-[#2563EB]/60"}`,
                        style: { width: `${Math.min(100, Math.round(progress[p.id] * 100))}%` },
                        "aria-hidden": true
                      }
                    ),
                    /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: `line-clamp-2 text-[13px] font-semibold leading-snug ${active ? "text-[#2563EB]" : ""}`, title: p.title, children: p.title }),
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-gray-500", children: [
                      isDocEntry(p) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-red-50 px-1 font-medium text-red-600", children: fileBadge(p) }),
                      activeFolder === ALL && p.folder && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "max-w-[120px] truncate rounded bg-blue-50 px-1 text-[#2563EB]", title: "所在文件夹", children: p.folder }),
                      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: p.rating || active ? "inline-flex text-gray-400" : "hidden text-gray-400 group-hover:inline-flex", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Stars, { value: p.rating, size: 12, onChange: (v) => void setRating(p.id, v) }) }),
                      p.siteName && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "max-w-[140px] truncate", children: p.siteName }),
                      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: sort === "read" && readAt[p.id] ? `读于 ${formatDate(new Date(readAt[p.id]).toISOString())}` : formatDate(p.savedAt) }),
                      p.size > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { children: formatSize(p.size) }),
                      (progress[p.id] ?? 0) >= READ_DONE ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-emerald-600", children: "已读完" }) : (progress[p.id] ?? 0) > 0.01 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "text-[#2563EB]", children: [
                        "读到 ",
                        Math.round(progress[p.id] * 100),
                        "%"
                      ] }) : null,
                      p.driveFileId && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-emerald-50 px-1 text-emerald-700", children: "已上传" }),
                      p.pending && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-amber-50 px-1 text-amber-700", title: drive.connected ? p.uploadError ? `上传失败，会自动重试：${p.uploadError}` : "等待下次同步上传" : "还没连接 Google Drive，正文只存在这台电脑上；连接后自动上传", children: "待上传" }),
                      onlyElsewhere && p.driveFileId && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-gray-100 px-1", children: "仅其他设备" }),
                      !p.driveFileId && !p.pending && !isFileEntry(p) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-gray-100 px-1", title: "Drive 上没有这篇的文件，打开时会重新读取原网页", children: "仅原网页" })
                    ] }),
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `mt-1.5 gap-1.5 ${active ? "flex" : "hidden group-hover:flex"}`, onClick: (e) => e.stopPropagation(), children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "select",
                        {
                          value: p.folder ?? UNFILED,
                          onChange: (e) => void moveToFolder([p.id], e.target.value || void 0),
                          title: "移到文件夹",
                          className: "max-w-[120px] rounded-md border border-gray-200 bg-white px-1 py-0.5 text-[11px] text-gray-500",
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: UNFILED, children: p.folder ? "移出文件夹" : "移到文件夹…" }),
                            folders.map((f) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: f, children: f }, f))
                          ]
                        }
                      ),
                      p.driveFileId && /* @__PURE__ */ jsxRuntimeExports.jsx("a", { href: `https://drive.google.com/file/d/${p.driveFileId}/view`, target: "_blank", rel: "noreferrer", className: btn, children: "在 Drive 中打开" }),
                      /* @__PURE__ */ jsxRuntimeExports.jsx(
                        "button",
                        {
                          onClick: () => void setArchived([p.id], !p.archived),
                          className: btn,
                          title: p.archived ? "放回「全部」（保留原文件夹）" : "归档后不在「全部」和文件夹里显示，在「归档」里能找到",
                          children: p.archived ? "取消归档" : "归档"
                        }
                      ),
                      !isFileEntry(p) && /^https?:/i.test(p.url) && /* @__PURE__ */ jsxRuntimeExports.jsx(
                        "button",
                        {
                          onClick: () => void refetchPage(p),
                          disabled: !!((_a2 = refetch[p.id]) == null ? void 0 : _a2.startsWith("正在")),
                          className: btn,
                          title: "重新打开原网页提取正文，覆盖保存的内容（文件夹、阅读位置、高亮保留）",
                          children: ((_b = refetch[p.id]) == null ? void 0 : _b.startsWith("正在")) ? "抓取中…" : "重新抓取"
                        }
                      ),
                      (p.kind === "pdf" || p.kind === "ebook" && p.format !== "cbz") && /* @__PURE__ */ jsxRuntimeExports.jsx(
                        "button",
                        {
                          onClick: () => void convertBook(p),
                          disabled: !!converting[p.id] && !converting[p.id].startsWith("失败"),
                          className: btn,
                          title: p.kind === "pdf" ? "把 PDF 的文字转成一篇网页文章（重排段落、识别标题，去掉页眉页脚和页码，开头有目录；图片、表格、公式不保留），读起来和保存的网页一样；原 PDF 保留" : "把这本书转成一篇网页文章（按章节顺序，图片内嵌，开头有目录），读起来和保存的网页一样；原书保留",
                          children: converting[p.id] && !converting[p.id].startsWith("失败") ? converting[p.id] : "转成网页"
                        }
                      ),
                      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => void remove(p), className: delBtn, children: "删除" })
                    ] }),
                    ((_c = converting[p.id]) == null ? void 0 : _c.startsWith("失败")) && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-1 text-[11px] text-red-600", children: [
                      "转成网页",
                      converting[p.id]
                    ] }),
                    ((_d = refetch[p.id]) == null ? void 0 : _d.startsWith("失败")) && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-1 text-[11px] text-red-600", children: [
                      "重新抓取",
                      refetch[p.id]
                    ] })
                  ]
                },
                p.id
              );
            }) })
          ] })
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx(ReaderControls, { onOpenSettings: () => setSettingsOpen(true) })
    ] }),
    settingsOpen && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "fixed inset-0 z-50 flex items-center justify-center bg-black/30 p-6", onClick: () => setSettingsOpen(false), children: /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "relative h-full max-h-[880px] w-[640px] overflow-hidden rounded-2xl bg-[#F6F7F9] shadow-xl", onClick: (e) => e.stopPropagation(), children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => setSettingsOpen(false),
          "aria-label": "关闭设置",
          title: "关闭（Esc）",
          className: "absolute right-3 top-3 z-10 rounded-md bg-white/80 px-2 py-1 text-gray-500 shadow-sm hover:text-gray-800",
          children: "✕"
        }
      ),
      /* @__PURE__ */ jsxRuntimeExports.jsx("iframe", { src: chrome.runtime.getURL("options/index.html"), title: "设置", className: "h-full w-full border-0" })
    ] }) }),
    importing && /* @__PURE__ */ jsxRuntimeExports.jsx(ReadingListImport, { savedUrls: new Set((pages ?? []).filter((p) => p.url).map((p) => normalizeUrl(p.url))), onClose: (message) => {
      setImporting(false);
      if (message) setNotice(message);
    } }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("main", { className: "relative min-w-0 flex-1 bg-white", children: [
      layout.leftHidden && /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => saveLayout({ leftHidden: false }),
          title: "显示列表",
          className: "absolute left-0 top-1/2 z-20 rounded-r-md border border-l-0 border-gray-200 bg-white px-1 py-3 text-[12px] leading-tight text-gray-600 shadow-sm hover:bg-gray-50",
          style: { writingMode: "vertical-rl" },
          children: "列表 »"
        }
      ),
      current ? /* @__PURE__ */ jsxRuntimeExports.jsx("iframe", { ref: frame, src: current.src, title: "阅读", className: "h-full w-full border-0" }, current.src + "#" + reloadNonce) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "flex h-full items-center justify-center text-sm text-gray-400", children: pages === null ? "加载中…" : "在左侧选择一篇文章开始阅读" })
    ] })
  ] });
}
class Guard extends reactExports.Component {
  constructor() {
    super(...arguments);
    __publicField(this, "state", {});
  }
  static getDerivedStateFromError(error) {
    return { error };
  }
  componentDidCatch(error) {
    reportError(error);
  }
  render() {
    if (!this.state.error) return this.props.children;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mx-auto max-w-xl p-8 text-sm text-gray-700", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { className: "mb-2 text-base font-semibold", children: "管理页出错了" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mb-3 break-words text-red-600", children: String(this.state.error.message || this.state.error) }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "rounded-lg border px-3 py-1.5", onClick: () => location.reload(), children: "重新加载" })
    ] });
  }
}
function reportError(err) {
  const e = err instanceof Error ? err : new Error(String(err));
  let bar = document.getElementById("ie-error-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "ie-error-bar";
    bar.style.cssText = "position:fixed;left:0;right:0;top:0;z-index:99999;max-height:45vh;overflow:auto;background:#fef2f2;border-bottom:2px solid #dc2626;padding:10px 14px;font:12px/1.5 ui-monospace,Menlo,monospace;color:#7f1d1d;white-space:pre-wrap";
    const copy = document.createElement("button");
    copy.textContent = "复制错误信息";
    copy.style.cssText = "float:right;margin-left:8px;padding:2px 8px;border:1px solid #dc2626;border-radius:6px;background:#fff;color:#dc2626;font:12px sans-serif";
    copy.onclick = () => void navigator.clipboard.writeText(bar.dataset.text ?? "");
    bar.appendChild(copy);
    document.body.appendChild(bar);
  }
  const text = `MarkRead ${chrome.runtime.getManifest().version} 管理页错误
${e.name}: ${e.message}
${e.stack ?? ""}`;
  bar.dataset.text = (bar.dataset.text ? bar.dataset.text + "\n\n" : "") + text;
  const pre = document.createElement("div");
  pre.textContent = text;
  bar.appendChild(pre);
}
window.addEventListener("error", (ev) => reportError(ev.error ?? ev.message));
window.addEventListener("unhandledrejection", (ev) => reportError(ev.reason));
clientExports.createRoot(document.getElementById("root")).render(
  /* @__PURE__ */ jsxRuntimeExports.jsx(reactExports.StrictMode, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(Guard, { children: /* @__PURE__ */ jsxRuntimeExports.jsx(SavedPages, {}) }) })
);
