import { useEffect, useState } from 'react'
import { RL_IMPORT_KEY, type ImportJob } from '../shared/importJobs'

/** Live view of the background Reading List import queue. */
export function useImportJobs(): ImportJob[] {
  const [jobs, setJobs] = useState<ImportJob[]>([])
  useEffect(() => {
    const show = (v: unknown) => setJobs(Array.isArray(v) ? v : [])
    void chrome.storage.local.get(RL_IMPORT_KEY).then((d) => show(d[RL_IMPORT_KEY]))
    const listener = (c: Record<string, chrome.storage.StorageChange>, area: string) => {
      if (area === 'local' && c[RL_IMPORT_KEY]) show(c[RL_IMPORT_KEY].newValue)
    }
    chrome.storage.onChanged.addListener(listener)
    return () => chrome.storage.onChanged.removeListener(listener)
  }, [])
  return jobs
}
