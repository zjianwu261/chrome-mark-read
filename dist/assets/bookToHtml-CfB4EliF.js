import { m as makeBook } from "./view-BDW4FABV.js";
import "./preload-helper-DChMlIcJ.js";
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
const anchorHref = (index, frag) => "#" + encodeURIComponent(anchorId(index, frag));
async function bookExcerpt(file, format, max = 600) {
  const book = await makeBook(new File([file], `book.${format}`, { type: file.type }));
  try {
    const m = book.metadata ?? {};
    const plain = (s) => (new DOMParser().parseFromString(s, "text/html").body.textContent ?? "").replace(/\s+/g, " ").trim();
    const toc = (book.toc ?? []).map((t) => t.label?.trim()).filter(Boolean).slice(0, 15).join("、");
    let out = [text(m.title), text(m.subject), plain(text(m.description)).slice(0, max / 2), toc.slice(0, max / 3)].filter(Boolean).join("。");
    for (const section of book.sections.slice(0, 8)) {
      if (out.length >= max) break;
      try {
        const url = await section.load();
        if (url) {
          const doc = new DOMParser().parseFromString(await (await fetch(url)).text(), "text/html");
          doc.querySelectorAll("style,script,title").forEach((e) => e.remove());
          out += " " + (doc.body.textContent ?? "").replace(/\s+/g, " ").trim();
        }
      } catch {
      } finally {
        section.unload?.();
      }
    }
    return out.trim().slice(0, max);
  } finally {
    book.destroy?.();
  }
}
async function bookToArticle(file, format, fallbackTitle, onProgress) {
  const book = await makeBook(new File([file], `book.${format}`, { type: file.type }));
  try {
    const title = text(book.metadata?.title).trim() || fallbackTitle;
    const byline = text(book.metadata?.author).trim();
    const target = async (href, from) => {
      const [path, frag] = href.split("#");
      try {
        const abs = from?.resolveHref && path ? from.resolveHref(href) : href;
        const r = path || !from ? await book.resolveHref?.(abs) : void 0;
        const index = r?.index ?? (from && !path ? book.sections.indexOf(from) : -1);
        if (index == null || index < 0) return void 0;
        return [index, frag ? decodeURIComponent(frag) : void 0];
      } catch {
        return void 0;
      }
    };
    const parts = [];
    const total = book.sections.length;
    for (const [i, section] of book.sections.entries()) {
      onProgress?.(i, total);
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
          if (t) a.setAttribute("href", anchorHref(t[0], t[1]));
          else a.removeAttribute("href");
        }
        parts.push(`<section id="${anchorId(i)}">${body.innerHTML}</section>`);
      } finally {
        section.unload?.();
      }
    }
    onProgress?.(total, total);
    const tocHtml = async (items) => {
      const lis = [];
      for (const it of items) {
        const t = it.href ? await target(it.href) : void 0;
        const label = (it.label ?? "").trim().replace(/[<>&]/g, (c) => ({ "<": "&lt;", ">": "&gt;", "&": "&amp;" })[c]);
        if (!label) continue;
        const sub = it.subitems?.length ? await tocHtml(it.subitems) : "";
        lis.push(`<li>${t ? `<a href="${anchorHref(t[0], t[1])}">${label}</a>` : label}${sub}</li>`);
      }
      return lis.length ? `<ul>${lis.join("")}</ul>` : "";
    };
    const toc = book.toc?.length ? await tocHtml(book.toc) : "";
    const content = (toc ? `<nav id="mrb-toc"><h2>目录</h2>${toc}</nav><hr>` : "") + parts.join("<hr>");
    return { title, byline, content, chapters: parts.length };
  } finally {
    book.destroy?.();
  }
}
export {
  bookExcerpt,
  bookToArticle
};
