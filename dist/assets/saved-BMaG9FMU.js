const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./bookToHtml-13HhknFK.js","./view-BDW4FABV.js","./preload-helper-DChMlIcJ.js"])))=>i.map(i=>d[i]);
import { r as reactExports, j as jsxRuntimeExports, b as articleIds, e as editHighlights, g as getArticle, a as putArticle, L as LOCAL_HL_PREFIX, c as clientExports } from "./idb-f1tFJXqq.js";
import { i as importFiles } from "./importFiles-qdg61c-3.js";
import { _ as __vitePreload } from "./preload-helper-DChMlIcJ.js";
import { i as isDocEntry, a as fileBadge, b as isFileEntry, m as migratePages, l as listPages, n as normalizeUrl, e as editPages } from "./pages-Cu8qQTzC.js";
import { M as MARKDOWN_CSS, s as softDeleteHistory, l as listHistory, H as HISTORY_REV_KEY, a as Markdown, p as putHistory } from "./Markdown-BfmxLQqd.js";
import { F as FOLDER_MAX, s as setRating, b as setArchived, m as moveToFolder, f as createFolder, l as loadPrefs, o as onPrefsChanged, R as ResizeHandle, d as READ_DONE, S as Stars, g as getFolders, h as READ_POS_PREFIX, r as renameFolder, i as deleteFolder, a as askAndDelete } from "./ResizeHandle-BugBAUAE.js";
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
const ALL = "*";
const UNFILED = "";
const ARCHIVE = "\0archive";
const FIVE = "\0five";
const DOCS = "\0docs";
const MARKS = "\0marks";
const HISTORY = "\0history";
const CATEGORIES = [UNFILED, ALL, DOCS, FIVE, ARCHIVE, MARKS, HISTORY];
const isFolderName = (v) => !!v && !CATEGORIES.includes(v);
const PAGE_DRAG_TYPE = "application/x-markread-page";
const viewName = (v) => ({ [ALL]: "全部", [UNFILED]: "Inbox", [DOCS]: "PDF / 电子书", [FIVE]: "五星", [ARCHIVE]: "归档", [MARKS]: "高亮与解释", [HISTORY]: "查询记录" })[v] ?? v;
function Nav({ folders, counts, selected, onSelect }) {
  const [draft, setDraft] = reactExports.useState();
  const [dropOver, setDropOver] = reactExports.useState();
  const dropProps = (target) => ({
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
  });
  const look = (v) => dropOver === v ? "border-[#2563EB] bg-blue-50 text-[#2563EB]" : selected === v ? "border-[#2563EB] bg-white font-medium text-[#2563EB] shadow-sm" : "border-transparent text-gray-600 hover:bg-gray-200/70";
  const category = (v, label, title, drop = false) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "button",
    {
      "data-view": label,
      "aria-pressed": selected === v,
      title,
      onClick: () => onSelect(v),
      ...drop ? dropProps(v) : {},
      className: `flex min-w-0 items-baseline justify-center gap-1 rounded-lg border px-1 py-1.5 text-[13px] ${look(v)}`,
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 truncate", children: label }),
        counts[v] != null && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-none text-[11px] font-normal tabular-nums text-gray-400", children: counts[v] })
      ]
    },
    v
  );
  const create = async () => {
    const name = await createFolder(draft ?? "");
    setDraft(void 0);
    if (name) onSelect(name);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("nav", { "aria-label": "分类和文件夹", children: [
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "grid gap-0.5", style: { gridTemplateColumns: "repeat(auto-fill, minmax(72px, 1fr))" }, children: [
      category(UNFILED, "Inbox", "还没归类（没有放进文件夹）的文章", true),
      category(ALL, "全部", "所有没有归档的文章"),
      category(DOCS, "PDF·书", "导入的 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ），以及转成网页的版本。在设置里导入"),
      category(FIVE, "★ 五星", "打了五星的文章（含已归档的；可把文章拖到这里打五星）", true),
      category(ARCHIVE, "归档", "归档的文章不在「全部」和文件夹里显示（可把文章拖到这里归档）", true),
      category(MARKS, "高亮", "划线、笔记和保存的解释"),
      category(HISTORY, "查询记录", "查过的词和 AI 解释")
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-1.5 flex max-h-[92px] flex-wrap items-center gap-1 overflow-y-auto border-t border-gray-200 pt-1.5", children: [
      folders.map((f) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          "aria-pressed": selected === f,
          onClick: () => onSelect(f),
          ...dropProps(f),
          title: `${f}（可把文章拖到这里）`,
          className: `flex max-w-full items-center gap-1 rounded-lg border px-2 py-1 text-[12.5px] ${look(f)}`,
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { "aria-hidden": true, children: "📁" }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 truncate", children: f }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-none text-[11px] font-normal tabular-nums text-gray-400", children: counts[f] ?? 0 })
          ]
        },
        f
      )),
      draft != null ? /* @__PURE__ */ jsxRuntimeExports.jsx(
        "input",
        {
          autoFocus: true,
          value: draft,
          maxLength: FOLDER_MAX,
          placeholder: "文件夹名称",
          onChange: (e) => setDraft(e.target.value),
          onKeyDown: (e) => {
            if (e.key === "Enter") void create();
            else if (e.key === "Escape") setDraft(void 0);
          },
          onBlur: () => draft.trim() ? void create() : setDraft(void 0),
          className: "w-28 rounded-lg border border-[#2563EB] bg-white px-2 py-1 text-[12.5px] outline-none"
        }
      ) : /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          onClick: () => setDraft(""),
          title: "新建文件夹",
          className: "rounded-lg px-2 py-1 text-[12.5px] text-gray-400 hover:bg-gray-200/70 hover:text-gray-700",
          children: "＋ 新建文件夹"
        }
      )
    ] })
  ] });
}
async function readHighlights() {
  const all = await chrome.storage.local.get(null);
  return Object.entries(all).filter(([k]) => k.startsWith(LOCAL_HL_PREFIX)).map(([k, v]) => ({ url: k.slice(LOCAL_HL_PREFIX.length), marks: Object.entries(v && typeof v === "object" ? v : {}).filter(([, m]) => m && typeof m === "object").map(([id, m]) => ({ id, text: String(m.text ?? ""), note: m.note, explain: Array.isArray(m.explain) ? m.explain.filter((e) => e && typeof e === "object") : void 0 })) })).filter((p) => p.marks.length > 0);
}
const LAYOUT_KEY = "savedLayout";
const LEFT = { min: 260, max: 640, def: 360 };
const FOLDER_KEY = "mr-folder";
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
  const [pages, setPages] = reactExports.useState(null);
  const [theme, setTheme] = reactExports.useState("light");
  reactExports.useEffect(() => {
    void loadPrefs().then((p) => setTheme(p.theme));
    return onPrefsChanged((p) => setTheme(p.theme));
  }, []);
  const [localIds, setLocalIds] = reactExports.useState(/* @__PURE__ */ new Set());
  const [search, setSearch] = reactExports.useState("");
  const [notice, setNotice] = reactExports.useState("");
  const [picked, setPicked] = reactExports.useState(() => sessionStorage.getItem(FOLDER_KEY) ?? void 0);
  const pickView = (f) => {
    setPicked(f);
    setRenaming(void 0);
    sessionStorage.setItem(FOLDER_KEY, f);
  };
  const [renaming, setRenaming] = reactExports.useState();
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
  }, [sel?.src]);
  const [focusMark, setFocusMark] = reactExports.useState();
  reactExports.useEffect(() => {
    const onMessage = (e) => {
      if (e.origin !== location.origin || e.source !== frame.current?.contentWindow) return;
      const d = e.data;
      if (d?.source !== "markread-reader" || !d.url) return;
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
  const openImported = reactExports.useRef(() => {
  });
  reactExports.useEffect(() => {
    const onMessage = (e) => {
      const d = e.data;
      if (e.origin === location.origin && d?.source === "markread-settings" && d.type === "open-page" && d.id) openImported.current(d.id);
    };
    window.addEventListener("message", onMessage);
    return () => window.removeEventListener("message", onMessage);
  }, []);
  const sameUrl = (a, b) => !!a && !!b && normalizeUrl(a) === normalizeUrl(b);
  reactExports.useEffect(() => {
    if (picked !== MARKS || !hlList.current) return;
    const sel2 = focusMark ? `[data-mark-id="${CSS.escape(focusMark.id)}"]` : "[data-current-page]";
    hlList.current.querySelector(sel2)?.scrollIntoView({ block: focusMark ? "center" : "start", behavior: "smooth" });
  }, [picked, readingUrl, focusMark]);
  const gotoMark = (url, id) => {
    setFocusMark({ url, id, n: Date.now() });
    if (sameUrl(url, readingUrl) && frame.current?.contentWindow) frame.current.contentWindow.postMessage({ source: "markread-page", type: "goto", id }, location.origin);
    else if (url.startsWith("book:")) openReader("", "", url.slice(5));
    else openReader(url, url, void 0, id);
  };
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
  const firstId = reactExports.useRef();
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
      setLocalIds(await articleIds().catch(() => /* @__PURE__ */ new Set()));
      const all = await chrome.storage.local.get(null);
      const positions = Object.entries(all).filter(([k]) => k.startsWith(READ_POS_PREFIX + "saved:")).map(([k, v]) => [k.slice((READ_POS_PREFIX + "saved:").length), v]);
      setProgress(Object.fromEntries(positions.map(([id, v]) => [id, Number(v?.ratio) || 0])));
      setReadAt(Object.fromEntries(positions.map(([id, v]) => [id, (Number(v?.ratio) || 0) > 0.01 ? Number(v?.at) || 0 : 0])));
    };
    let timer;
    let busy = false;
    const reload = () => {
      clearTimeout(timer);
      timer = window.setTimeout(() => {
        if (busy) return reload();
        busy = true;
        void load().catch((e) => console.warn("[MarkRead] 读取列表失败：", e)).finally(() => {
          busy = false;
        });
      }, 80);
    };
    busy = true;
    void load().finally(() => {
      busy = false;
    });
    const listener = (changes, area) => {
      const keys = Object.keys(changes);
      if (area === "local" && keys.length && keys.every((k) => k.startsWith(READ_POS_PREFIX) || k === "readerPrefs")) {
        const upd = {};
        for (const k of keys) if (k.startsWith(READ_POS_PREFIX + "saved:")) upd[k.slice((READ_POS_PREFIX + "saved:").length)] = Number(changes[k].newValue?.ratio) || 0;
        if (Object.keys(upd).length) setProgress((p) => ({ ...p, ...upd }));
        const at = {};
        for (const k of keys) if (k.startsWith(READ_POS_PREFIX + "saved:")) {
          const v = changes[k].newValue;
          if ((Number(v?.ratio) || 0) > 0.01) at[k.slice((READ_POS_PREFIX + "saved:").length)] = Number(v?.at) || 0;
        }
        if (Object.keys(at).length) setReadAt((r) => ({ ...r, ...at }));
        return;
      }
      reload();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      clearTimeout(timer);
      chrome.storage.onChanged.removeListener(listener);
    };
  }, []);
  const [refetch, setRefetch] = reactExports.useState({});
  const [reloadNonce, setReloadNonce] = reactExports.useState(0);
  const refetchPage = async (p) => {
    setRefetch((r) => ({ ...r, [p.id]: "正在重新抓取…" }));
    const res = await chrome.runtime.sendMessage({ type: "PAGE_REFETCH", id: p.id }).catch((e) => ({ ok: false, error: String(e) }));
    setRefetch((r) => {
      const { [p.id]: _x, ...rest } = r;
      return res?.ok ? rest : { ...rest, [p.id]: `失败：${res?.error ?? "后台没有响应"}` };
    });
    if (res?.ok) setReloadNonce((n) => n + 1);
  };
  const remove = async (p) => {
    await askAndDelete(p);
  };
  const clearHighlights = async (url) => {
    if (confirm("删除这个网页上的全部高亮？其他设备上也会一起删除。")) await editHighlights(url, (saved) => {
      for (const k of Object.keys(saved)) delete saved[k];
    });
  };
  const readerSrc = (url, title, id, hl) => {
    const pdf = id ? (pages ?? []).find((p) => p.id === id && p.kind === "pdf") : void 0;
    if (pdf) return chrome.runtime.getURL(`pdf/index.html#saved=${encodeURIComponent(pdf.id)}`);
    const book = id ? (pages ?? []).find((p) => p.id === id && p.kind === "ebook") : void 0;
    if (book) return chrome.runtime.getURL(`book/index.html#saved=${encodeURIComponent(book.id)}&embed=1`);
    const cand = id ?? (pages ?? []).find((p) => p.url === url)?.id;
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
      const fileOf = (a) => p.kind === "pdf" ? a?.pdf : a?.book;
      if (!fileOf(art)) {
        const res = await chrome.runtime.sendMessage({ type: "PAGE_DOWNLOAD", id: p.id }).catch(() => void 0);
        if (!res?.ok) throw new Error(res?.error ?? "文件不在这台电脑上，也没能从 Google Drive 下载。");
        art = await getArticle(p.id).catch(() => void 0);
      }
      const file = fileOf(art);
      if (!file) throw new Error("找不到这个文件。");
      const progress2 = (done, total) => say(`正在转换 ${done}/${total}…`);
      let out;
      if (p.kind === "pdf") {
        const { pdfToArticle } = await __vitePreload(async () => {
          const { pdfToArticle: pdfToArticle2 } = await import("./pdfToHtml-pnP1HKyS.js");
          return { pdfToArticle: pdfToArticle2 };
        }, true ? [] : void 0, import.meta.url);
        const r = await pdfToArticle(file, p.title, progress2);
        out = { ...r, chapters: r.pages };
      } else {
        const { bookToArticle } = await __vitePreload(async () => {
          const { bookToArticle: bookToArticle2 } = await import("./bookToHtml-13HhknFK.js");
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
  const openById = async (id) => {
    const p = (await listPages()).find((x) => x.id === id);
    if (p) setSel({ key: id, src: p.kind === "pdf" ? chrome.runtime.getURL(`pdf/index.html#saved=${encodeURIComponent(id)}`) : p.kind === "ebook" ? chrome.runtime.getURL(`book/index.html#saved=${encodeURIComponent(id)}&embed=1`) : readerSrc(p.url, p.title, id) });
  };
  openImported.current = (id) => {
    setSettingsOpen(false);
    void openById(id);
  };
  const [importBusy, setImportBusy] = reactExports.useState("");
  const importDropped = async (files) => {
    const r = await importFiles(files, isFolderName(picked) ? picked : void 0, setImportBusy);
    setImportBusy("");
    setNotice(r.message);
    if (r.lastId) void openById(r.lastId);
  };
  const q = search.trim().toLowerCase();
  const folders = [.../* @__PURE__ */ new Set([...folderList, ...(pages ?? []).map((p) => p.folder).filter((f) => !!f)])];
  const folderCounts = {};
  const live = (pages ?? []).filter((p) => !p.archived);
  const archivedCount = (pages?.length ?? 0) - live.length;
  const fiveCount = (pages ?? []).filter((p) => p.rating === 5).length;
  const docsCount = live.filter(isDocEntry).length;
  for (const p of live) folderCounts[p.folder ?? UNFILED] = (folderCounts[p.folder ?? UNFILED] ?? 0) + 1;
  const folder = picked ?? (!q && folderCounts[UNFILED] ? UNFILED : ALL);
  const view = CATEGORIES.includes(folder) || folders.includes(folder) ? folder : ALL;
  const showsPages = view !== MARKS && view !== HISTORY;
  const inView = (p) => view === FIVE ? p.rating === 5 : view === ARCHIVE ? !!p.archived : !p.archived && (view === DOCS ? isDocEntry(p) : isFolderName(view) || view === UNFILED ? (p.folder ?? UNFILED) === view : true);
  const shown = (pages ?? []).filter((p) => inView(p) && (!q || [p.title, p.url, p.siteName].some((s) => (s ?? "").toLowerCase().includes(q))));
  const sort = layout.sort ?? "added";
  if (sort === "title") shown.sort((a, b) => (a.title || a.url).localeCompare(b.title || b.url, "zh"));
  else if (sort === "rating") shown.sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0) || (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
  else if (sort === "read") shown.sort((a, b) => (readAt[b.id] ?? 0) - (readAt[a.id] ?? 0) || (b.savedAt ?? "").localeCompare(a.savedAt ?? ""));
  const seen = reactExports.useRef({ all: /* @__PURE__ */ new Set(), shown: [] });
  reactExports.useEffect(() => {
    if (!pages) return;
    const { all, shown: before } = seen.current;
    if (sel && all.has(sel.key) && !pages.some((p) => p.id === sel.key)) {
      const i = before.indexOf(sel.key);
      const next = i < 0 ? void 0 : [...before.slice(i + 1), ...before.slice(0, i).reverse()].map((id) => pages.find((p) => p.id === id)).find((p) => p);
      if (next) openReader(next.url, next.title, next.id);
      else setSel(void 0);
    }
    seen.current = { all: new Set(pages.map((p) => p.id)), shown: shown.map((p) => p.id) };
  });
  const totalSize = (pages ?? []).reduce((s, p) => s + p.size, 0);
  const first = live.find((p) => p.id === firstId.current) ?? live.find((p) => !p.folder) ?? live[0];
  firstId.current = first?.id;
  const currentForHl = sel ?? (first ? { key: first.id } : void 0);
  const readingNow = readingUrl || (pages ?? []).find((p) => p.id === currentForHl?.key)?.url || currentForHl?.key || "";
  const pageHighlights = highlights.filter((h) => sameUrl(h.url, readingNow));
  const pageMarkCount = pageHighlights.reduce((n, h) => n + h.marks.length, 0);
  const titleOf = (url) => (url.startsWith("book:") ? (pages ?? []).find((p) => p.id === url.slice(5)) : (pages ?? []).find((p) => sameUrl(p.url, url)))?.title || url;
  const screenHighlights = visibleMarks ? pageHighlights.map((h) => ({ ...h, marks: visibleMarks.map((id) => h.marks.find((m) => m.id === id)).filter((m) => !!m) })).filter((h) => h.marks.length) : pageHighlights;
  const shownHighlights = (hlScope === "all" ? highlights : hlScope === "screen" ? screenHighlights : pageHighlights).filter((h) => !q || (h.url ?? "").toLowerCase().includes(q) || h.marks.some((m) => [m.text ?? "", m.note ?? ""].some((t) => t.toLowerCase().includes(q))));
  const syncPercent = Math.round(syncUsed / chrome.storage.sync.QUOTA_BYTES * 100);
  const pendingCount = (pages ?? []).filter((p) => p.pending).length;
  const current = sel ?? (first ? { key: first.id, src: readerSrc(first.url, first.title, first.id) } : void 0);
  const pageList = reactExports.useRef(null);
  const listed = !!current && shown.some((p) => p.id === current.key);
  reactExports.useEffect(() => {
    if (listed) pageList.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [current?.key, view, listed]);
  const removeFolder = async () => {
    const n = (pages ?? []).filter((p) => p.folder === view).length;
    if (!confirm(`删除文件夹「${view}」？${n ? `里面的 ${n} 篇会移到「Inbox」，不会被删除。` : ""}`)) return;
    await deleteFolder(view);
    pickView(UNFILED);
  };
  const submitRename = async () => {
    const name = await renameFolder(view, renaming ?? "");
    setRenaming(void 0);
    if (name) pickView(name);
  };
  const btn = "whitespace-nowrap rounded-md border border-gray-200 px-1.5 py-0.5 text-[11px] text-gray-500 hover:bg-gray-50";
  const delBtn = "whitespace-nowrap rounded-md border border-gray-200 px-1.5 py-0.5 text-[11px] text-gray-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600";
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
                title: [`共 ${pages?.length ?? 0} 篇，${formatSize(totalSize)}`, `Google 账户同步空间已用 ${syncPercent}%（${formatSize(syncUsed)} / 100 KB）`, drive.lastError ?? ""].filter(Boolean).join("\n"),
                children: [
                  "Drive：",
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
              onClick: () => setSettingsOpen(true),
              title: "设置（模型、同步、Anki、导入 PDF / 电子书）",
              "aria-label": "设置",
              className: "flex-none rounded-md px-1.5 py-1 text-[15px] leading-none text-gray-500 hover:bg-gray-200/70 hover:text-gray-800",
              children: "⚙"
            }
          ),
          /* @__PURE__ */ jsxRuntimeExports.jsx(
            "button",
            {
              onClick: () => saveLayout({ leftHidden: true }),
              title: "隐藏左栏",
              "aria-label": "隐藏左栏",
              className: "flex-none rounded-md px-1.5 py-1 text-[15px] leading-none text-gray-400 hover:bg-gray-200/70 hover:text-gray-700",
              children: "«"
            }
          )
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            type: "search",
            placeholder: view === MARKS ? "搜索划线和笔记…" : view === HISTORY ? "搜索查询记录…" : "搜索标题、网址或站点…",
            value: search,
            onChange: (e) => setSearch(e.target.value),
            className: "mb-2 w-full rounded-lg border border-gray-200 bg-white px-3 py-1.5 text-[13px] outline-none focus:border-[#2563EB]"
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          Nav,
          {
            folders,
            selected: view,
            onSelect: pickView,
            counts: { ...folderCounts, [UNFILED]: folderCounts[UNFILED] ?? 0, [ALL]: live.length, [DOCS]: docsCount, [FIVE]: fiveCount, [ARCHIVE]: archivedCount }
          }
        ),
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
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex flex-none items-center gap-2 border-t border-gray-200 px-4 py-1.5 text-[12px] text-gray-500", "data-view-header": true, children: [
        renaming != null ? /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            autoFocus: true,
            value: renaming,
            maxLength: FOLDER_MAX,
            "aria-label": "新名称",
            onChange: (e) => setRenaming(e.target.value),
            onKeyDown: (e) => {
              if (e.key === "Enter") void submitRename();
              else if (e.key === "Escape") setRenaming(void 0);
            },
            onBlur: () => renaming.trim() ? void submitRename() : setRenaming(void 0),
            className: "min-w-0 flex-1 rounded-md border border-[#2563EB] bg-white px-2 py-0.5 text-[12.5px] outline-none"
          }
        ) : /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "min-w-0 flex-1 truncate", children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("b", { className: "font-semibold text-gray-800", children: viewName(view) }),
          showsPages && pages ? ` · ${shown.length} 篇` : ""
        ] }),
        isFolderName(view) && renaming == null && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "flex-none hover:text-[#2563EB]", onClick: () => setRenaming(view), children: "重命名" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "flex-none hover:text-red-600", onClick: () => void removeFolder(), children: "删除文件夹" })
        ] }),
        view === DOCS && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "flex-none text-[#2563EB] hover:underline", onClick: () => setSettingsOpen(true), children: "＋ 导入" }),
        view === MARKS && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "flex flex-none gap-0.5 rounded-lg bg-gray-200/70 p-0.5", children: [["screen", "当前屏"], ["article", "整篇"], ["all", "所有网页"]].map(([k, label]) => /* @__PURE__ */ jsxRuntimeExports.jsx(
          "button",
          {
            onClick: () => setHlScope(k),
            className: `rounded-md px-1.5 py-0.5 text-[11px] ${hlScope === k ? "bg-white font-medium shadow-sm" : "hover:text-gray-800"}`,
            children: label
          },
          k
        )) }),
        showsPages && /* @__PURE__ */ jsxRuntimeExports.jsx(
          "select",
          {
            value: sort,
            onChange: (e) => saveLayout({ sort: e.target.value }),
            "aria-label": "排序",
            title: "排序",
            className: "flex-none rounded-md border border-gray-200 bg-white px-1 py-0.5 text-[11.5px] text-gray-600 outline-none focus:border-[#2563EB]",
            children: Object.keys(SORTS).map((k) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: k, children: SORTS[k] }, k))
          }
        )
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "div",
        {
          className: "min-h-0 flex-1 overflow-y-auto px-4 pb-3",
          onDragOver: (e) => {
            if (showsPages && e.dataTransfer.types.includes("Files")) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }
          },
          onDrop: (e) => {
            if (showsPages && e.dataTransfer.files.length) {
              e.preventDefault();
              void importDropped(e.dataTransfer.files);
            }
          },
          children: view === HISTORY ? /* @__PURE__ */ jsxRuntimeExports.jsx(HistoryTab, { q, openReader: (u, t) => openReader(u, t || u) }) : view === MARKS ? /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mb-2 truncate text-[11.5px] text-gray-400", children: hlScope === "screen" ? "正文当前这一屏的划线与解释" : hlScope === "article" ? `这篇文章的全部划线（${pageMarkCount}）` : "所有网页的划线" }),
            shownHighlights.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] text-gray-400", children: q ? "没有匹配的结果" : hlAll ? "还没有高亮。在网页上选中文字，点工具栏里的「高亮」或「解释」。" : !pageMarkCount ? "这篇还没有高亮和解释。在右边正文里选中文字，点「高亮」或「解释」。" : `这一屏没有划线。这篇共 ${pageMarkCount} 条，读到有划线的地方会显示在这里。` }) : /* @__PURE__ */ jsxRuntimeExports.jsxs("ul", { ref: hlList, className: "space-y-2", children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("style", { children: MARKDOWN_CSS }),
              shownHighlights.map((h) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
                "li",
                {
                  "data-current-page": sameUrl(h.url, readingUrl) || void 0,
                  className: `scroll-mt-2 rounded-xl border bg-white p-3 ${sameUrl(h.url, readingUrl) || current?.key === h.url ? "border-[#2563EB]" : "border-gray-200"}`,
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
                    /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { className: "space-y-1.5", children: h.marks.map((m) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
                      "li",
                      {
                        "data-mark-id": m.id,
                        className: `border-l-[3px] bg-yellow-50 px-2 py-1 text-[12px] leading-relaxed transition-shadow ${focusMark?.id === m.id && sameUrl(focusMark.url, h.url) ? "border-[#2563EB] ring-2 ring-[#2563EB]/40" : "border-yellow-300"}`,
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
                          m.explain?.map((e, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { open: hlScope === "screen", className: "group mt-1 text-gray-600", children: [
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
                    )) })
                  ]
                },
                h.url
              ))
            ] })
          ] }) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            importBusy && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mb-2 truncate text-[11px] text-[#2563EB]", children: importBusy }),
            pages === null ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] text-gray-400", children: "加载中…" }) : shown.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] leading-relaxed text-gray-400", children: q ? "没有匹配的结果" : view === ARCHIVE ? "没有归档的文章。" : view === FIVE ? "还没有五星的文章。给文章打五星，或把文章拖到「★ 五星」上。" : view === DOCS ? "还没有 PDF 和电子书。点上面的「＋ 导入」，或把文件拖到这里。" : view === UNFILED ? "Inbox 是空的，都归类好了。" : isFolderName(view) ? "这个文件夹里还没有文章。可以把其他分类里的文章拖到上面的文件夹上。" : "还没有保存任何网页。在网页上点扩展图标 →「保存正文」，或按 Alt+Shift+S。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { ref: pageList, className: "space-y-1.5", children: shown.map((p) => {
              const onlyElsewhere = !localIds.has(p.id);
              const active = current?.key === p.id;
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
                  "aria-current": active || void 0,
                  className: `group relative cursor-pointer scroll-my-2 overflow-hidden rounded-xl border px-3 py-2.5 ${active ? "border-[#2563EB] bg-blue-50 shadow-sm" : "border-gray-200 bg-white hover:border-gray-300"}`,
                  children: [
                    active && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "absolute bottom-0 left-0 top-0 w-1 bg-[#2563EB]", "aria-hidden": true }),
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
                      active && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-[#2563EB] px-1 font-medium text-white", children: "正在读" }),
                      isDocEntry(p) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-red-50 px-1 font-medium text-red-600", children: fileBadge(p) }),
                      view === ALL && p.folder && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "max-w-[120px] truncate rounded bg-blue-50 px-1 text-[#2563EB]", title: "所在文件夹", children: p.folder }),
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
                    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: `mt-1.5 flex-wrap gap-1 ${active ? "flex" : "hidden group-hover:flex"}`, onClick: (e) => e.stopPropagation(), children: [
                      /* @__PURE__ */ jsxRuntimeExports.jsxs(
                        "select",
                        {
                          value: p.folder ?? UNFILED,
                          onChange: (e) => void moveToFolder([p.id], e.target.value || void 0),
                          title: "移到文件夹",
                          className: "max-w-[88px] rounded-md border border-gray-200 bg-white px-1 py-0.5 text-[11px] text-gray-500",
                          children: [
                            /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: UNFILED, children: p.folder ? "移出文件夹" : "移到文件夹…" }),
                            folders.map((f) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: f, children: f }, f))
                          ]
                        }
                      ),
                      p.driveFileId && /* @__PURE__ */ jsxRuntimeExports.jsx("a", { href: `https://drive.google.com/file/d/${p.driveFileId}/view`, target: "_blank", rel: "noreferrer", className: btn, title: "在 Google Drive 中打开", children: "Drive ↗" }),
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
                          disabled: !!refetch[p.id]?.startsWith("正在"),
                          className: btn,
                          title: "重新打开原网页提取正文，覆盖保存的内容（文件夹、阅读位置、高亮保留）",
                          children: refetch[p.id]?.startsWith("正在") ? "抓取中…" : "重新抓取"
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
                    converting[p.id]?.startsWith("失败") && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-1 text-[11px] text-red-600", children: [
                      "转成网页",
                      converting[p.id]
                    ] }),
                    refetch[p.id]?.startsWith("失败") && /* @__PURE__ */ jsxRuntimeExports.jsxs("p", { className: "mt-1 text-[11px] text-red-600", children: [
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
      )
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
  state = {};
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
