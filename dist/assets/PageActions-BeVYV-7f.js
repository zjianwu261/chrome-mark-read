import { r as reactExports, j as jsxRuntimeExports, S as SAVED_PAGES_KEY } from "./idb-ufl7348O.js";
import { u as useDismiss, o as onPlainKey, a as onAltKey, t as tagsOf, b as isStarred, s as setDone, S as StarButton, c as setStarred, d as countTags, D as DOCS_TAG, e as setArchived, f as setTags } from "./useDismiss-DQ8N-FhR.js";
import { l as listPages } from "./pages-Bb27ehRx.js";
import { i as isDone, s as shelfOf, b as isGoogleDriveFile, c as shelfNames, d as SHELF_MAX, S as SHELVES_KEY, m as matchShelf, e as addShelf, f as setShelf } from "./webdav-LizOKVou.js";
async function askAndDelete(p) {
  if (!confirm(`删除「${p.title}」？Google Drive 上的文件也会移到回收站，其他设备上同样消失。`)) return false;
  const res = await chrome.runtime.sendMessage({ type: "PAGE_DELETE", id: p.id }).catch((e) => ({ ok: false, error: String(e) }));
  if (!res?.ok) alert(`没能删除：${res?.error ?? "后台没有响应"}`);
  return !!res?.ok;
}
const inListPage = () => window.parent !== window;
function NewNoteButton({ brief = false, className = "" }) {
  const open = () => {
    if (inListPage()) window.parent.postMessage({ source: "markread-reader", type: "new-note" }, location.origin);
    else window.open(chrome.runtime.getURL("reader/index.html?new=1"), "_blank");
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-new-note": true, className, title: "新建笔记：简单的文字和贴图笔记（保存在稍后阅读，随 Google Drive 同步）", onClick: open, children: brief ? "＋ 笔记" : "＋ 新建笔记" });
}
function useSavedPage(id) {
  const [pages, setPages] = reactExports.useState([]);
  reactExports.useEffect(() => {
    if (!id) return setPages([]);
    let alive = true;
    const look = () => void listPages().then((l) => {
      if (alive) setPages(l.filter((p) => !p.deleted));
    });
    look();
    const listener = (c, area) => {
      if (area === "local" && c[SAVED_PAGES_KEY]) look();
    };
    chrome.storage.onChanged.addListener(listener);
    return () => {
      alive = false;
      chrome.storage.onChanged.removeListener(listener);
    };
  }, [id]);
  return { page: pages.find((p) => p.id === id), pages };
}
const split = (s) => tagsOf({ tags: s.split(/[,，、\s#＃]+/) });
const CSS_TEXT = `
.pa-box { display: inline-flex; flex: none; }
.pa-pop { position: fixed; z-index: 60; box-sizing: border-box; width: 270px; overflow-y: auto; padding: 8px; border: 1px solid var(--line, #d0d5dd); border-radius: 8px;
  background: var(--bg, #fff); color: var(--fg, #192432); font-size: 13px; font-weight: 400; line-height: 1.5; white-space: normal; box-shadow: 0 8px 24px rgb(0 0 0 / 18%); }
.pa-pop input { box-sizing: border-box; width: 100%; padding: 3px 8px; border: 1px solid var(--link, #2563eb); border-radius: 6px; background: transparent; color: inherit; font: inherit; outline: none; }
.pa-pop button { display: block; width: 100%; padding: 4px 8px; border: 0; border-radius: 6px; background: none; color: inherit; font: inherit; text-align: left; cursor: pointer; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pa-pop button:hover { background: color-mix(in srgb, var(--link, #2563eb) 12%, transparent); color: var(--link, #2563eb); }
.pa-pop .pa-tags { display: flex; flex-wrap: wrap; gap: 4px; margin: 6px 0; max-height: 130px; overflow-y: auto; }
.pa-pop .pa-tags button { width: auto; max-width: 100%; padding: 0 6px; border: 1px solid var(--line, #d0d5dd); color: var(--muted, #6b7280); font-size: 12px; }
.pa-pop .pa-save { width: auto; margin-left: auto; padding: 3px 14px; background: var(--link, #2563eb); color: var(--bg, #fff); }
.pa-pop .pa-save:hover { background: var(--link, #2563eb); color: var(--bg, #fff); opacity: .85; }
.pa-pop .pa-head { padding: 2px 8px; color: var(--muted, #6b7280); font-size: 12px; }
.pa-pop hr { margin: 6px 0; border: 0; border-top: 1px solid var(--line, #d0d5dd); }
`;
function PageActions({ page: p, pages, brief = false, className = "", onDeleted, lead, original, refetch }) {
  const [open, setOpen] = reactExports.useState();
  const [at, setAt] = reactExports.useState({ left: 0, top: 0 });
  const [draft, setDraft] = reactExports.useState("");
  const [naming, setNaming] = reactExports.useState();
  const [empty, setEmpty] = reactExports.useState({});
  const box = reactExports.useRef(null);
  const more = reactExports.useRef(null);
  const close = () => {
    setOpen(void 0);
    setNaming(void 0);
  };
  useDismiss(open === "tags", box, close);
  useDismiss(open === "more", more, close);
  reactExports.useEffect(() => {
    if (!inListPage()) return;
    const tell = (type) => () => window.parent.postMessage({ source: "markread-reader", type }, location.origin);
    const offs = [onPlainKey("R", tell("refresh"), true), onAltKey("V", tell("locate")), onAltKey("Q", tell("next-view")), onAltKey("Q", tell("prev-view"), true)];
    return () => offs.forEach((off) => off());
  }, []);
  const done = isDone(p);
  const tags = tagsOf(p);
  const shelf = shelfOf(p);
  const toggle = (what) => (e) => {
    if (open) return close();
    const r = e.currentTarget.getBoundingClientRect();
    setAt({ left: Math.max(8, Math.min(r.left, document.documentElement.clientWidth - 278)), top: r.bottom + 4 });
    setDraft(tags.join("，"));
    if (what === "more") void chrome.storage.local.get(SHELVES_KEY).then((d) => setEmpty(d[SHELVES_KEY] ?? {}));
    setOpen(what);
  };
  const pop = { ...at, maxHeight: `calc(100vh - ${at.top + 8}px)` };
  const act = (f) => () => {
    close();
    f();
  };
  const saveTags = act(() => void setTags({ [p.id]: split(draft) }));
  const convertible = inListPage() && (p.kind === "pdf" || p.kind === "ebook" && p.format !== "cbz");
  const ocrConvertible = inListPage() && p.kind === "pdf";
  const hasGoogleFile = isGoogleDriveFile(p.driveFileId);
  const other = !!original || !!refetch || convertible || ocrConvertible || hasGoogleFile;
  const foldable = isStarred(p) || !!p.archived;
  const shelves = shelfNames(pages, [...empty.star ?? [], ...empty.archive ?? []]);
  const newShelf = () => {
    const name = matchShelf(naming ?? "", shelves);
    close();
    if (name) void addShelf(p.archived ? "archive" : "star", name).then(() => setShelf(p.id, name));
  };
  const given = split(draft);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx("style", { children: CSS_TEXT }),
    lead,
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        type: "button",
        "data-delete": true,
        className,
        title: "从稍后阅读里删除（Google Drive 上的文件移到回收站）",
        onClick: () => void askAndDelete(p).then((ok) => {
          if (ok) onDeleted?.();
        }),
        children: brief ? "删除" : "🗑 删除"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        type: "button",
        "data-done": true,
        className,
        onClick: () => void setDone([p.id], !done),
        title: done ? "改回没读完（没加星、没归档的回到 Inbox）" : "标为读完，离开 Inbox（读到末尾会自动标）",
        children: done ? "✓ 已读完" : "读完"
      }
    ),
    /* @__PURE__ */ jsxRuntimeExports.jsx(StarButton, { on: isStarred(p), size: 15, label: !brief, className, onChange: (v) => void setStarred(p.id, v) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { ref: box, className: "pa-box", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", "data-tags": true, "aria-expanded": open === "tags", className, title: tags.length ? `标签：${tags.join("、")}（点开修改）` : "加标签", onClick: toggle("tags"), children: [
        "标签",
        tags.length ? ` ${tags.length}` : ""
      ] }),
      open === "tags" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "pa-pop", "data-tag-editor": true, style: pop, children: [
        /* @__PURE__ */ jsxRuntimeExports.jsx(
          "input",
          {
            autoFocus: true,
            value: draft,
            onChange: (e) => setDraft(e.target.value),
            "aria-label": "标签",
            placeholder: "标签，用逗号分开",
            onKeyDown: (e) => {
              if (e.key === "Enter" && !e.nativeEvent.isComposing) saveTags();
            }
          }
        ),
        /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "pa-tags", onMouseDown: (e) => e.preventDefault(), children: countTags(pages).map(([t]) => t).filter((t) => t !== DOCS_TAG && !given.includes(t)).slice(0, 40).map((t) => /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", onClick: () => setDraft([...given, t].join("，")), children: [
          "#",
          t
        ] }, t)) }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", className: "pa-save", onClick: saveTags, children: "保存" })
      ] })
    ] }),
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "button",
      {
        type: "button",
        "data-archive": true,
        className,
        onClick: () => void setArchived([p.id], !p.archived),
        title: p.archived ? `放回${isStarred(p) ? "「★ 星标」" : done ? "「读完」" : " Inbox"}` : "归档：读完了、觉得还有用的。离开 Inbox 和「读完」，在「归档」里能找到",
        children: p.archived ? "取消归档" : brief ? "归档" : "🗄 归档"
      }
    ),
    refetch?.busy && /* @__PURE__ */ jsxRuntimeExports.jsx("span", { role: "status", style: { color: "var(--link, #2563eb)", whiteSpace: "nowrap" }, children: "正在抓取…" }),
    (foldable || shelf || other) && /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { ref: more, className: "pa-box", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsx(
        "button",
        {
          type: "button",
          "data-more": true,
          "aria-expanded": open === "more",
          "aria-label": "更多操作",
          className,
          onClick: toggle("more"),
          title: [original && "打开原网页", refetch && "重新抓取", convertible && "转成网页", hasGoogleFile && "在 Google Drive 中打开", (foldable || shelf) && "放进文件夹"].filter(Boolean).join("、"),
          children: "⋯"
        }
      ),
      open === "more" && /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "pa-pop", "data-more-menu": true, style: pop, children: [
        original && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-original": true, onClick: act(() => void chrome.tabs.create({ url: original })), children: "打开原网页 ↗" }),
        refetch && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-refetch": true, disabled: refetch.busy, title: "重新打开原网页提取正文，覆盖保存的内容（标签、阅读位置、高亮保留）", onClick: act(refetch.run), children: "重新抓取" }),
        convertible && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-convert": true, onClick: act(() => window.parent.postMessage({ source: "markread-reader", type: "convert", id: p.id }, location.origin)), children: p.kind === "pdf" ? "转成网页（本地纯文字）" : "转成网页" }),
        ocrConvertible && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-convert-ocr": true, title: "使用已配置的 Mistral OCR 或 MinerU API 高还原转成 HTML 文章（保留高清插图、表格与数学公式）", onClick: act(() => window.parent.postMessage({ source: "markread-reader", type: "convert-ocr", id: p.id }, location.origin)), children: "OCR 转网页（高还原）" }),
        hasGoogleFile && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-drive": true, onClick: act(() => void window.open(`https://drive.google.com/file/d/${p.driveFileId}/view`, "_blank", "noreferrer")), children: "在 Google Drive 中打开 ↗" }),
        (foldable || shelf) && /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
          other && /* @__PURE__ */ jsxRuntimeExports.jsx("hr", {}),
          /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "pa-head", children: shelf ? `在文件夹「${shelf}」里，换到：` : "放进文件夹：" }),
          foldable && shelves.filter((s) => s !== shelf).map((s) => /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", "data-to-shelf": s, title: s, onClick: act(() => void setShelf(p.id, s)), children: [
            "📁 ",
            s
          ] }, s)),
          foldable && (naming == null ? /* @__PURE__ */ jsxRuntimeExports.jsx("button", { type: "button", "data-to-new-shelf": true, onClick: () => setNaming(""), children: "＋ 新建文件夹…" }) : /* @__PURE__ */ jsxRuntimeExports.jsx(
            "input",
            {
              autoFocus: true,
              value: naming,
              maxLength: SHELF_MAX,
              "aria-label": "新文件夹的名称",
              placeholder: "名称，回车确定",
              onChange: (e) => setNaming(e.target.value),
              onKeyDown: (e) => {
                if (e.key === "Enter" && !e.nativeEvent.isComposing) newShelf();
              }
            }
          )),
          shelf && /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { type: "button", "data-no-shelf": true, onClick: act(() => void setShelf(p.id, void 0)), children: [
            "移出「",
            shelf,
            "」"
          ] })
        ] })
      ] })
    ] })
  ] });
}
export {
  NewNoteButton as N,
  PageActions as P,
  inListPage as i,
  useSavedPage as u
};
