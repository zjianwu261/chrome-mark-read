import type { PromptAction, Settings } from './types'
import { BUILTIN_IDS, DEFAULT_ACTIONS, PROMPTS_VERSION, defaultActions } from '../prompts'

const SETTINGS_KEY = 'settings'

export const DEFAULT_SETTINGS: Settings = {
  provider: 'deepseek',
  apiKey: '',
  model: 'deepseek-v4-flash',
  temperature: 0.7,
  actions: defaultActions(),
  promptsVersion: PROMPTS_VERSION,
  autoSaveHistory: true,
}

/**
 * Ship prompt improvements to existing installs.
 *
 * Only built-in actions the user never touched are refreshed — anything they
 * renamed, rewrote, reordered, disabled or added stays exactly as they left it.
 */
function upgradeBuiltinPrompts(actions: PromptAction[], storedVersion?: number): PromptAction[] {
  if (storedVersion === PROMPTS_VERSION) return actions
  const refreshed = actions.map((a) => {
    if (a.edited || !BUILTIN_IDS.has(a.id)) return a
    const fresh = DEFAULT_ACTIONS.find((d) => d.id === a.id)
    if (!fresh) return a
    // Keep the user's enabled/disabled choice and position; refresh the wording.
    return { ...a, label: fresh.label, prompt: fresh.prompt, mode: fresh.mode, kind: fresh.kind }
  })
  // Buttons introduced in this version (e.g. 词典) are appended once, so
  // existing installs actually get to use them.
  const present = new Set(refreshed.map((a) => a.id))
  const missing = DEFAULT_ACTIONS.filter((d) => !present.has(d.id))
  return missing.length > 0 ? [...refreshed, ...missing.map((d) => ({ ...d }))] : refreshed
}

/** Drop anything malformed so a bad edit can never break the toolbar. */
function normalizeActions(raw: unknown): PromptAction[] {
  if (!Array.isArray(raw)) return defaultActions()
  const clean = raw
    .filter((a): a is Partial<PromptAction> => !!a && typeof a === 'object')
    .map((a, i) => ({
      id: typeof a.id === 'string' && a.id ? a.id : `action-${i}`,
      label: typeof a.label === 'string' ? a.label.trim() : '',
      prompt: typeof a.prompt === 'string' ? a.prompt : '',
      mode: a.mode === 'chat' ? ('chat' as const) : ('run' as const),
      enabled: a.enabled !== false,
      edited: a.edited === true,
      ...(a.kind === 'dictionary' || a.kind === 'anki' ? { kind: a.kind } : null),
    }))
    // Retired buttons (词典 was dropped in 0.14: 解释 now covers words, with pronunciation and etymology).
    .filter((a) => !['translate', 'summary', 'ask', 'dictionary'].includes(a.id) && a.kind !== 'dictionary')
    .filter((a) => a.label.length > 0
      && (a.mode === 'chat' || a.kind === 'dictionary' || a.kind === 'anki' || a.prompt.trim().length > 0))
  return clean.length > 0 ? clean : defaultActions()
}

export async function getSettings(): Promise<Settings> {
  const res = await chrome.storage.sync.get(SETTINGS_KEY)
  const stored = (res[SETTINGS_KEY] ?? {}) as Partial<Settings>
  return {
    provider: stored.provider ?? DEFAULT_SETTINGS.provider,
    apiKey: stored.apiKey ?? DEFAULT_SETTINGS.apiKey,
    model: stored.model ?? DEFAULT_SETTINGS.model,
    baseUrl: stored.baseUrl,
    temperature:
      typeof stored.temperature === 'number' ? stored.temperature : DEFAULT_SETTINGS.temperature,
    actions: upgradeBuiltinPrompts(normalizeActions(stored.actions), stored.promptsVersion),
    promptsVersion: PROMPTS_VERSION,
    autoSaveHistory: stored.autoSaveHistory !== false,
    autoTag: stored.autoTag !== false,
    // 'MarkRead' was the default deck before 0.15.1: follow the new default (A1 每时每刻) instead.
    ankiDeck: typeof stored.ankiDeck === 'string' && stored.ankiDeck !== 'MarkRead' ? stored.ankiDeck : undefined,
    ankiModel: typeof stored.ankiModel === 'string' ? stored.ankiModel : undefined,
    ankiFields: stored.ankiFields && typeof stored.ankiFields === 'object' ? stored.ankiFields : undefined,
    ankiTags: typeof stored.ankiTags === 'string' ? stored.ankiTags : undefined,
  }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({
    [SETTINGS_KEY]: {
      ...settings,
      actions: normalizeActions(settings.actions),
      promptsVersion: PROMPTS_VERSION,
    },
  })
}

/** Fire whenever settings change in any context (e.g. the options page). */
export function onSettingsChanged(cb: (settings: Settings) => void): () => void {
  const listener = (changes: Record<string, chrome.storage.StorageChange>, area: string) => {
    if (area !== 'sync' || !changes[SETTINGS_KEY]) return
    void getSettings().then(cb)
  }
  chrome.storage.onChanged.addListener(listener)
  return () => chrome.storage.onChanged.removeListener(listener)
}
