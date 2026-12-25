import { j as jsxRuntimeExports, r as reactExports } from "./client-C0CDresp.js";
import { d as defaultActions, D as DEFAULT_ACTIONS, g as getSettings, o as onSettingsChanged } from "./storage-DVMC2nf4.js";
import { I as InlineExplanation } from "./InlineExplanation-C-cYfFsf.js";
import { N as NOTE_MAX, e as editHighlights, d as dropExplain, p as pushExplain } from "./idb-DAQptKq1.js";
import { a as Markdown } from "./Markdown-DjJw-V-8.js";
function Toolbar(props) {
  const mark = (label) => {
    var _a;
    return !!((_a = props.savedLabels) == null ? void 0 : _a.has(label));
  };
  const dot = (label) => mark(label) ? /* @__PURE__ */ jsxRuntimeExports.jsx("span", { className: "ie-saved-dot", "aria-label": "已保存" }) : null;
  const others = props.actions.filter((a) => a.enabled && a.id !== "explain" && a.kind !== "dictionary");
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(
    "div",
    {
      className: "ie-toolbar",
      style: { left: props.x, top: props.y },
      onMouseDown: (event) => event.preventDefault(),
      children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("button", { onClick: props.onExplain, title: mark("解释") ? "已保存过：点击直接查看" : void 0, children: [
          "解释",
          dot("解释")
        ] }),
        props.highlightLabel && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: props.onHighlight, children: props.highlightLabel }),
        props.highlightLabel === "取消高亮" && props.onNote && /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: props.onNote, children: "笔记" }),
        others.map((action) => /* @__PURE__ */ jsxRuntimeExports.jsxs(
          "button",
          {
            onClick: () => props.onAction(action),
            title: action.kind === "anki" ? "高亮并加入 Anki（需要打开 Anki 并安装 AnkiConnect）" : mark(action.label) ? "已保存过：点击直接查看" : void 0,
            children: [
              action.label,
              action.kind !== "anki" && dot(action.label)
            ]
          },
          action.id
        )),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { onClick: props.onCopy, title: "复制选中的文字", children: "复制" }),
        props.status && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-toolbar-status", role: "status", children: props.status })
      ]
    }
  );
}
function NoteEditor({ x, y, initial, onSave, onCancel, explains, onRemoveExplain }) {
  const [text, setText] = reactExports.useState(initial);
  const [list, setList] = reactExports.useState(explains ?? []);
  const area = reactExports.useRef(null);
  reactExports.useEffect(() => {
    const el = area.current;
    el == null ? void 0 : el.focus({ preventScroll: true });
    el == null ? void 0 : el.setSelectionRange(el.value.length, el.value.length);
  }, []);
  return /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-note", style: { left: x, top: y }, children: [
    /* @__PURE__ */ jsxRuntimeExports.jsx(
      "textarea",
      {
        ref: area,
        className: "ie-note-input",
        value: text,
        maxLength: NOTE_MAX,
        rows: 4,
        placeholder: "写点笔记…",
        onChange: (e) => setText(e.target.value),
        onKeyDown: (e) => {
          if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) {
            e.preventDefault();
            onSave(text.trim());
          } else if (e.key === "Escape") {
            e.preventDefault();
            e.stopPropagation();
            onCancel();
          }
        }
      }
    ),
    list.length > 0 && /* @__PURE__ */ jsxRuntimeExports.jsx("div", { className: "ie-note-explains", children: list.map((e, i) => /* @__PURE__ */ jsxRuntimeExports.jsxs("details", { open: true, className: "ie-note-explain", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("summary", { children: [
        /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { children: [
          e.action,
          " · ",
          new Date(e.at).toLocaleDateString("zh-CN")
        ] }),
        /* @__PURE__ */ jsxRuntimeExports.jsx("button", { title: "删除这条解释", onClick: (ev) => {
          ev.preventDefault();
          void (onRemoveExplain == null ? void 0 : onRemoveExplain(i).then(() => setList((l) => l.filter((_, j) => j !== i))));
        }, children: "✕" })
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx(Markdown, { text: e.text })
    ] }, `${e.at}-${i}`)) }),
    /* @__PURE__ */ jsxRuntimeExports.jsxs("div", { className: "ie-note-row", children: [
      /* @__PURE__ */ jsxRuntimeExports.jsxs("span", { className: "ie-note-count", children: [
        text.length,
        "/",
        NOTE_MAX
      ] }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("span", { style: { flex: 1 } }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-note-cancel", onClick: onCancel, children: "取消" }),
      /* @__PURE__ */ jsxRuntimeExports.jsx("button", { className: "ie-note-save", onClick: () => onSave(text.trim()), children: "保存" })
    ] })
  ] });
}
function isContextInvalidated(error) {
  return error instanceof Error && error.message.includes("Extension context invalidated");
}
function hasExtensionContext() {
  var _a;
  try {
    return Boolean(((_a = chrome.runtime) == null ? void 0 : _a.id) && chrome.runtime.getURL(""));
  } catch (error) {
    if (isContextInvalidated(error)) return false;
    throw error;
  }
}
function removeExtensionListener(remove) {
  try {
    if (hasExtensionContext()) remove();
  } catch (error) {
    if (!isContextInvalidated(error)) throw error;
  }
}
function caretAtPoint(x, y) {
  var _a, _b;
  const doc = document;
  try {
    const pos = (_a = doc.caretPositionFromPoint) == null ? void 0 : _a.call(doc, x, y);
    if (pos) {
      const r = document.createRange();
      r.setStart(pos.offsetNode, pos.offset);
      r.collapse(true);
      return r;
    }
    return ((_b = doc.caretRangeFromPoint) == null ? void 0 : _b.call(doc, x, y)) ?? null;
  } catch {
    return null;
  }
}
function rangeAtPoint(ranges, x, y) {
  const caret = caretAtPoint(x, y);
  if (!caret) return;
  for (const [id, r] of ranges) {
    try {
      if (!r.isPointInRange(caret.startContainer, caret.startOffset)) continue;
      if (Array.from(r.getClientRects()).some((q) => x >= q.left - 1 && x <= q.right + 1 && y >= q.top - 1 && y <= q.bottom + 1)) return [id, r];
    } catch {
    }
  }
}
const SKIP_TAGS = /* @__PURE__ */ new Set(["SCRIPT", "STYLE", "NOSCRIPT", "TEMPLATE", "TEXTAREA"]);
const squash = (s) => s.replace(/\s+/g, "");
function findTextRange(root, text, prefix = "") {
  const target = squash(text);
  if (!target) return null;
  const doc = root.ownerDocument ?? root;
  const walker = doc.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
    acceptNode: (n) => {
      var _a;
      return SKIP_TAGS.has(((_a = n.parentElement) == null ? void 0 : _a.tagName) ?? "") ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT;
    }
  });
  let flat = "";
  const nodes = [];
  const offsets = [];
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const data = n.data;
    for (let i = 0; i < data.length; i++) {
      if (/\s/.test(data[i])) continue;
      flat += data[i];
      nodes.push(n);
      offsets.push(i);
    }
  }
  const before = squash(prefix).slice(-40);
  let best = -1;
  let bestScore = -1;
  for (let at = flat.indexOf(target); at >= 0; at = flat.indexOf(target, at + 1)) {
    let score = 0;
    while (score < before.length && flat[at - 1 - score] === before[before.length - 1 - score]) score++;
    if (score > bestScore) {
      best = at;
      bestScore = score;
    }
    if (score === before.length) break;
  }
  if (best < 0) return null;
  const last = best + target.length - 1;
  const range = doc.createRange();
  range.setStart(nodes[best], offsets[best]);
  range.setEnd(nodes[last], offsets[last] + 1);
  return range;
}
function anchor(node, offset) {
  const path = [];
  while (node !== document.body) {
    const parent = node.parentNode;
    if (!parent) return;
    path.unshift(Array.prototype.indexOf.call(parent.childNodes, node));
    node = parent;
  }
  return { path, offset };
}
function resolve(point) {
  return point.path.reduce(
    (node, index) => node == null ? void 0 : node.childNodes[index],
    document.body
  );
}
function webHighlights() {
  if (typeof Highlight !== "function" || !CSS.highlights || !document.body) return;
  const key = "web-highlights:" + location.href.split("#")[0];
  const ink = new Highlight();
  CSS.highlights.set("insta-web-mark", ink);
  const noteInk = new Highlight();
  CSS.highlights.set("insta-web-mark-note", noteInk);
  let marks = {};
  const painted = /* @__PURE__ */ new Map();
  function paint(saved) {
    var _a;
    marks = saved;
    ink.clear();
    noteInk.clear();
    painted.clear();
    for (const [id, mark] of Object.entries(marks)) {
      let range = null;
      const start = resolve(mark.start);
      const end = resolve(mark.end);
      if (start && end) {
        try {
          const r = document.createRange();
          r.setStart(start, mark.start.offset);
          r.setEnd(end, mark.end.offset);
          if (r.toString() === mark.text) range = r;
        } catch {
        }
      }
      range ?? (range = findTextRange(document.body, mark.text, mark.prefix));
      if (range) {
        ink.add(range);
        if (mark.note || ((_a = mark.explain) == null ? void 0 : _a.length)) noteInk.add(range);
        painted.set(id, range);
      }
    }
  }
  let changed = false;
  const listener = (changes, area) => {
    if (area !== "local" || !changes[key]) return;
    changed = true;
    paint(changes[key].newValue ?? {});
  };
  chrome.storage.onChanged.addListener(listener);
  void chrome.storage.local.get(key).then((data) => {
    if (!changed) paint(data[key] ?? {});
  }).catch((error) => {
    if (!isContextInvalidated(error)) console.error(error);
  });
  const action = (range) => {
    var _a, _b, _c, _d;
    const start = anchor(range.startContainer, range.startOffset);
    const end = anchor(range.endContainer, range.endOffset);
    if (!start || !end) return;
    const mark = { start, end, text: range.toString() };
    const newId = JSON.stringify([start, end]);
    let existing = Object.prototype.hasOwnProperty.call(marks, newId) ? newId : void 0;
    for (const [other, r] of painted) {
      if (existing) break;
      if (r.compareBoundaryPoints(Range.START_TO_START, range) <= 0 && r.compareBoundaryPoints(Range.END_TO_END, range) >= 0) existing = other;
    }
    const sameText = (a, b) => (a ?? "").replace(/\s+/g, " ").trim() === b.replace(/\s+/g, " ").trim();
    const exact = existing && sameText((_a = marks[existing]) == null ? void 0 : _a.text, mark.text) ? existing : void 0;
    const edit = (change) => editHighlights(key.slice("web-highlights:".length), change);
    return {
      label: existing ? "取消高亮" : "高亮",
      apply: () => edit((saved) => {
        if (existing) delete saved[existing];
        else saved[newId] = mark;
      }),
      note: existing ? (_b = marks[existing]) == null ? void 0 : _b.note : void 0,
      setNote: (text) => edit((saved) => {
        const target = existing && saved[existing] || (saved[newId] ?? (saved[newId] = mark));
        if (text) target.note = text;
        else delete target.note;
      }),
      explains: exact ? (_c = marks[exact]) == null ? void 0 : _c.explain : (_d = marks[newId]) == null ? void 0 : _d.explain,
      addExplain: (entry) => edit((saved) => {
        const target = exact && saved[exact] || (saved[newId] ?? (saved[newId] = mark));
        target.explain = pushExplain(target.explain, entry);
      }),
      removeExplain: (match) => edit((saved) => {
        const id = exact || newId;
        const target = saved[id];
        if (!target) return;
        const left = dropExplain(target.explain, match);
        if (left) target.explain = left;
        else delete target.explain;
        if (!exact && !target.note && !target.explain) delete saved[id];
      })
    };
  };
  const at = (x, y) => {
    const hit = rangeAtPoint(painted, x, y);
    const act = hit && action(hit[1]);
    return act ? { ...act, range: hit[1] } : void 0;
  };
  const onMessage = (msg, _sender, respond) => {
    if ((msg == null ? void 0 : msg.type) !== "HIGHLIGHT_TEXT") return;
    const range = findTextRange(document.body, msg.text, msg.prefix);
    const act = range && action(range);
    if (!act) {
      respond({ ok: false, error: "在网页原文里没找到这段文字，请直接在网页上划线高亮。" });
      return;
    }
    if (act.label === "取消高亮") {
      respond({ ok: true });
      return;
    }
    act.apply().then(() => respond({ ok: true }), (e) => respond({ ok: false, error: String(e) }));
    return true;
  };
  chrome.runtime.onMessage.addListener(onMessage);
  return {
    dispose: () => {
      removeExtensionListener(() => chrome.storage.onChanged.removeListener(listener));
      removeExtensionListener(() => chrome.runtime.onMessage.removeListener(onMessage));
      if (CSS.highlights.get("insta-web-mark") === ink) CSS.highlights.delete("insta-web-mark");
      if (CSS.highlights.get("insta-web-mark-note") === noteInk) CSS.highlights.delete("insta-web-mark-note");
    },
    action,
    at
  };
}
const TOOLBAR_WIDTH = 350;
const MIN_SELECTION_LEN = 1;
function pseudoRange(text, rects) {
  const fake = {
    getClientRects: () => rects(),
    getBoundingClientRect: () => {
      const r = rects();
      if (!r.length) return new DOMRect();
      const left = Math.min(...r.map((x) => x.left)), top = Math.min(...r.map((x) => x.top));
      return new DOMRect(left, top, Math.max(...r.map((x) => x.right)) - left, Math.max(...r.map((x) => x.bottom)) - top);
    },
    toString: () => text,
    commonAncestorContainer: document.body,
    cloneRange: () => fake
  };
  return fake;
}
function isEditableTarget(node) {
  let el = node && node.nodeType === Node.TEXT_NODE ? node.parentElement : node;
  while (el) {
    const tag = el.tagName;
    if (tag === "INPUT" || tag === "TEXTAREA" || el.isContentEditable) return true;
    el = el.parentElement;
  }
  return false;
}
function extractSurroundingContext(range) {
  try {
    let node = range.commonAncestorContainer;
    if (node.nodeType === Node.TEXT_NODE) node = node.parentElement;
    const blockTags = ["P", "DIV", "SECTION", "ARTICLE", "LI", "TD", "TH", "BLOCKQUOTE", "PRE", "H1", "H2", "H3", "H4", "H5", "H6", "MAIN", "ASIDE", "FOOTER", "HEADER"];
    let el = node;
    while (el && !blockTags.includes(el.tagName)) el = el.parentElement;
    if (!el) return "";
    const before = document.createRange();
    before.selectNodeContents(el);
    before.setEnd(range.startContainer, range.startOffset);
    const after = document.createRange();
    after.selectNodeContents(el);
    after.setStart(range.endContainer, range.endOffset);
    const read = (part) => {
      if (!el.closest(".textLayer")) return part.toString();
      const fragment = part.cloneContents();
      fragment.querySelectorAll("br").forEach((br) => br.replaceWith("\n"));
      return fragment.textContent ?? "";
    };
    const prefix = read(before);
    const suffix = read(after);
    return [
      prefix.length > 1e3 ? "…" + prefix.slice(-1e3) : prefix,
      read(range),
      suffix.length > 1e3 ? suffix.slice(0, 1e3) + "…" : suffix
    ].join("").trim();
  } catch {
    return "";
  }
}
function usableRects(range) {
  try {
    return Array.from(range.getClientRects()).filter((r) => r.width > 0 && r.height > 0);
  } catch {
    return [];
  }
}
function rangeMenuPos(range, place = "below") {
  const rects = usableRects(range);
  if (rects.length === 0) {
    return { x: window.scrollX + 32, y: window.scrollY + 120 };
  }
  const last = rects[rects.length - 1];
  const first = rects[0];
  const maxX = window.scrollX + window.innerWidth - TOOLBAR_WIDTH - 12;
  const anchor2 = place === "above" ? first : last;
  const x = Math.max(window.scrollX + 8, Math.min((anchor2.left + anchor2.right) / 2 + window.scrollX - TOOLBAR_WIDTH / 2, maxX));
  if (place === "above" && first.top > 52) return { x, y: first.top + window.scrollY - 46 };
  return { x, y: last.bottom + window.scrollY + 8 };
}
function Root({ host, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint, getSource, subscribe }) {
  var _a, _b, _c, _d, _e, _f, _g, _h;
  const [selection, setSelection] = reactExports.useState(null);
  const [menuPos, setMenuPos] = reactExports.useState(null);
  const [explanation, setExplanation] = reactExports.useState(null);
  const [noteEdit, setNoteEdit] = reactExports.useState(null);
  const [actions, setActions] = reactExports.useState(defaultActions);
  const idRef = reactExports.useRef(0);
  const [status, setStatus] = reactExports.useState("");
  const webInk = reactExports.useRef(void 0);
  reactExports.useEffect(() => {
    if (isPdf || getHighlightAction || !checkContext()) return;
    webInk.current = webHighlights();
    return () => {
      var _a2;
      return (_a2 = webInk.current) == null ? void 0 : _a2.dispose();
    };
  }, [isPdf, checkContext, getHighlightAction]);
  const explain = actions.find((action) => action.id === "explain") ?? DEFAULT_ACTIONS[0];
  const actionForSavedRef = reactExports.useRef(() => explain);
  actionForSavedRef.current = (label) => {
    if (label === "解释") return { ...explain, label: "解释", mode: "run", kind: void 0 };
    return actions.find((a) => a.label === label && a.kind !== "anki") ?? { ...explain, id: `saved:${label}`, label, mode: "run", kind: void 0 };
  };
  reactExports.useEffect(() => {
    if (!checkContext()) return;
    let alive = true;
    getSettings().then((s) => {
      if (alive) setActions(s.actions);
    }).catch(() => {
    });
    const off = onSettingsChanged((s) => setActions(s.actions));
    return () => {
      alive = false;
      removeExtensionListener(off);
    };
  }, [checkContext]);
  const dismiss = reactExports.useCallback(() => {
    ++idRef.current;
    setMenuPos(null);
    setExplanation(null);
    setSelection(null);
    setNoteEdit(null);
  }, []);
  reactExports.useEffect(() => {
    if (!checkContext()) return;
    const onExplain = (msg, _sender, respond) => {
      var _a2;
      if ((msg == null ? void 0 : msg.type) !== "EXPLAIN_SELECTION") return;
      const sel = window.getSelection();
      const range = (sel == null ? void 0 : sel.rangeCount) && sel.toString().trim() === msg.text ? sel.getRangeAt(0).cloneRange() : null;
      if (!host.isConnected || document.contentType === "application/pdf" || !range || !usableRects(range).length) {
        respond({ opened: false });
        return;
      }
      setSelection({
        id: ++idRef.current,
        range,
        text: msg.text,
        context: !isEditableTarget(range.commonAncestorContainer) ? extractSurroundingContext(range) : "",
        highlightAction: isPdf ? void 0 : getHighlightAction ? getHighlightAction(range) : (_a2 = webInk.current) == null ? void 0 : _a2.action(range)
      });
      setMenuPos(null);
      setExplanation({ ...explain, label: "解释", mode: "run", kind: void 0 });
      respond({ opened: true });
    };
    chrome.runtime.onMessage.addListener(onExplain);
    return () => removeExtensionListener(() => chrome.runtime.onMessage.removeListener(onExplain));
  }, [explain, host, checkContext, isPdf, getHighlightAction]);
  reactExports.useEffect(() => {
    const onMouseUp = (e) => {
      if (e.button !== 0) return;
      if (e.composedPath().includes(host)) return;
      const { clientX, clientY, pageX, pageY } = e;
      const target = e.target;
      setTimeout(() => {
        var _a2, _b2, _c2, _d2, _e2, _f2;
        if (!checkContext()) return;
        const sel = window.getSelection();
        const text = (sel == null ? void 0 : sel.toString().trim()) ?? "";
        if (sel && !sel.isCollapsed && text.length >= MIN_SELECTION_LEN && sel.rangeCount > 0) {
          const range = sel.getRangeAt(0).cloneRange();
          if (usableRects(range).length === 0) return;
          if (isEditableTarget(range.commonAncestorContainer)) return;
          if (acceptRange && !acceptRange(range)) {
            dismiss();
            return;
          }
          setSelection({
            id: ++idRef.current,
            range,
            text,
            context: extractSurroundingContext(range),
            highlightAction: isPdf ? (_a2 = window.pdfHighlightAction) == null ? void 0 : _a2.call(window, range) : getHighlightAction ? getHighlightAction(range) : (_b2 = webInk.current) == null ? void 0 : _b2.action(range)
          });
          setStatus("");
          setMenuPos(rangeMenuPos(range));
          setExplanation(null);
          return;
        }
        const hit = !((_c2 = target == null ? void 0 : target.closest) == null ? void 0 : _c2.call(target, "a,button,input,textarea,select,summary")) ? (_e2 = isPdf ? window.pdfMarkAtPoint : getMarkAtPoint ?? ((_d2 = webInk.current) == null ? void 0 : _d2.at)) == null ? void 0 : _e2(clientX, clientY) : void 0;
        dismiss();
        if ((hit == null ? void 0 : hit.range) && usableRects(hit.range).length) {
          const range = hit.range.cloneRange();
          setSelection({
            id: ++idRef.current,
            range,
            text: range.toString().trim(),
            context: extractSurroundingContext(range),
            highlightAction: hit
          });
          setStatus("");
          const latest = (_f2 = hit.explains) == null ? void 0 : _f2[hit.explains.length - 1];
          setMenuPos(rangeMenuPos(range, latest ? "above" : "below"));
          if (latest) setExplanation(actionForSavedRef.current(latest.action));
        } else if (hit == null ? void 0 : hit.setNote) {
          setNoteEdit({ x: pageX - 20, y: pageY + 12, action: hit });
        }
      }, 0);
    };
    document.addEventListener("mouseup", onMouseUp, true);
    return () => document.removeEventListener("mouseup", onMouseUp, true);
  }, [host, dismiss, isPdf, checkContext, getHighlightAction, acceptRange, getMarkAtPoint]);
  reactExports.useEffect(() => {
    if (!subscribe) return;
    return subscribe((s) => {
      var _a2, _b2;
      if (!s) {
        dismiss();
        return;
      }
      const range = pseudoRange(s.text, s.rects);
      if (!usableRects(range).length) return;
      dismiss();
      setSelection({ id: ++idRef.current, range, text: s.text, context: s.context, highlightAction: s.highlightAction });
      setStatus("");
      const latest = s.opened ? (_b2 = (_a2 = s.highlightAction) == null ? void 0 : _a2.explains) == null ? void 0 : _b2[s.highlightAction.explains.length - 1] : void 0;
      setMenuPos(rangeMenuPos(range, latest ? "above" : "below"));
      if (latest) setExplanation(actionForSavedRef.current(latest.action));
    });
  }, [subscribe, dismiss]);
  reactExports.useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key !== "Escape") return;
      if (noteEdit) setNoteEdit(null);
      else if (explanation) setExplanation(null);
      else dismiss();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [explanation, noteEdit, dismiss]);
  const addToAnki = async (sel) => {
    var _a2;
    const id = idRef.current;
    setStatus("正在加入 Anki…");
    try {
      if (((_a2 = sel.highlightAction) == null ? void 0 : _a2.label) === "高亮") await sel.highlightAction.apply();
    } catch {
    }
    const src = (getSource == null ? void 0 : getSource()) ?? { url: location.href, title: document.title };
    let res;
    try {
      res = await chrome.runtime.sendMessage({ type: "ANKI_ADD", text: sel.text, context: sel.context, url: src.url, title: src.title });
    } catch {
      res = { ok: false, error: "扩展已更新，请刷新页面后重试。" };
    }
    if (id !== idRef.current) return;
    if (res == null ? void 0 : res.ok) {
      setStatus(res.message ?? "已加入 Anki ✓");
      setTimeout(() => {
        var _a3;
        if (id !== idRef.current) return;
        (_a3 = window.getSelection()) == null ? void 0 : _a3.removeAllRanges();
        dismiss();
      }, 1500);
    } else {
      setStatus((res == null ? void 0 : res.error) ?? "加入 Anki 失败");
    }
  };
  return /* @__PURE__ */ jsxRuntimeExports.jsxs(jsxRuntimeExports.Fragment, { children: [
    menuPos && selection && /* @__PURE__ */ jsxRuntimeExports.jsx(
      Toolbar,
      {
        x: menuPos.x,
        y: menuPos.y,
        status,
        actions,
        savedLabels: new Set((((_a = selection.highlightAction) == null ? void 0 : _a.explains) ?? []).map((e) => e.action)),
        onAction: (action) => {
          if (action.kind === "anki") {
            void addToAnki(selection);
            return;
          }
          setMenuPos(null);
          setExplanation(action);
        },
        onExplain: () => {
          setMenuPos(null);
          setExplanation({ ...explain, label: "解释", mode: "run", kind: void 0 });
        },
        onCopy: async () => {
          const text = selection.range.toString() || selection.text;
          let ok = false;
          try {
            await navigator.clipboard.writeText(text);
            ok = true;
          } catch {
            try {
              const sel = window.getSelection();
              sel == null ? void 0 : sel.removeAllRanges();
              sel == null ? void 0 : sel.addRange(selection.range);
              ok = document.execCommand("copy");
            } catch {
            }
          }
          setStatus(ok ? "已复制" : "复制失败，请用 Ctrl/Cmd+C");
          const id = idRef.current;
          if (ok) setTimeout(() => {
            if (idRef.current === id) dismiss();
          }, 700);
        },
        highlightLabel: (_b = selection.highlightAction) == null ? void 0 : _b.label,
        onNote: ((_c = selection.highlightAction) == null ? void 0 : _c.setNote) ? () => {
          setNoteEdit({ x: menuPos.x, y: menuPos.y, action: selection.highlightAction });
          setMenuPos(null);
        } : void 0,
        onHighlight: async () => {
          var _a2, _b2;
          try {
            await ((_a2 = selection.highlightAction) == null ? void 0 : _a2.apply());
            (_b2 = window.getSelection()) == null ? void 0 : _b2.removeAllRanges();
            dismiss();
          } catch {
            setStatus("未能保存高亮，请重试。");
          }
        }
      }
    ),
    noteEdit && /* @__PURE__ */ jsxRuntimeExports.jsx(
      NoteEditor,
      {
        explains: noteEdit.action.explains,
        onRemoveExplain: noteEdit.action.removeExplain,
        x: noteEdit.x,
        y: noteEdit.y,
        initial: noteEdit.action.note ?? "",
        onCancel: () => setNoteEdit(null),
        onSave: async (text) => {
          var _a2, _b2, _c2;
          try {
            await ((_b2 = (_a2 = noteEdit.action).setNote) == null ? void 0 : _b2.call(_a2, text));
            (_c2 = window.getSelection()) == null ? void 0 : _c2.removeAllRanges();
            dismiss();
          } catch {
            setStatus("未能保存笔记，请重试。");
          }
        }
      },
      `${noteEdit.x}-${noteEdit.y}`
    ),
    explanation && selection && /* @__PURE__ */ jsxRuntimeExports.jsx(
      InlineExplanation,
      {
        highlight: { ...selection, action: explanation },
        onSave: (_d = selection.highlightAction) == null ? void 0 : _d.addExplain,
        saved: (_e = selection.highlightAction) == null ? void 0 : _e.explains,
        onRemoveSaved: (_f = selection.highlightAction) == null ? void 0 : _f.removeExplain,
        note: (_g = selection.highlightAction) == null ? void 0 : _g.note,
        onSaveNote: (_h = selection.highlightAction) == null ? void 0 : _h.setNote,
        source: getSource == null ? void 0 : getSource(),
        checkContext,
        onClose: () => setExplanation(null)
      },
      `${selection.id}-${explanation.id}`
    )
  ] });
}
export {
  Root as R,
  findTextRange as f,
  rangeAtPoint as r,
  squash as s
};
