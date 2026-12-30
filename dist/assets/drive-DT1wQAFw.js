const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./bookToHtml-CfB4EliF.js","./view-BDW4FABV.js","./preload-helper-DChMlIcJ.js"])))=>i.map(i=>d[i]);
import { c as BOOK_ACCEPT, d as bookFormat, l as listPages, i as isFileEntry, g as normalizeUrl, e as editPages, B as BOOK_MIME } from "./pages-Bb27ehRx.js";
import { _ as __vitePreload } from "./preload-helper-DChMlIcJ.js";
import { b as putArticle } from "./idb-ufl7348O.js";
import { t as tagNew } from "./tagQueue-lCHsH8Ym.js";
import "./history-7GHG0gtK.js";
const escapeHtml = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
function buildCleanHtml(a) {
  const savedAt = new Date(a.savedAt);
  const metaJson = JSON.stringify({ id: a.id, title: a.title, url: a.url, siteName: a.siteName, byline: a.byline, savedAt: a.savedAt }).replace(/</g, "\\u003c");
  return `<!DOCTYPE html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${escapeHtml(a.title)}</title>
<meta name="source-url" content="${escapeHtml(a.url)}">
<meta name="saved-at" content="${savedAt.toISOString()}">
<meta name="generator" content="MarkRead">
<style>
*{box-sizing:border-box}
body{font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC","Hiragino Sans GB","Microsoft YaHei",sans-serif;line-height:1.8;color:#1f2328;background:#fcfcfa;margin:0 auto;padding:48px 22px 96px;max-width:740px;font-size:17px}
h1{font-size:1.7em;line-height:1.3;margin:0 0 12px}
.meta{font-size:.82em;color:#6b7280;margin-bottom:32px;padding-bottom:16px;border-bottom:1px solid #e5e7eb;line-height:1.7}
.meta a{color:inherit;word-break:break-all}
article p{margin:.9em 0}
article h2{font-size:1.35em;margin:1.7em 0 .6em}
article h3{font-size:1.15em;margin:1.4em 0 .5em}
article img,article video{max-width:100%;height:auto;border-radius:6px}
article a{color:#2563eb}
article blockquote{margin:1em 0;padding:.4em 1em;border-left:3px solid #d1d5db;color:#4b5563;background:#f6f7f8}
article pre{background:#f3f4f6;padding:12px 16px;border-radius:8px;overflow-x:auto;font-size:.88em;line-height:1.55}
article code{font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:.9em}
article :not(pre)>code{background:#f3f4f6;padding:1px 5px;border-radius:4px}
article table{border-collapse:collapse;display:block;overflow-x:auto;margin:1em 0}
article th,article td{border:1px solid #d1d5db;padding:6px 10px}
article figure{margin:1.2em 0}
article figcaption{font-size:.85em;color:#6b7280;text-align:center}
@media (prefers-color-scheme:dark){
body{background:#18181b;color:#e4e4e7}
.meta{color:#a1a1aa;border-color:#3f3f46}
article a{color:#60a5fa}
article blockquote{background:#232326;color:#c4c4c8;border-color:#52525b}
article pre,article :not(pre)>code{background:#27272a}
article th,article td{border-color:#3f3f46}
}
@media print{body{padding:0;max-width:none}}
</style>
</head>
<body>
<h1>${escapeHtml(a.title)}</h1>
<div class="meta">
${[a.byline, a.siteName].filter(Boolean).map(escapeHtml).join(" · ")}${a.byline || a.siteName ? "<br>" : ""}
${/^(https?|file):/i.test(a.url) ? `原文：<a href="${escapeHtml(a.url)}">${escapeHtml(a.url)}</a><br>` : ""}
保存于 ${savedAt.toLocaleString("zh-CN")}
</div>
<article id="instaexplain-content">
${a.content}
</article>
<script type="application/json" id="instaexplain-article">${metaJson}<\/script>
</body>
</html>
`;
}
function parsePageHtml(html) {
  const meta = /<script type="application\/json" id="instaexplain-article">([\s\S]*?)<\/script>/.exec(html)?.[1];
  const open = '<article id="instaexplain-content">';
  const start = html.indexOf(open);
  const end = html.lastIndexOf("</article>");
  if (!meta || start < 0 || end < start) return;
  try {
    return { ...JSON.parse(meta), content: html.slice(start + open.length, end).trim() };
  } catch {
    return;
  }
}
async function fileExcerpt(art, format = "epub") {
  const read = async () => {
    if (art.pdf) return (await __vitePreload(async () => {
      const { pdfExcerpt } = await import("./pdfToHtml-Drmv-kbw.js");
      return { pdfExcerpt };
    }, true ? [] : void 0, import.meta.url)).pdfExcerpt(art.pdf);
    if (art.book && format !== "cbz") return (await __vitePreload(async () => {
      const { bookExcerpt } = await import("./bookToHtml-CfB4EliF.js");
      return { bookExcerpt };
    }, true ? __vite__mapDeps([0,1,2]) : void 0, import.meta.url)).bookExcerpt(art.book, format);
    return "";
  };
  return Promise.race([read().catch(() => ""), new Promise((r) => setTimeout(() => r(""), 1e4))]);
}
class AIError extends Error {
}
async function chatCompletions(opts) {
  const stream = typeof opts.onDelta === "function";
  const url = `${opts.baseUrl.replace(/\/+$/, "")}/chat/completions`;
  let res;
  try {
    res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${opts.apiKey}`
      },
      body: JSON.stringify({
        model: opts.model,
        messages: opts.messages,
        temperature: opts.temperature,
        stream
      }),
      signal: opts.signal
    });
  } catch (e) {
    if (e instanceof DOMException && e.name === "AbortError") throw e;
    throw new AIError(`网络错误：无法连接到 ${opts.baseUrl}，请检查网络或代理设置。`);
  }
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new AIError(friendlyHttpError(res.status, body));
  }
  if (stream) return readSseStream(res, opts.onDelta);
  const data = await res.json().catch(() => null);
  const text = data?.choices?.[0]?.message?.content;
  if (typeof text !== "string" || text.length === 0) {
    throw new AIError("API 返回了无法解析的响应。");
  }
  return text;
}
async function readSseStream(res, onDelta) {
  if (!res.body) throw new AIError("API 未返回流式响应体。");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const events = buffer.split("\n\n");
      buffer = events.pop() ?? "";
      for (const event of events) {
        for (const line of event.split("\n")) {
          const trimmed = line.trim();
          if (!trimmed.startsWith("data:")) continue;
          const payload = trimmed.slice(5).trim();
          if (!payload || payload === "[DONE]") continue;
          try {
            const delta = JSON.parse(payload)?.choices?.[0]?.delta;
            const chunk = delta?.content;
            if (typeof chunk === "string" && chunk.length > 0) {
              full += chunk;
              onDelta(chunk);
            }
          } catch {
          }
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
    }
  }
  if (full.length === 0) throw new AIError("API 返回了空的流式响应。");
  return full;
}
function friendlyHttpError(status, body) {
  switch (status) {
    case 400:
      return `请求参数有误 (400)。${extractApiMessage(body)}`;
    case 401:
      return "API Key 无效或已过期 (401)，请到设置页检查 API Key。";
    case 403:
      return "没有访问权限 (403)，请检查 API Key 权限或账户状态。";
    case 404:
      return "接口或模型不存在 (404)，请到设置页检查模型名称。";
    case 429:
      return "请求过于频繁或额度不足 (429)，请稍后再试或检查账户余额。";
    default:
      if (status >= 500) return `服务端错误 (${status})，请稍后再试。`;
      return `请求失败 (${status})。${extractApiMessage(body)}`;
  }
}
function extractApiMessage(body) {
  try {
    const msg = JSON.parse(body)?.error?.message;
    return typeof msg === "string" ? msg.slice(0, 200) : "";
  } catch {
    return "";
  }
}
const DEEPSEEK_BASE_URL = "https://api.deepseek.com";
const DEEPSEEK_MODELS = ["deepseek-v4-flash", "deepseek-chat", "deepseek-reasoner"];
function createDeepSeekProvider(settings) {
  return {
    chat(messages, opts) {
      return chatCompletions({
        baseUrl: settings.baseUrl || DEEPSEEK_BASE_URL,
        apiKey: settings.apiKey,
        model: settings.model || "deepseek-v4-flash",
        temperature: settings.temperature,
        messages,
        signal: opts?.signal,
        onDelta: opts?.onDelta
      });
    }
  };
}
const OPENAI_BASE_URL = "https://api.openai.com/v1";
const OPENAI_MODELS = ["gpt-4.1", "gpt-4.1-mini", "gpt-4o", "gpt-5"];
function createOpenAIProvider(settings) {
  return {
    chat(messages, opts) {
      return chatCompletions({
        baseUrl: settings.baseUrl || OPENAI_BASE_URL,
        apiKey: settings.apiKey,
        model: settings.model || "gpt-4.1",
        temperature: settings.temperature,
        messages,
        signal: opts?.signal,
        onDelta: opts?.onDelta
      });
    }
  };
}
const OLLAMA_BASE_URL = "http://localhost:11434";
const OLLAMA_MODELS = ["deepseek-r1", "qwen3", "llama3.1"];
function createOllamaProvider(settings) {
  const baseUrl = (settings.baseUrl || OLLAMA_BASE_URL).replace(/\/+$/, "");
  return {
    async chat(messages, opts) {
      const stream = typeof opts?.onDelta === "function";
      let res;
      try {
        res = await fetch(`${baseUrl}/api/chat`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            model: settings.model || "deepseek-r1",
            messages,
            stream,
            options: { temperature: settings.temperature }
          }),
          signal: opts?.signal
        });
      } catch (e) {
        if (e instanceof DOMException && e.name === "AbortError") throw e;
        throw new AIError(`无法连接 Ollama (${baseUrl})，请确认已在本地运行 ollama serve。`);
      }
      if (!res.ok) {
        const body = await res.text().catch(() => "");
        if (res.status === 404) {
          throw new AIError(`模型不存在 (404)，请先用 ollama pull ${settings.model} 拉取模型。${body.slice(0, 120)}`);
        }
        throw new AIError(`Ollama 请求失败 (${res.status})。${body.slice(0, 120)}`);
      }
      if (stream) return readNdjsonStream(res, opts.onDelta);
      const data = await res.json().catch(() => null);
      const text = data?.message?.content;
      if (typeof text !== "string" || text.length === 0) {
        throw new AIError("Ollama 返回了无法解析的响应。");
      }
      return text;
    }
  };
}
async function readNdjsonStream(res, onDelta) {
  if (!res.body) throw new AIError("Ollama 未返回流式响应体。");
  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  try {
    for (; ; ) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });
      const lines = buffer.split("\n");
      buffer = lines.pop() ?? "";
      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        let obj;
        try {
          obj = JSON.parse(trimmed);
        } catch {
          continue;
        }
        const rec = obj;
        if (rec?.error) throw new AIError(`Ollama 错误：${String(rec.error).slice(0, 160)}`);
        const chunk = rec?.message?.content;
        if (typeof chunk === "string" && chunk.length > 0) {
          full += chunk;
          onDelta(chunk);
        }
      }
    }
  } finally {
    try {
      reader.releaseLock();
    } catch {
    }
  }
  if (full.length === 0) throw new AIError("Ollama 返回了空的流式响应。");
  return full;
}
const IMPORT_ACCEPT = `application/pdf,.pdf,${BOOK_ACCEPT},text/html,.html,.htm`;
const HTML_URL_PREFIX = "markread://html/";
const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
const isHtml = (f) => f.type === "text/html" || /\.html?$/i.test(f.name);
const normSpace = (s) => (s ?? "").replace(/\s+/g, " ").trim();
const isHttpUrl = (u) => !!u && /^https?:\/\//i.test(u.trim());
function preserveInternalAnchors(container) {
  const referenced = /* @__PURE__ */ new Set();
  for (const a of container.querySelectorAll('a[href^="#"]')) {
    const raw = (a.getAttribute("href") ?? "").slice(1);
    if (!raw || raw.startsWith("mrb-")) continue;
    referenced.add(raw);
    try {
      referenced.add(decodeURIComponent(raw));
    } catch {
    }
  }
  if (!referenced.size) return;
  const mapped = /* @__PURE__ */ new Set();
  for (const el of container.querySelectorAll("[id]")) {
    const id = el.getAttribute("id") ?? "";
    if (!id || id.startsWith("mrb-") || !referenced.has(id)) continue;
    el.setAttribute("id", `mrb-h-${id}`);
    mapped.add(id);
  }
  if (!mapped.size) return;
  for (const a of container.querySelectorAll('a[href^="#"]')) {
    const raw = (a.getAttribute("href") ?? "").slice(1);
    if (!raw || raw.startsWith("mrb-")) continue;
    let decoded = raw;
    try {
      decoded = decodeURIComponent(raw);
    } catch {
    }
    if (mapped.has(decoded)) {
      a.setAttribute("href", "#" + encodeURIComponent(`mrb-h-${decoded}`));
    }
  }
}
function parseImportedHtml(raw, filename) {
  const fallbackTitle = filename.replace(/\.html?$/i, "").trim() || "HTML 文章";
  const mr = parsePageHtml(raw);
  if (mr && mr.content.trim()) {
    return {
      title: normSpace(mr.title) || fallbackTitle,
      byline: normSpace(mr.byline),
      siteName: normSpace(mr.siteName) || "本地 HTML",
      url: isHttpUrl(mr.url) ? mr.url.trim() : "",
      content: mr.content.trim()
    };
  }
  if (typeof DOMParser !== "undefined") {
    const doc = new DOMParser().parseFromString(raw, "text/html");
    const meta = (sel) => normSpace(doc.querySelector(sel)?.getAttribute("content"));
    const title = meta('meta[property="og:title"]') || normSpace(doc.querySelector("title")?.textContent) || normSpace(doc.querySelector("header#title-block-header h1, h1")?.textContent) || fallbackTitle;
    const byline = meta('meta[name="author"]') || normSpace(doc.querySelector("header#title-block-header .author, .author")?.textContent);
    const siteName = meta('meta[property="og:site_name"]') || meta('meta[name="application-name"]') || "本地 HTML";
    const canonical = normSpace(doc.querySelector('link[rel="canonical"]')?.getAttribute("href"));
    const srcMeta = meta('meta[name="source-url"]');
    const url = isHttpUrl(srcMeta) ? srcMeta : isHttpUrl(canonical) ? canonical : "";
    const bodyTextLen = normSpace(doc.body?.textContent).length;
    const articles = doc.querySelectorAll("article");
    const mains = doc.querySelectorAll("main");
    let source = doc.body;
    if (articles.length === 1 && normSpace(articles[0].textContent).length >= bodyTextLen * 0.5) {
      source = articles[0];
    } else if (mains.length === 1 && normSpace(mains[0].textContent).length >= bodyTextLen * 0.5) {
      source = mains[0];
    }
    const clone = source ? source.cloneNode(true) : doc.createElement("div");
    clone.querySelectorAll("script,style,link,meta,noscript,iframe,frame,object,embed,form,template").forEach((el) => el.remove());
    const titleHeader = clone.querySelector("header#title-block-header");
    if (titleHeader) {
      const abstract = titleHeader.querySelector(".abstract");
      if (abstract) titleHeader.before(abstract);
      titleHeader.remove();
    }
    const firstEl = clone.firstElementChild;
    if (firstEl?.tagName === "H1" && normSpace(firstEl.textContent).toLowerCase() === title.toLowerCase()) {
      firstEl.remove();
    }
    preserveInternalAnchors(clone);
    return { title, byline, siteName, url, content: clone.innerHTML.trim() };
  }
  const titleMatch = /<title[^>]*>([\s\S]*?)<\/title>/i.exec(raw)?.[1];
  const authorMatch = /<meta\b[^>]*name=["']author["'][^>]*content=["']([^"']+)["']/i.exec(raw)?.[1];
  const srcMatch = /<meta\b[^>]*name=["']source-url["'][^>]*content=["']([^"']+)["']/i.exec(raw)?.[1];
  const bodyMatch = /<body\b[^>]*>([\s\S]*?)<\/body>/i.exec(raw)?.[1] ?? raw;
  const content = bodyMatch.replace(/<(script|style|noscript|template)\b[\s\S]*?<\/\1>/gi, "").trim();
  return {
    title: normSpace(titleMatch) || fallbackTitle,
    byline: normSpace(authorMatch),
    siteName: "本地 HTML",
    url: isHttpUrl(srcMatch) ? srcMatch.trim() : "",
    content
  };
}
async function importFiles(files, tags, onProgress) {
  const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name) || isHtml(f));
  if (!list.length) return { message: "只能导入 PDF、电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）和 HTML 文件。", failed: true };
  const allExisting = (await listPages()).filter((p) => !p.deleted);
  const existingFiles = allExisting.filter((p) => isFileEntry(p));
  const existingArticles = allExisting.filter((p) => !isFileEntry(p));
  const skipped = [];
  const errors = [];
  const added = [];
  let lastId;
  for (const [i, f] of list.entries()) {
    onProgress?.(`正在导入 ${i + 1}/${list.length}：${f.name}`);
    if (isHtml(f)) {
      try {
        const parsed = parseImportedHtml(await f.text(), f.name);
        if (!parsed.content) {
          errors.push(`「${f.name}」正文是空的，未能导入。`);
          continue;
        }
        const size = new Blob([parsed.content]).size;
        const normSrc = parsed.url ? normalizeUrl(parsed.url) : "";
        const dup2 = existingArticles.find((p) => normSrc && p.url && normalizeUrl(p.url) === normSrc || p.title === parsed.title && p.size === size);
        if (dup2) {
          skipped.push(f.name);
          lastId = dup2.id;
          continue;
        }
        const id = crypto.randomUUID();
        const savedAt = (/* @__PURE__ */ new Date()).toISOString();
        const url = parsed.url || `${HTML_URL_PREFIX}${id}`;
        await putArticle({ id, title: parsed.title, url, siteName: parsed.siteName, byline: parsed.byline, content: parsed.content, savedAt });
        await editPages((l) => [{
          id,
          title: parsed.title,
          url,
          siteName: parsed.siteName,
          ...parsed.byline ? { byline: parsed.byline } : {},
          savedAt,
          size,
          pending: true,
          ...tags?.length ? { tags } : {},
          updatedAt: Date.now()
        }, ...l]);
        existingArticles.push({ id, title: parsed.title, size, url });
        lastId = id;
        added.push(id);
      } catch (e) {
        errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`);
      }
      continue;
    }
    const format = isPdf(f) ? void 0 : bookFormat(f.name);
    const title = f.name.replace(/\.[a-z0-9]+$/i, "") || (format ? "电子书" : "PDF");
    const dup = existingFiles.find((p) => p.title === title && p.size === f.size);
    if (dup) {
      skipped.push(f.name);
      lastId = dup.id;
      continue;
    }
    try {
      const id = crypto.randomUUID();
      const savedAt = (/* @__PURE__ */ new Date()).toISOString();
      const siteName = format ? "电子书" : "本地 PDF";
      const file = new Blob([f], { type: format ? BOOK_MIME[format] : "application/pdf" });
      const stored = format ? { book: file } : { pdf: file };
      const excerpt = await fileExcerpt(stored, format);
      await putArticle({ id, title, url: "", siteName, byline: "", content: "", savedAt, ...stored, ...excerpt ? { excerpt } : {} });
      await editPages((l) => [{ id, title, url: "", siteName, savedAt, size: f.size, pending: true, ...format ? { kind: "ebook", format } : { kind: "pdf" }, ...tags?.length ? { tags } : {}, updatedAt: Date.now() }, ...l]);
      existingFiles.push({ id, title, size: f.size });
      lastId = id;
      added.push(id);
    } catch (e) {
      errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await tagNew(added, { add: true });
  if (added.length) void chrome.runtime?.sendMessage?.({ type: "DRIVE_SYNC_NOW" })?.catch(() => {
  });
  const message = [
    added.length ? `已导入 ${added.length} 个文件。` : "",
    skipped.length ? `${skipped.length === 1 ? `「${skipped[0]}」` : `${skipped.length} 个文件`}之前已经导入过，没有重复添加。` : "",
    ...errors
  ].filter(Boolean).join("");
  return { message, failed: errors.length > 0, lastId };
}
const CUSTOM_CLIENT_ID_KEY = "driveClientId";
const WEBDAV_CONFIG_KEY = "webdavConfig";
const providerLabel = (p) => p === "webdav" ? "坚果云" : "Google Drive";
export {
  AIError as A,
  CUSTOM_CLIENT_ID_KEY as C,
  DEEPSEEK_MODELS as D,
  IMPORT_ACCEPT as I,
  OPENAI_MODELS as O,
  WEBDAV_CONFIG_KEY as W,
  OLLAMA_MODELS as a,
  buildCleanHtml as b,
  OLLAMA_BASE_URL as c,
  providerLabel as d,
  createOllamaProvider as e,
  createOpenAIProvider as f,
  createDeepSeekProvider as g,
  fileExcerpt as h,
  importFiles as i,
  parsePageHtml as p
};
