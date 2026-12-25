const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./bookToHtml-13HhknFK.js","./view-BDW4FABV.js","./preload-helper-DChMlIcJ.js"])))=>i.map(i=>d[i]);
import { r as reactExports, j as jsxRuntimeExports, b as articleIds, g as getArticle, a as putArticle, c as clientExports } from "./idb-DmL6rQjH.js";
import { i as importFiles } from "./importFiles-na6en-P7.js";
import { _ as __vitePreload } from "./preload-helper-DChMlIcJ.js";
import { i as isDocEntry, a as fileBadge, b as isFileEntry, c as inDocs, d as inInbox, m as migratePages, l as listPages, e as editPages } from "./pages-DFFcLPKW.js";
import { p as putHistory } from "./history-l74fBt1z.js";
import { F as FOLDER_MAX, f as deleteFolder, g as createFolder, r as renameFolder, s as setRating, b as setArchived, m as moveToFolder, d as READ_DONE, S as Stars, l as loadPrefs, o as onPrefsChanged, R as ResizeHandle, h as getFolders, i as READ_POS_PREFIX, a as askAndDelete } from "./ResizeHandle-Cm_gId_l.js";
const ALL = "*";
const UNFILED = "";
const ARCHIVE = "\0archive";
const FIVE = "\0five";
const DOCS = "\0docs";
const CATEGORIES = [UNFILED, ALL, DOCS, FIVE, ARCHIVE];
const isFolderName = (v) => !!v && !CATEGORIES.includes(v);
const PAGE_DRAG_TYPE = "application/x-markread-page";
const DOC_DRAG_TYPE = "application/x-markread-doc";
function Nav({ folders, counts, selected, onSelect }) {
  const [creating, setCreating] = reactExports.useState(false);
  const [renaming, setRenaming] = reactExports.useState(false);
  const [draft, setDraft] = reactExports.useState("");
  const [menu, setMenu] = reactExports.useState();
  const [dropOver, setDropOver] = reactExports.useState();
  const box = reactExports.useRef(null);
  reactExports.useEffect(() => {
    setRenaming(false);
    setMenu(void 0);
    box.current?.querySelector('[aria-pressed="true"]')?.scrollIntoView({ block: "nearest" });
  }, [selected]);
  const accepts = (target, types) => types.includes(PAGE_DRAG_TYPE) && (target === UNFILED ? !types.includes(DOC_DRAG_TYPE) : target === DOCS ? types.includes(DOC_DRAG_TYPE) : true);
  const dropProps = (target) => ({
    onDragOver: (e) => {
      if (accepts(target, e.dataTransfer.types)) {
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
      if (id) void (target === FIVE ? setRating(id, 5) : target === ARCHIVE ? setArchived([id], true) : moveToFolder([id], isFolderName(target) ? target : void 0));
    }
  });
  const finish = async (save) => {
    const name = !save || !draft.trim() ? void 0 : creating ? await createFolder(draft) : await renameFolder(selected, draft);
    setCreating(false);
    setRenaming(false);
    setDraft("");
    if (name) onSelect(name);
  };
  const remove = async () => {
    const n = counts[selected] ?? 0;
    setMenu(void 0);
    if (!confirm(`删除文件夹「${selected}」？${n ? `里面的 ${n} 篇回到「Inbox」或「PDF·书」，不会被删除。` : ""}`)) return;
    await deleteFolder(selected);
    onSelect(UNFILED);
  };
  const input = /* @__PURE__ */ jsxRuntimeExports.jsx(
    "input",
    {
      autoFocus: true,
      value: draft,
      maxLength: FOLDER_MAX,
      placeholder: "文件夹名称",
      "aria-label": "文件夹名称",
      onChange: (e) => setDraft(e.target.value),
      onKeyDown: (e) => {
        if (e.key === "Enter") void finish(true);
        else if (e.key === "Escape") void finish(false);
      },
      onBlur: () => void finish(true),
      className: "w-24 rounded-md border border-[#2563EB] bg-white px-1.5 py-0.5 text-[12px] outline-none"
    },
    "name"
  );
  const chip = (v, label, title, drop = true) => {
    const on = selected === v;
    return /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: `inline-flex max-w-full items-center rounded-md border text-[12px] ${dropOver === v ? "border-[#2563EB] bg-blue-50 text-[#2563EB]" : on ? "border-[#2563EB] bg-[#2563EB] text-white" : "border-gray-200 bg-white text-gray-600 hover:border-gray-300"}`, children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "button",
        {
          "data-view": label,
          "aria-pressed": on,
          title,
          onClick: () => onSelect(v),
          ...drop ? dropProps(v) : {},
          className: "flex min-w-0 items-baseline gap-1 px-1.5 py-0.5",
          children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 truncate", children: label }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "flex-none text-[10.5px] tabular-nums opacity-60", children: counts[v] ?? 0 })
          ]
        }
      ),
      on && isFolderName(v) && /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          "aria-label": "文件夹操作",
          title: "重命名 / 删除文件夹",
          className: "flex-none py-0.5 pr-1.5 leading-none opacity-80 hover:opacity-100",
          onClick: (e) => {
            const r = e.currentTarget.getBoundingClientRect();
            setMenu(menu ? void 0 : { x: Math.max(8, r.right - 96), y: r.bottom + 4 });
          },
          children: "⋯"
        }
      )
    ] }, v);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("nav", { ref: box, "aria-label": "分类和文件夹", className: "flex max-h-[80px] flex-wrap items-center gap-1 overflow-y-auto", children: [
    chip(UNFILED, "Inbox", "还没放进文件夹的文章"),
    chip(ALL, "全部", "所有没有归档的文章", false),
    chip(DOCS, "PDF·书", "还没放进文件夹的 PDF 和电子书，以及转成网页的版本。在 ⚙ 设置里导入"),
    folders.map((f) => renaming && f === selected ? input : chip(f, f, `文件夹「${f}」（可把文章拖到这里）`)),
    creating ? input : /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        onClick: () => {
          setDraft("");
          setRenaming(false);
          setCreating(true);
        },
        title: "新建文件夹",
        "aria-label": "新建文件夹",
        className: "rounded-md border border-dashed border-gray-300 px-1.5 py-0.5 text-[12px] text-gray-500 hover:border-[#2563EB] hover:text-[#2563EB]",
        children: "＋"
      }
    ),
    chip(FIVE, "★", "打了五星的文章（含已归档的；可把文章拖到这里打五星）"),
    chip(ARCHIVE, "归档", "归档的文章不在「全部」和文件夹里显示（可把文章拖到这里归档）"),
    menu && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "fixed inset-0 z-40", onClick: () => setMenu(void 0) }),
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { role: "menu", className: "fixed z-50 w-24 rounded-lg border border-gray-200 bg-white py-1 text-[12px] text-gray-700 shadow-lg", style: { left: menu.x, top: menu.y }, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { role: "menuitem", className: "block w-full px-3 py-1 text-left hover:bg-gray-100", onClick: () => {
          setMenu(void 0);
          setDraft(selected);
          setRenaming(true);
        }, children: "重命名" }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { role: "menuitem", className: "block w-full px-3 py-1 text-left hover:bg-gray-100 hover:text-red-600", onClick: () => void remove(), children: "删除文件夹" })
      ] })
    ] })
  ] });
}
const day = (iso) => new Date(iso).toLocaleDateString("zh-CN", { month: "numeric", day: "numeric" });
const full = (iso) => new Date(iso).toLocaleString("zh-CN", { year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit" });
function formatSize(bytes) {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
function PageCard({ page: p, active, view, folders, progress, readAt, local, connected, task, onOpen, onDelete, onRefetch, onConvert }) {
  const btn = "whitespace-nowrap rounded px-1.5 py-0.5 hover:bg-gray-100";
  const busy = !!task && !task.includes("失败");
  const more = (v) => {
    if (v === "refetch") onRefetch();
    else if (v === "convert") onConvert();
    else if (v === "drive") window.open(`https://drive.google.com/file/d/${p.driveFileId}/view`, "_blank", "noreferrer");
    else if (v.startsWith("folder:")) void moveToFolder([p.id], v.slice(7) || void 0);
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "li",
    {
      "data-page": p.id,
      onClick: onOpen,
      "aria-current": active || void 0,
      draggable: true,
      onDragStart: (e) => {
        e.dataTransfer.setData(PAGE_DRAG_TYPE, p.id);
        if (isDocEntry(p)) e.dataTransfer.setData(DOC_DRAG_TYPE, "1");
        e.dataTransfer.effectAllowed = "move";
      },
      className: `relative cursor-pointer scroll-my-1 overflow-hidden rounded-lg border px-2.5 py-1.5 ${active ? "border-[#2563EB] bg-blue-50" : "border-gray-200 bg-white hover:border-gray-300"}`,
      children: [
        active && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "absolute bottom-0 left-0 top-0 w-1 bg-[#2563EB]", "aria-hidden": true }),
        progress > 0.01 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: `absolute bottom-0 left-0 h-[2px] ${progress >= READ_DONE ? "bg-emerald-400" : "bg-[#2563EB]/60"}`, style: { width: `${Math.min(100, Math.round(progress * 100))}%` }, "aria-hidden": true }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: `line-clamp-2 text-[13px] font-semibold leading-snug ${active ? "text-[#2563EB]" : ""}`, title: p.title, children: p.title }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mt-0.5 flex h-[18px] items-center gap-x-2 overflow-hidden whitespace-nowrap text-[11px] text-gray-500", children: [
          active && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-[#2563EB] px-1 font-medium text-white", children: "正在读" }),
          isDocEntry(p) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-red-50 px-1 font-medium text-red-600", children: fileBadge(p) }),
          view === ALL && p.folder && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "max-w-[100px] truncate rounded bg-blue-50 px-1 text-[#2563EB]", title: "所在文件夹", children: p.folder }),
          p.pending && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-amber-50 px-1 text-amber-700", title: connected ? p.uploadError ? `上传失败，会自动重试：${p.uploadError}` : "等待下次同步上传" : "还没连接 Google Drive，正文只存在这台电脑上；连接后自动上传", children: "待上传" }),
          p.rating ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-amber-500", title: `${p.rating} 星`, children: "★".repeat(p.rating) }) : null,
          progress >= READ_DONE ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "text-emerald-600", children: "已读完" }) : progress > 0.01 ? /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "text-[#2563EB]", children: [
            Math.round(progress * 100),
            "%"
          ] }) : null,
          /* @__PURE__ */ jsxRuntimeExports.jsx("span", { title: `保存于 ${full(p.savedAt)}${p.size ? `，${formatSize(p.size)}` : ""}${p.driveFileId ? "，已上传到 Google Drive" : ""}`, children: readAt ? `读于 ${day(new Date(readAt).toISOString())}` : day(p.savedAt) }),
          p.siteName && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "min-w-0 truncate", children: p.siteName }),
          !local && p.driveFileId && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-gray-100 px-1", title: "正文在 Google Drive 上，打开时下载到这台电脑", children: "未下载" }),
          !p.driveFileId && !p.pending && !isFileEntry(p) && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "rounded bg-gray-100 px-1", title: "Drive 上没有这篇的文件，打开时会重新读取原网页", children: "仅原网页" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "div",
          {
            onClick: (e) => e.stopPropagation(),
            "data-card-actions": true,
            className: "absolute bottom-1 right-1 card-actions items-center gap-0.5 rounded-md border border-gray-200 bg-white px-1 text-[11px] text-gray-500 shadow-sm",
            children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "px-0.5 text-gray-400", children: /* @__PURE__ */ jsxRuntimeExports.jsx(Stars, { value: p.rating, size: 12, onChange: (v) => void setRating(p.id, v) }) }),
              /* @__PURE__ */ jsxRuntimeExports.jsx(
                "button",
                {
                  onClick: () => void setArchived([p.id], !p.archived),
                  className: btn,
                  title: p.archived ? "放回「全部」（保留原文件夹）" : "归档后不在「全部」和文件夹里显示，在「归档」里能找到",
                  children: p.archived ? "取消归档" : "归档"
                }
              ),
              /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: onDelete, className: btn + " hover:text-red-600", children: "删除" }),
              /* @__PURE__ */ jsxRuntimeExports.jsxs("select", { value: "", onChange: (e) => more(e.target.value), "aria-label": "更多操作", title: "移到文件夹、重新抓取…", className: "w-[58px] rounded bg-white py-0.5 text-[11px] outline-none hover:bg-gray-100", children: [
                /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "", hidden: true, children: "更多…" }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("optgroup", { label: "移到文件夹", children: [
                  p.folder && /* @__PURE__ */ jsxRuntimeExports.jsxs("option", { value: "folder:", children: [
                    isDocEntry(p) ? "PDF·书" : "Inbox",
                    "（移出文件夹）"
                  ] }),
                  folders.filter((f) => f !== p.folder).map((f) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: `folder:${f}`, children: f }, f))
                ] }),
                /* @__PURE__ */ jsxRuntimeExports.jsxs("optgroup", { label: "其他", children: [
                  !isFileEntry(p) && /^https?:/i.test(p.url) && /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "refetch", disabled: busy, children: "重新抓取" }),
                  (p.kind === "pdf" || p.kind === "ebook" && p.format !== "cbz") && /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "convert", disabled: busy, children: "转成网页" }),
                  p.driveFileId && /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: "drive", children: "在 Google Drive 中打开" })
                ] })
              ] })
            ]
          }
        ),
        task && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: `mt-0.5 text-[11px] ${busy ? "text-[#2563EB]" : "text-red-600"}`, children: task })
      ]
    }
  );
}
const LAYOUT_KEY = "savedLayout";
const LEFT = { min: 260, max: 640, def: 360 };
const FOLDER_KEY = "mr-folder";
const SORTS = { added: "最近添加", read: "最近阅读", rating: "评分", title: "标题" };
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
const iconBtn = "flex h-7 w-7 flex-none cursor-pointer items-center justify-center rounded-md text-[15px] leading-none hover:bg-gray-200/70 hover:text-gray-800";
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
    sessionStorage.setItem(FOLDER_KEY, f);
  };
  const [drive, setDrive] = reactExports.useState({ connected: false, status: "未连接" });
  const [searching, setSearching] = reactExports.useState(false);
  const [syncUsed, setSyncUsed] = reactExports.useState(0);
  const [folderList, setFolderList] = reactExports.useState([]);
  const [progress, setProgress] = reactExports.useState({});
  const [readAt, setReadAt] = reactExports.useState({});
  const [sel, setSel] = reactExports.useState();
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
  const readerSrc = (url, title, id) => {
    const pdf = id ? (pages ?? []).find((p) => p.id === id && p.kind === "pdf") : void 0;
    if (pdf) return chrome.runtime.getURL(`pdf/index.html#saved=${encodeURIComponent(pdf.id)}`);
    const book = id ? (pages ?? []).find((p) => p.id === id && p.kind === "ebook") : void 0;
    if (book) return chrome.runtime.getURL(`book/index.html#saved=${encodeURIComponent(book.id)}&embed=1`);
    const cand = id ?? (pages ?? []).find((p) => p.url === url)?.id;
    const q2 = cand ? `saved=${encodeURIComponent(cand)}` : `url=${encodeURIComponent(url)}&title=${encodeURIComponent(title)}`;
    return chrome.runtime.getURL(`reader/index.html?${q2}&embed=1`);
  };
  const openReader = (url, title, id) => setSel({ key: id ?? url, src: readerSrc(url, title, id) });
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
  const docsCount = live.filter(inDocs).length;
  for (const p of live) if (p.folder) folderCounts[p.folder] = (folderCounts[p.folder] ?? 0) + 1;
  const inboxCount = live.filter(inInbox).length;
  const folder = picked ?? (!q && inboxCount ? UNFILED : ALL);
  const view = CATEGORIES.includes(folder) || folders.includes(folder) ? folder : ALL;
  const inView = (p) => view === FIVE ? p.rating === 5 : view === ARCHIVE ? !!p.archived : !p.archived && (view === DOCS ? inDocs(p) : view === UNFILED ? inInbox(p) : isFolderName(view) ? p.folder === view : true);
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
  const first = live.find((p) => p.id === firstId.current) ?? live.find(inInbox) ?? live[0];
  firstId.current = first?.id;
  const syncPercent = Math.round(syncUsed / chrome.storage.sync.QUOTA_BYTES * 100);
  const pendingCount = (pages ?? []).filter((p) => p.pending).length;
  const current = sel ?? (first ? { key: first.id, src: readerSrc(first.url, first.title, first.id) } : void 0);
  const pageList = reactExports.useRef(null);
  const listed = !!current && shown.some((p) => p.id === current.key);
  reactExports.useEffect(() => {
    if (listed) pageList.current?.querySelector("[aria-current]")?.scrollIntoView({ block: "nearest" });
  }, [current?.key, view, listed]);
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
      /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "flex-none px-3 pb-1.5 pt-2", children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "mb-1.5 flex h-7 items-center gap-0.5 text-gray-500", children: [
          searching || search ? /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              type: "search",
              autoFocus: true,
              placeholder: "搜索标题、网址或站点…",
              value: search,
              "aria-label": "搜索",
              onChange: (e) => setSearch(e.target.value),
              onFocus: () => setSearching(true),
              onBlur: () => setSearching(false),
              onKeyDown: (e) => {
                if (e.key === "Escape") {
                  setSearch("");
                  setSearching(false);
                }
              },
              className: "h-7 min-w-0 flex-1 rounded-md border border-[#2563EB] bg-white px-2 text-[13px] text-gray-800 outline-none"
            }
          ) : /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
            /* @__PURE__ */ jsxRuntimeExports.jsxs(
              "div",
              {
                className: "flex min-w-0 flex-1 items-center gap-1.5",
                "data-drive-status": true,
                title: [`Google Drive：${drive.status}${drive.lastSync ? `，上次同步 ${formatDate(drive.lastSync)}` : ""}`, `共 ${pages?.length ?? 0} 篇，${formatSize(totalSize)}`, `Google 账户同步空间已用 ${syncPercent}%（${formatSize(syncUsed)} / 100 KB）`, drive.lastError ?? ""].filter(Boolean).join("\n"),
                children: [
                  /* @__PURE__ */ jsxRuntimeExports.jsx("h1", { className: "flex-none text-[14px] font-semibold text-gray-800", children: "稍后阅读" }),
                  /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: `h-1.5 w-1.5 flex-none rounded-full ${drive.lastError || !drive.connected ? "bg-red-500" : drive.syncing ? "animate-pulse bg-[#2563EB]" : "bg-emerald-400"}`, "aria-hidden": true }),
                  /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: `truncate text-[11px] ${drive.lastError ? "text-red-600" : "text-gray-400"}`, children: [
                    drive.connected && !drive.lastError && !drive.syncing ? "" : `${drive.status} · `,
                    "v",
                    chrome.runtime.getManifest().version
                  ] })
                ]
              }
            ),
            /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setSearching(true), title: "搜索", "aria-label": "搜索", className: iconBtn, children: /* @__PURE__ */ jsxRuntimeExports.jsxs("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", "aria-hidden": true, children: [
              /* @__PURE__ */ jsxRuntimeExports.jsx("circle", { cx: "11", cy: "11", r: "7" }),
              /* @__PURE__ */ jsxRuntimeExports.jsx("path", { d: "m20 20-4-4" })
            ] }) })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsxs("label", { title: `排序：${SORTS[sort]}`, className: `${iconBtn} relative`, children: [
            /* @__PURE__ */ jsxRuntimeExports.jsx("svg", { width: "15", height: "15", viewBox: "0 0 24 24", fill: "none", stroke: "currentColor", strokeWidth: "2.2", strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true, children: /* @__PURE__ */ jsxRuntimeExports.jsx("path", { d: "M7 4v16m0 0-3-3m3 3 3-3M17 20V4m0 0-3 3m3-3 3 3" }) }),
            /* @__PURE__ */ jsxRuntimeExports.jsx("select", { value: sort, onChange: (e) => saveLayout({ sort: e.target.value }), "aria-label": "排序", className: "absolute inset-0 cursor-pointer opacity-0", children: Object.keys(SORTS).map((k) => /* @__PURE__ */ jsxRuntimeExports.jsx("option", { value: k, children: SORTS[k] }, k)) })
          ] }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => setSettingsOpen(true), title: "设置（模型、同步、Anki、导入 PDF / 电子书、查询记录）", "aria-label": "设置", className: iconBtn, children: "⚙" }),
          /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: () => saveLayout({ leftHidden: true }), title: "隐藏左栏", "aria-label": "隐藏左栏", className: iconBtn, children: "«" })
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          Nav,
          {
            folders,
            selected: view,
            onSelect: pickView,
            counts: { ...folderCounts, [UNFILED]: inboxCount, [ALL]: live.length, [DOCS]: docsCount, [FIVE]: fiveCount, [ARCHIVE]: archivedCount }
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
      /* @__PURE__ */ jsxRuntimeExports.jsxs(
        "div",
        {
          className: "min-h-0 flex-1 overflow-y-auto border-t border-gray-200 px-3 py-1.5",
          onDragOver: (e) => {
            if (e.dataTransfer.types.includes("Files")) {
              e.preventDefault();
              e.dataTransfer.dropEffect = "copy";
            }
          },
          onDrop: (e) => {
            if (e.dataTransfer.files.length) {
              e.preventDefault();
              void importDropped(e.dataTransfer.files);
            }
          },
          children: [
            importBusy && /* @__PURE__ */ jsxRuntimeExports.jsx("p", { className: "mb-2 truncate text-[11px] text-[#2563EB]", children: importBusy }),
            pages === null ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] text-gray-400", children: "加载中…" }) : shown.length === 0 ? /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "py-16 text-center text-[13px] leading-relaxed text-gray-400", children: q ? "没有匹配的结果" : view === ARCHIVE ? "没有归档的文章。" : view === FIVE ? "还没有五星的文章。给文章打五星，或把文章拖到「★ 五星」上。" : view === DOCS ? "没有还没归类的 PDF 和电子书。在上面的 ⚙ 设置里导入，或把文件拖到这里。" : view === UNFILED ? "Inbox 是空的，都归类好了。" : isFolderName(view) ? "这个文件夹里还没有文章。可以把其他分类里的文章拖到上面的文件夹上。" : "还没有保存任何网页。在网页上点扩展图标 →「保存正文」，或按 Alt+Shift+S。" }) : /* @__PURE__ */ jsxRuntimeExports.jsx("ul", { ref: pageList, className: "space-y-1", children: shown.map((p) => /* @__PURE__ */ jsxRuntimeExports.jsx(
              PageCard,
              {
                page: p,
                active: current?.key === p.id,
                view,
                folders,
                progress: progress[p.id] ?? 0,
                readAt: sort === "read" ? readAt[p.id] : void 0,
                local: localIds.has(p.id),
                connected: drive.connected,
                task: converting[p.id] ? converting[p.id].startsWith("失败") ? `转成网页${converting[p.id]}` : converting[p.id] : refetch[p.id] && (refetch[p.id].startsWith("失败") ? `重新抓取${refetch[p.id]}` : refetch[p.id]),
                onOpen: () => openReader(p.url, p.title, p.id),
                onDelete: () => void remove(p),
                onRefetch: () => void refetchPage(p),
                onConvert: () => void convertBook(p)
              },
              p.id
            )) })
          ]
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
      current ? /* @__PURE__ */ jsxRuntimeExports.jsx("iframe", { src: current.src, title: "阅读", className: "h-full w-full border-0" }, current.src + "#" + reloadNonce) : /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "flex h-full items-center justify-center text-sm text-gray-400", children: pages === null ? "加载中…" : "在左侧选择一篇文章开始阅读" })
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
