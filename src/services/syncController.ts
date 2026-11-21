import type { AppData, Config, DayLog, GithubSettings, SyncState } from '../types'
import { getLog } from '../lib/stats'
import { loadSyncQueue, normalizeData, saveSyncQueue } from '../lib/storage'
import { replayEdits, sameData } from '../lib/syncMerge'
import { syncGithub, type SyncResult } from './githubSync'

export type LogPatch = (log: DayLog) => DayLog

interface Snapshot {
  data: AppData
  sync: SyncState
  syncMsg: string
  lastSync: Date | null
}

const targetKey = (g: GithubSettings) => JSON.stringify([g.owner.toLowerCase(), g.repo.toLowerCase(), g.branch, g.path])
const ready = (g: GithubSettings, token: string) => Boolean(token && g.owner && g.repo && g.branch && g.path)
const errorText = (error: unknown) => error instanceof Error ? error.message : String(error)

/** Owns the local queue and the single in-flight transaction, independently of React renders. */
export class SyncController {
  private queue = loadSyncQueue()
  private snapshot: Snapshot
  private readonly listeners = new Set<() => void>()
  private flight: { abort: AbortController; result: Promise<SyncResult | null>; resumeRequested: boolean } | undefined
  private timer: ReturnType<typeof setTimeout> | undefined
  private storageError = ''
  private armed = true

  constructor(private gh: GithubSettings, private token: string) {
    this.snapshot = { data: this.queue.data, sync: ready(gh, token) ? 'offline' : 'no-token', syncMsg: '', lastSync: null }
  }

  getSnapshot = () => this.snapshot
  subscribe = (listener: () => void) => {
    this.listeners.add(listener)
    return () => { this.listeners.delete(listener) }
  }

  private publish(patch: Partial<Snapshot>) {
    this.snapshot = { ...this.snapshot, ...patch }
    for (const listener of this.listeners) listener()
  }

  private persist() {
    try {
      saveSyncQueue(this.queue)
      this.storageError = ''
    } catch {
      this.storageError = '无法写入浏览器存储。请在关闭页面前导出备份或完成 GitHub 同步。'
    }
  }

  private status(sync: SyncState, syncMsg = '', lastSync = this.snapshot.lastSync) {
    this.publish({
      data: this.queue.data,
      sync: this.storageError ? 'error' : sync,
      syncMsg: [this.storageError, syncMsg].filter(Boolean).join(' '),
      lastSync,
    })
  }

  configure = (gh: GithubSettings, token: string) => {
    if (targetKey(gh) === targetKey(this.gh) && token === this.token) return
    this.stop()
    this.gh = gh
    this.token = token
    // Settings fields update as the user types. Do not upload to an intermediate destination.
    this.armed = false
    this.status(ready(gh, token) ? 'offline' : 'no-token', '', null)
  }

  stop = () => {
    clearTimeout(this.timer)
    const flight = this.flight
    this.flight = undefined
    flight?.abort.abort()
  }

  private schedule() {
    if (!ready(this.gh, this.token)) return
    clearTimeout(this.timer)
    this.timer = setTimeout(this.resume, 1500)
  }

  private edit(data: AppData) {
    if (sameData(data, this.queue.data)) return
    this.queue = { ...this.queue, data, pending: true }
    this.persist()
    this.armed = true
    this.status(ready(this.gh, this.token) ? (this.flight ? 'syncing' : 'offline') : 'no-token')
    this.schedule()
  }

  updateLog = (day: string, patch: LogPatch) => {
    const data = this.queue.data
    const current = getLog(data, day)
    const next = patch(current)
    if (sameData(current, next)) return
    const updatedAt = Math.max(Date.now(), current.updatedAt + 1)
    this.edit({ ...data, logs: { ...data.logs, [day]: { ...data.logs[day], ...next, updatedAt } } })
  }

  setConfig = (config: Partial<Config>) => {
    this.edit({ ...this.queue.data, config: { ...this.queue.data.config, ...config } })
  }

  replaceData = (raw: unknown) => this.edit(normalizeData(raw))

  refresh = () => {
    this.armed = true
    return this.run()
  }

  resume = () => {
    if (!this.armed) return
    if (this.flight) this.flight.resumeRequested = true
    else void this.run()
  }

  connectAndInit = async (): Promise<string> => {
    if (!this.token) return '请先填写 Token。'
    if (!ready(this.gh, this.token)) return '请填写完整的仓库、分支和文件路径。'
    this.armed = true
    const gh = this.gh
    const token = this.token
    let result = await this.run(true)
    if (gh !== this.gh || token !== this.token) return '同步设置已变更，请重新测试连接。'
    // A connection test may join an in-flight read which was not allowed to create the file.
    if (result?.kind === 'missing') result = await this.run(true)
    if (!result) return `连接失败：${this.snapshot.syncMsg || '同步已取消。'}`
    if (result.kind === 'created') return `连接成功，已创建 ${gh.path} 并提交。`
    if (result.kind === 'updated') return `连接成功，本地改动已合并并推送至 ${gh.path}。`
    return `连接成功，已读取远端 ${gh.path}。`
  }

  private run(initialize = false): Promise<SyncResult | null> {
    const gh = this.gh
    const token = this.token
    if (!ready(gh, token)) return Promise.resolve(null)
    if (this.flight) return this.flight.result
    clearTimeout(this.timer)
    if (navigator.onLine === false) {
      this.status('offline', '当前无网络连接，恢复后自动同步。')
      return Promise.resolve(null)
    }

    const abort = new AbortController()
    const target = targetKey(gh)
    const sent = this.queue
    const base = sent.base?.target === target ? sent.base.data : undefined
    const active = () => this.flight?.abort === abort
    const result = Promise.resolve().then(async () => {
      let followUp = false
      let failed = false
      try {
        if (!active()) return null
        const synced = await syncGithub(gh, token, { data: sent.data, pending: sent.pending, base, initialize }, abort.signal)
        if (!active()) return null
        if (!synced.data) {
          followUp = this.queue.pending
          this.status('offline', `远端尚无 ${gh.path}，可通过测试连接或首次打卡创建。`)
          return synced
        }
        const current = this.queue.data
        const data = current === sent.data ? synced.data : replayEdits(current, synced.data, sent.data)
        const pending = !sameData(data, synced.data)
        this.queue = { data, pending, base: { target, data: pending ? synced.data : data } }
        this.persist()
        followUp = pending
        this.status(pending ? 'offline' : 'synced', '', new Date())
        return synced
      } catch (error) {
        failed = true
        if (active()) {
          this.status(navigator.onLine === false || error instanceof TypeError ? 'offline' : 'error', errorText(error))
        }
        return null
      } finally {
        if (active()) {
          const retryOnResume = failed && this.queue.pending && this.flight?.resumeRequested
          this.flight = undefined
          if (retryOnResume) {
            clearTimeout(this.timer)
            this.timer = setTimeout(this.resume, 0)
          } else if (followUp) this.schedule()
        }
      }
    })
    this.flight = { abort, result, resumeRequested: false }
    this.status('syncing')
    return result
  }
}

export function bindSyncEvents(
  controller: SyncController,
  network: Pick<Window, 'addEventListener' | 'removeEventListener'>,
  page: Pick<Document, 'addEventListener' | 'removeEventListener' | 'visibilityState'>,
) {
  const onVisibility = () => {
    if (page.visibilityState === 'visible') controller.resume()
  }
  network.addEventListener('online', controller.resume)
  page.addEventListener('visibilitychange', onVisibility)
  return () => {
    network.removeEventListener('online', controller.resume)
    page.removeEventListener('visibilitychange', onVisibility)
    controller.stop()
  }
}
