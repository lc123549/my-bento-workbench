import type { AppData, GithubSettings } from '../types'
import { defaultData } from './stats'
import { isRecord, sameData } from './syncMerge'

const K_DATA = 'wb:data' // Legacy installs
const K_SYNC = 'wb:sync-state'
const K_GH = 'wb:github'
const K_TOKEN = 'wb:token'

export const DEFAULT_GH: GithubSettings = {
  owner: 'lc123549',
  repo: 'workbench-data',
  branch: 'main',
  path: 'data.json',
}

export function normalizeData(raw: unknown): AppData {
  const defaults = defaultData()
  if (!isRecord(raw)) return defaults
  return {
    version: 1,
    config: { ...defaults.config, ...(isRecord(raw.config) ? raw.config : {}) },
    logs: isRecord(raw.logs) ? raw.logs as AppData['logs'] : {},
  }
}

export interface SyncQueue {
  data: AppData
  pending: boolean
  base?: { target: string; data: AppData }
}

export function loadSyncQueue(): SyncQueue {
  try {
    const saved = localStorage.getItem(K_SYNC)
    if (saved) {
      const value = JSON.parse(saved)
      if (isRecord(value) && isRecord(value.data) && typeof value.pending === 'boolean') {
        const data = normalizeData(value.data)
        const base = isRecord(value.base) && typeof value.base.target === 'string'
          ? { target: value.base.target, data: isRecord(value.base.data) ? normalizeData(value.base.data) : data }
          : undefined
        return { data, pending: value.pending, base }
      }
    }
    const legacy = localStorage.getItem(K_DATA)
    if (legacy) {
      const data = normalizeData(JSON.parse(legacy))
      return { data, pending: !sameData(data, defaultData()) }
    }
  } catch {
    // Storage might be disabled. Writes surface that error to the user.
  }
  return { data: defaultData(), pending: false }
}

/** Save both the local snapshot and its queue marker atomically, before any network request. */
export function saveSyncQueue(queue: SyncQueue) {
  const { data, pending, base } = queue
  localStorage.setItem(K_SYNC, JSON.stringify({
    data,
    pending,
    base: base && { target: base.target, data: base.data === data ? undefined : base.data },
  }))
}

export function loadGh(): GithubSettings {
  try {
    const s = localStorage.getItem(K_GH)
    return s ? { ...DEFAULT_GH, ...JSON.parse(s) } : { ...DEFAULT_GH }
  } catch {
    return { ...DEFAULT_GH }
  }
}

export function saveGh(g: GithubSettings) {
  localStorage.setItem(K_GH, JSON.stringify(g))
}

export function loadToken(): string {
  try {
    return localStorage.getItem(K_TOKEN) ?? ''
  } catch {
    return ''
  }
}

export function saveToken(t: string) {
  if (t) localStorage.setItem(K_TOKEN, t)
  else localStorage.removeItem(K_TOKEN)
}
