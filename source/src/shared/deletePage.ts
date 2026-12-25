/**
 * 删除 on any of our pages: asks, then lets the background delete it (soft-delete: the record is marked deleted
 * and merged to the other devices, the local copy is dropped, the sync trashes the Drive file).
 * Returns whether it was deleted.
 */
export async function askAndDelete(p: { id: string; title: string }): Promise<boolean> {
  if (!confirm(`删除「${p.title}」？Google Drive 上的文件也会移到回收站，其他设备上同样消失。`)) return false
  const res = await chrome.runtime.sendMessage({ type: 'PAGE_DELETE', id: p.id }).catch((e) => ({ ok: false, error: String(e) })) as { ok: boolean; error?: string } | undefined
  if (!res?.ok) alert(`没能删除：${res?.error ?? '后台没有响应'}`)
  return !!res?.ok
}
