const PLACEHOLDER_TEXT = "{{text}}";
const PLACEHOLDER_CONTEXT = "{{context}}";
function renderPrompt(template, text, context) {
  const ctx = (context ?? "").trim();
  const body = ctx ? template : template.split(/\n\s*\n/).filter((block) => !block.includes(PLACEHOLDER_CONTEXT)).join("\n\n");
  return body.split(PLACEHOLDER_CONTEXT).join(ctx).split(PLACEHOLDER_TEXT).join(text).trim();
}
const PROMPTS_VERSION = 7;
const NO_PREAMBLE = `直接给出结果，不要复述我选中的内容，不要"下面我来…""这段话的意思是…"之类的开场白和收尾话。`;
const DEFAULT_ACTIONS = [
  {
    id: "explain",
    label: "解释",
    mode: "run",
    enabled: true,
    prompt: `用清晰的中文解释选中文字在给定上下文中的具体含义。

{{text}}

【上下文（这段内容在网页中周围的文字，帮助你理解它的语境）】
{{context}}

要求：
1. ${NO_PREAMBLE}
2. 简单易懂，必要时举例说明
3. 补充有用的背景知识
4. 先说明它在原文中指什么或起什么作用
5. 如果选中的只是一个单词或短语，请保持简短：先给出它在这里的含义，必要时补充读音或简短例句。
6. 如果选中的是单个单词（尤其是英文等外语单词），最后加一段「词源」：用两三句话说明它的来源（如拉丁语 / 希腊语 / 古英语）、词根词缀拆解及各部分含义，以及这些如何引出它现在的意思；能帮助记忆的同根词举一两个。不清楚的不要编造。短语或句子不需要这一段。`
  },
  {
    id: "dictionary",
    label: "词典",
    kind: "dictionary",
    mode: "run",
    enabled: true,
    // Unused: this button calls the dictionary API instead of the model.
    prompt: ""
  },
  {
    id: "anki",
    label: "Anki",
    kind: "anki",
    mode: "run",
    enabled: true,
    // Unused: the card holds the selected text (Content) and its source page (Source); no model call.
    prompt: ""
  }
];
const BUILTIN_IDS = new Set(DEFAULT_ACTIONS.map((a) => a.id));
function defaultActions() {
  return DEFAULT_ACTIONS.map((a) => ({ ...a }));
}
const SETTINGS_KEY = "settings";
const DEFAULT_SETTINGS = {
  provider: "deepseek",
  apiKey: "",
  model: "deepseek-v4-flash",
  temperature: 0.7,
  actions: defaultActions()
};
function upgradeBuiltinPrompts(actions, storedVersion) {
  if (storedVersion === PROMPTS_VERSION) return actions;
  const refreshed = actions.map((a) => {
    if (a.edited || !BUILTIN_IDS.has(a.id)) return a;
    const fresh = DEFAULT_ACTIONS.find((d) => d.id === a.id);
    if (!fresh) return a;
    return { ...a, label: fresh.label, prompt: fresh.prompt, mode: fresh.mode, kind: fresh.kind };
  });
  const present = new Set(refreshed.map((a) => a.id));
  const missing = DEFAULT_ACTIONS.filter((d) => !present.has(d.id));
  return missing.length > 0 ? [...refreshed, ...missing.map((d) => ({ ...d }))] : refreshed;
}
function normalizeActions(raw) {
  if (!Array.isArray(raw)) return defaultActions();
  const clean = raw.filter((a) => !!a && typeof a === "object").map((a, i) => ({
    id: typeof a.id === "string" && a.id ? a.id : `action-${i}`,
    label: typeof a.label === "string" ? a.label.trim() : "",
    prompt: typeof a.prompt === "string" ? a.prompt : "",
    mode: a.mode === "chat" ? "chat" : "run",
    enabled: a.enabled !== false,
    edited: a.edited === true,
    ...a.kind === "dictionary" || a.kind === "anki" ? { kind: a.kind } : null
  })).filter((a) => !["translate", "summary", "ask"].includes(a.id)).filter((a) => a.label.length > 0 && (a.mode === "chat" || a.kind === "dictionary" || a.kind === "anki" || a.prompt.trim().length > 0));
  return clean.length > 0 ? clean : defaultActions();
}
async function getSettings() {
  const res = await chrome.storage.sync.get(SETTINGS_KEY);
  const stored = res[SETTINGS_KEY] ?? {};
  return {
    provider: stored.provider ?? DEFAULT_SETTINGS.provider,
    apiKey: stored.apiKey ?? DEFAULT_SETTINGS.apiKey,
    model: stored.model ?? DEFAULT_SETTINGS.model,
    baseUrl: stored.baseUrl,
    temperature: typeof stored.temperature === "number" ? stored.temperature : DEFAULT_SETTINGS.temperature,
    actions: upgradeBuiltinPrompts(normalizeActions(stored.actions), stored.promptsVersion),
    promptsVersion: PROMPTS_VERSION,
    autoSaveHistory: stored.autoSaveHistory !== false,
    ankiDeck: typeof stored.ankiDeck === "string" ? stored.ankiDeck : void 0,
    ankiModel: typeof stored.ankiModel === "string" ? stored.ankiModel : void 0,
    ankiFields: stored.ankiFields && typeof stored.ankiFields === "object" ? stored.ankiFields : void 0,
    ankiTags: typeof stored.ankiTags === "string" ? stored.ankiTags : void 0
  };
}
async function saveSettings(settings) {
  await chrome.storage.sync.set({
    [SETTINGS_KEY]: {
      ...settings,
      actions: normalizeActions(settings.actions),
      promptsVersion: PROMPTS_VERSION
    }
  });
}
function onSettingsChanged(cb) {
  const listener = (changes, area) => {
    if (area !== "sync" || !changes[SETTINGS_KEY]) return;
    void getSettings().then(cb);
  };
  chrome.storage.onChanged.addListener(listener);
  return () => chrome.storage.onChanged.removeListener(listener);
}
export {
  DEFAULT_ACTIONS as D,
  PLACEHOLDER_TEXT as P,
  PLACEHOLDER_CONTEXT as a,
  defaultActions as d,
  getSettings as g,
  onSettingsChanged as o,
  renderPrompt as r,
  saveSettings as s
};
