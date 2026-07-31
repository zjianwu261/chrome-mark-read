import type { ChatMessage } from '../shared/types'

export interface AIProvider {
  chat(messages: ChatMessage[], opts?: { signal?: AbortSignal }): Promise<string>
}

/** Error with a user-friendly (Chinese) message. */
export class AIError extends Error {}
