import type { Settings } from './types'

const SETTINGS_KEY = 'settings'

export const DEFAULT_SETTINGS: Settings = {
  provider: 'deepseek',
  apiKey: '',
  model: 'deepseek-chat',
  temperature: 0.7,
}

export async function getSettings(): Promise<Settings> {
  const res = await chrome.storage.sync.get(SETTINGS_KEY)
  return { ...DEFAULT_SETTINGS, ...(res[SETTINGS_KEY] ?? {}) }
}

export async function saveSettings(settings: Settings): Promise<void> {
  await chrome.storage.sync.set({ [SETTINGS_KEY]: settings })
}
