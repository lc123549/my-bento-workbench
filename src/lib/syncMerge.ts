import type { AppData, DayLog } from '../types'
import { DEFAULT_CONFIG, emptyLog } from './stats'

export function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
}

export function sameData(a: unknown, b: unknown): boolean {
  if (a === b) return true
  if (Array.isArray(a) && Array.isArray(b)) {
    return a.length === b.length && a.every((value, index) => sameData(value, b[index]))
  }
  if (!isRecord(a) || !isRecord(b)) return false
  return [...new Set([...Object.keys(a), ...Object.keys(b)])].every((key) => sameData(a[key], b[key]))
}

function mergeFields(
  local: Record<string, unknown>,
  remote: Record<string, unknown>,
  base: Record<string, unknown> | undefined,
  resolve: (key: string, l: unknown, r: unknown) => unknown,
): Record<string, unknown> {
  return Object.fromEntries(
    [...new Set([...Object.keys(local), ...Object.keys(remote), ...Object.keys(base ?? {})])].flatMap((key) => {
      const l = local[key]
      const r = remote[key]
      const b = base?.[key]
      let value: unknown
      if (base && sameData(l, b)) value = r
      else if (base && sameData(r, b)) value = l
      else if (isRecord(l) && isRecord(r)) value = mergeFields(l, r, isRecord(b) ? b : base && {}, resolve)
      else value = resolve(key, l, r)
      return value === undefined ? [] : [[key, value]]
    }),
  )
}

const asRecord = (value: object) => value as Record<string, unknown>
const checks = new Set(['breakfast', 'lunch', 'dinner', 'walkDone', 'strengthDone', 'motorDone', 'skincareDone'])
const counters = new Set(['walkMinutes', 'strengthSets', 'motorMinutes', 'updatedAt', 'count'])

function reconcile(local: AppData, remote: AppData, base?: AppData, replay = false): AppData {
  const logs = Object.fromEntries(
    [...new Set([...Object.keys(local.logs), ...Object.keys(remote.logs), ...Object.keys(base?.logs ?? {})])].flatMap((day) => {
      const l = local.logs[day]
      const r = remote.logs[day]
      const b = base?.logs[day]
      let log: DayLog | undefined
      if (base && sameData(l, b)) log = r
      else if (base && sameData(r, b)) log = l
      else if (replay && !l) log = undefined
      else if (!l || !r) log = l ?? r
      else {
        const reference = base ? asRecord(b ?? emptyLog()) : undefined
        log = mergeFields(asRecord(l), asRecord(r), reference, (key, left, right) => {
          if (key === 'updatedAt') return Math.max(l.updatedAt ?? 0, r.updatedAt ?? 0)
          if (replay) return left
          if (checks.has(key)) return Boolean(left || right)
          if (counters.has(key) && typeof left === 'number' && typeof right === 'number') return Math.max(left, right)
          // Without a shared history, a missing field is not evidence of a deletion.
          if (!reference && (left === undefined || right === undefined)) return left ?? right
          return (l.updatedAt ?? 0) > (r.updatedAt ?? 0) ? left : right
        }) as unknown as DayLog
      }
      return log ? [[day, log]] : []
    }),
  )
  const config = mergeFields(asRecord(local.config), asRecord(remote.config), asRecord(base?.config ?? DEFAULT_CONFIG), (_key, l) => l)
  return { version: 1, config: config as unknown as AppData['config'], logs }
}

/** When both devices edit the same field, retain completion, max counters and the newest weight. */
export function mergeData(local: AppData, remote: AppData, base?: AppData): AppData {
  return reconcile(local, remote, base)
}

/** Reapply only the changes made on this device while a sync request was in flight. */
export function replayEdits(current: AppData, synced: AppData, sent: AppData): AppData {
  return reconcile(current, synced, sent, true)
}
