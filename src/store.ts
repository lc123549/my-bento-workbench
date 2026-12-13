import { useEffect, useState, useSyncExternalStore } from 'react'
import type { GithubSettings } from './types'
import { DEFAULT_GH, loadGh, loadSyncQueue, loadToken, saveGh, saveToken } from './lib/storage'
import { bindSyncEvents, SyncController } from './services/syncController'
import { sameData } from './lib/syncMerge'
import { focusKey } from './lib/focusTimer'

export type { LogPatch } from './services/syncController'

export function useStore() {
  const [gh, setGhState] = useState(loadGh)
  const [token, setTokenState] = useState(loadToken)
  const [controller, setController] = useState(() => new SyncController(gh, token))
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      const focusEnded = event.key === focusKey && event.newValue === null
      const editedDuringFocus = event.key === 'wb:sync-state' && localStorage.getItem(focusKey)
      if (!focusEnded && !editedDuringFocus) return
      const snapshot = controller.getSnapshot()
      if (snapshot.sync === 'error') return
      if (sameData(loadSyncQueue().data, snapshot.data)) return
      // Reload the entire queue (including its base) without turning a peer edit into another edit.
      controller.stop()
      setController(new SyncController(gh, token))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [controller, gh, token])
  const snapshot = useSyncExternalStore(controller.subscribe, controller.getSnapshot)

  useEffect(() => {
    const unbind = bindSyncEvents(controller, window, document)
    controller.resume()
    return unbind
  }, [controller])

  const setGh = (settings: GithubSettings) => {
    const next = { ...DEFAULT_GH, ...settings }
    saveGh(next)
    controller.configure(next, token)
    setGhState(next)
  }

  const setToken = (next: string) => {
    saveToken(next)
    controller.configure(gh, next)
    setTokenState(next)
  }

  return {
    ...snapshot,
    gh,
    token,
    hasToken: Boolean(token && gh.owner && gh.repo && gh.branch && gh.path),
    updateLog: controller.updateLog,
    setConfig: controller.setConfig,
    replaceData: controller.replaceData,
    setGh,
    setToken,
    refresh: controller.refresh,
    connectAndInit: controller.connectAndInit,
  }
}

export type Store = ReturnType<typeof useStore>
