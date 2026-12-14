export type ProviderId = 'deepseek' | 'openai' | 'ollama'

/** A user-configurable button on the selection toolbar. */
export interface PromptAction {
  /** Stable id, also used as the React key. */
  id: string
  /** Button label shown on the toolbar. */
  label: string
  /** Prompt template; supports {{text}} and {{context}} placeholders. */
  prompt: string
  /**
   * 'run'  – send the prompt immediately and stream the answer
   * 'chat' – use the prompt as system context and wait for the user's question
   */
  mode: 'run' | 'chat'
  /** Unchecked actions stay configured but are hidden from the toolbar. */
  enabled: boolean
  /**
   * What the button does.
   * 'ai' (default) – send the prompt to the configured model
   * 'dictionary'  – look the word up in the built-in dictionary, no model call
   */
  kind?: 'ai' | 'dictionary'
  /**
   * True once the user has touched this action's label or prompt. Built-in
   * actions that are still untouched get refreshed when the shipped prompts
   * are improved; edited ones are never overwritten.
   */
  edited?: boolean
}

export interface Settings {
  provider: ProviderId
  apiKey: string
  model: string
  /** Custom base URL (mainly for Ollama, e.g. http://localhost:11434) */
  baseUrl?: string
  temperature: number
  /** Toolbar buttons and their prompts. */
  actions: PromptAction[]
  /** Version of the built-in prompts this config was last reconciled with. */
  promptsVersion?: number
  /** Record every finished lookup / AI answer in the lookup history (default on). */
  autoSaveHistory?: boolean
}

export interface ChatMessage {
  role: 'system' | 'user' | 'assistant'
  content: string
}
