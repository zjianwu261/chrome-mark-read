export function isContextInvalidated(error: unknown): boolean {
  return error instanceof Error && error.message.includes('Extension context invalidated')
}

export function hasExtensionContext(): boolean {
  try {
    return Boolean(chrome.runtime?.id && chrome.runtime.getURL(''))
  } catch (error) {
    if (isContextInvalidated(error)) return false
    throw error
  }
}

export function removeExtensionListener(remove: () => void) {
  try {
    if (hasExtensionContext()) remove()
  } catch (error) {
    if (!isContextInvalidated(error)) throw error
  }
}
