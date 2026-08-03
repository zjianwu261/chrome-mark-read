import type { ChatMessage } from '../shared/types'

export interface ChatOptions {
  signal?: AbortSignal
  /**
   * When provided, the provider streams the answer and calls this for every
   * incremental chunk. The returned promise still resolves with the full text.
   */
  onDelta?: (chunk: string) => void
}

export interface AIProvider {
  chat(messages: ChatMessage[], opts?: ChatOptions): Promise<string>
}

/** Error with a user-friendly (Chinese) message. */
export class AIError extends Error {}
