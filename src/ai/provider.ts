import type { Settings } from '../shared/types'
import type { AIProvider } from './types'
import { AIError } from './types'
import { createDeepSeekProvider } from './deepseek'
import { createOpenAIProvider } from './openai'
import { createOllamaProvider } from './ollama'

export function getProvider(settings: Settings): AIProvider {
  switch (settings.provider) {
    case 'deepseek':
      if (!settings.apiKey) throw new AIError('尚未配置 DeepSeek API Key，请先到设置页填写。')
      return createDeepSeekProvider(settings)
    case 'openai':
      if (!settings.apiKey) throw new AIError('尚未配置 OpenAI API Key，请先到设置页填写。')
      return createOpenAIProvider(settings)
    case 'ollama':
      return createOllamaProvider(settings)
  }
}
