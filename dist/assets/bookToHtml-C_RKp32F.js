import { m as makeBook } from "./view-CwOrNA2S.js";
import "./preload-helper-BbOs9S9B.js";
function text(v) {
  if (!v) return "";
  if (typeof v === "string") return v;
  if (Array.isArray(v)) return v.map(text).filter(Boolean).join("、");
  if (typeof v === "object") {
    const o = v;
    if (o.name) return text(o.name);
    const first = Object.values(o)[0];
    return text(first);
  }
  return String(v);
}
const blobToDataUrl = (b) => new Promise((res, rej) => {
  const r = new FileReader();
  r.onload = () => res(String(r.result));
  r.onerror = () => rej(r.error);
  r.readAsDataURL(b);
});
const anchorId = (index, frag) => frag ? `mrb-${index}-${frag}` : `mrb-${index}`;
async function bookToArticle(file, format, fallbackTitle, onProgress) {
  var _a, _b, _c, _d, _e;
  const book = await makeBook(new File([file], `book.${format}`, { type: file.type }));
  try {
    const title = text((_a = book.metadata) == null ? void 0 : _a.title).trim() || fallbackTitle;
    const byline = text((_b = book.metadata) == null ? void 0 : _b.author).trim();
    const target = async (href, from) => {
      var _a2;
      const [path, frag] = href.split("#");
      try {
        const abs = (from == null ? void 0 : from.resolveHref) && path ? from.resolveHref(href) : href;
        const r = path || !from ? await ((_a2 = book.resolveHref) == null ? void 0 : _a2.call(book, abs)) : void 0;
        const index = (r == null ? void 0 : r.index) ?? (from && !path ? book.sections.indexOf(from) : -1);
        if (index == null || index < 0) return void 0;
        return [index, frag ? decodeURIComponent(frag) : void 0];
      } catch {
        return void 0;
      }
    };
    const parts = [];
    const total = book.sections.length;
    for (const [i, section] of book.sections.entries()) {
      onProgress == null ? void 0 : onProgress(i, total);
      let url;
      try {
        url = await section.load();
      } catch {
        continue;
      }
      if (!url) continue;
      try {
        const src = await (await fetch(url)).text();
        let doc = new DOMParser().parseFromString(src, "application/xhtml+xml");
        if (doc.querySelector("parsererror") || !doc.body) doc = new DOMParser().parseFromString(src, "text/html");
        const body = doc.body;
        if (!body) continue;
        for (const im of [...body.querySelectorAll("svg image")]) {
          const href = im.getAttribute("href") ?? im.getAttributeNS("http://www.w3.org/1999/xlink", "href");
          const svg = im.closest("svg");
          if (!href || !svg) continue;
          const img = doc.createElement("img");
          img.setAttribute("src", href);
          svg.replaceWith(img);
        }
        for (const img of [...body.querySelectorAll("img")]) {
          const s = img.getAttribute("src") ?? "";
          if (!s.startsWith("blob:")) continue;
          try {
            img.setAttribute("src", await blobToDataUrl(await (await fetch(s)).blob()));
          } catch {
            img.remove();
          }
        }
        for (const el of [...body.querySelectorAll("[id]")]) el.setAttribute("id", anchorId(i, el.getAttribute("id")));
        for (const a of [...body.querySelectorAll("a[name]")]) if (!a.id) a.setAttribute("id", anchorId(i, a.getAttribute("name")));
        for (const a of [...body.querySelectorAll("a[href]")]) {
          const href = a.getAttribute("href");
          if (/^(https?|mailto):/i.test(href)) continue;
          const t = await target(href, section);
          if (t) a.setAttribute("href", "#" + anchorId(t[0], t[1]));
          else a.removeAttribute("href");
        }
        parts.push(`<section id="${anchorId(i)}">${body.innerHTML}</section>`);
      } finally {
        (_c = section.unload) == null ? void 0 : _c.call(section);
      }
    }
    onProgress == null ? void 0 : onProgress(total, total);
    const tocHtml = async (items) => {
      var _a2;
      const lis = [];
      for (const it of items) {
        const t = it.href ? await target(it.href) : void 0;
        const label = (it.label ?? "").trim().replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]);
        if (!label) continue;
        const sub = ((_a2 = it.subitems) == null ? void 0 : _a2.length) ? await tocHtml(it.subitems) : "";
        lis.push(`<li>${t ? `<a href="#${anchorId(t[0], t[1])}">${label}</a>` : label}${sub}</li>`);
      }
      return lis.length ? `<ul>${lis.join("")}</ul>` : "";
    };
    const toc = ((_d = book.toc) == null ? void 0 : _d.length) ? await tocHtml(book.toc) : "";
    const content = (toc ? `<nav id="mrb-toc"><h2>目录</h2>${toc}</nav><hr>` : "") + parts.join("<hr>");
    return { title, byline, content, chapters: parts.length };
  } finally {
    (_e = book.destroy) == null ? void 0 : _e.call(book);
  }
}
export {
  bookToArticle
};
