const __vite__mapDeps=(i,m=__vite__mapDeps,d=(m.f||(m.f=["./bookToHtml-CfB4EliF.js","./view-BDW4FABV.js","./preload-helper-DChMlIcJ.js"])))=>i.map(i=>d[i]);
import { c as BOOK_ACCEPT, d as bookFormat, l as listPages, i as isFileEntry, B as BOOK_MIME, e as editPages } from "./pages-Bb27ehRx.js";
import { _ as __vitePreload } from "./preload-helper-DChMlIcJ.js";
import { b as putArticle } from "./idb-ufl7348O.js";
import { t as tagNew } from "./tagQueue-lCHsH8Ym.js";
import "./history-7GHG0gtK.js";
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
const IMPORT_ACCEPT = `application/pdf,.pdf,${BOOK_ACCEPT}`;
const isPdf = (f) => f.type === "application/pdf" || /\.pdf$/i.test(f.name);
async function importFiles(files, tags, onProgress) {
  const list = [...files].filter((f) => isPdf(f) || bookFormat(f.name));
  if (!list.length) return { message: "只能导入 PDF 和电子书（EPUB / MOBI / AZW3 / FB2 / CBZ）。", failed: true };
  const existing = (await listPages()).filter((p) => isFileEntry(p) && !p.deleted);
  const skipped = [];
  const errors = [];
  const added = [];
  let lastId;
  for (const [i, f] of list.entries()) {
    onProgress?.(`正在导入 ${i + 1}/${list.length}：${f.name}`);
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
      const siteName = format ? "电子书" : "本地 PDF";
      const file = new Blob([f], { type: format ? BOOK_MIME[format] : "application/pdf" });
      const stored = format ? { book: file } : { pdf: file };
      const excerpt = await fileExcerpt(stored, format);
      await putArticle({ id, title, url: "", siteName, byline: "", content: "", savedAt, ...stored, ...excerpt ? { excerpt } : {} });
      await editPages((l) => [{ id, title, url: "", siteName, savedAt, size: f.size, pending: true, ...format ? { kind: "ebook", format } : { kind: "pdf" }, ...tags?.length ? { tags } : {}, updatedAt: Date.now() }, ...l]);
      existing.push({ id, title, size: f.size });
      lastId = id;
      added.push(id);
    } catch (e) {
      errors.push(`「${f.name}」没能导入：${e instanceof Error ? e.message : String(e)}`);
    }
  }
  await tagNew(added, { add: true });
  if (added.length) void chrome.runtime.sendMessage({ type: "DRIVE_SYNC_NOW" }).catch(() => {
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
  OLLAMA_BASE_URL as b,
  createOllamaProvider as c,
  createOpenAIProvider as d,
  createDeepSeekProvider as e,
  fileExcerpt as f,
  importFiles as i,
  providerLabel as p
};
