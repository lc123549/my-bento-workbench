import type { LogPatch } from '../store'
import { parseKey, toKey } from './date'

export const focusKey = 'wb:focus'
const minute = 60_000

export interface FocusSession {
  id: string
  day: string
  minutes: number
  status: 'running' | 'paused' | 'pending'
  end: number
  remaining: number
}

export type FocusAction = 'start' | 'pause' | 'resume' | 'extend' | 'reset' | 'finish' | 'recover' | 'confirm'
export type UpdateLog = (key: string, patch: LogPatch) => void

export function readFocus(storage: Storage): FocusSession | null {
  const raw = storage.getItem(focusKey)
  if (!raw) return null
  try {
    const value = JSON.parse(raw)
    if (!value || typeof value.id !== 'string' || !value.id || typeof value.day !== 'string'
      || !/^\d{4}-\d{2}-\d{2}$/.test(value.day) || toKey(parseKey(value.day)) !== value.day
      || !Number.isSafeInteger(value.minutes * minute) || !Number.isInteger(value.minutes)
      || value.minutes < 45 || value.minutes % 5 !== 0
      || !Number.isSafeInteger(value.end) || !Number.isSafeInteger(value.remaining)) return null
    if (value.status === 'running' && value.end > 0 && value.remaining === 0) return value
    if (value.status === 'paused' && value.end === 0 && value.remaining > 0
      && value.remaining <= value.minutes * minute) return value
    if (value.status === 'pending' && value.end === 0 && value.remaining >= 0
      && value.remaining <= value.minutes * minute) return value
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error
  }
  return null
}

export function remainingMs(timer: FocusSession, now: number): number {
  return timer.status === 'running' ? Math.max(0, timer.end - now) : timer.remaining
}

/** Read, validate and consume the same snapshot inside one exclusive lock. */
export function changeFocus(
  storage: Storage, action: FocusAction, expected: FocusSession | null,
  today: string, now: number, update: UpdateLog,
): FocusSession | null {
  const current = readFocus(storage)
  const save = (next: FocusSession) => {
    storage.setItem(focusKey, JSON.stringify(next))
    return next
  }
  if (current?.id !== expected?.id) return current
  if (!current) {
    if (action !== 'start') return null
    return save({
      id: crypto.getRandomValues(new Uint32Array(4)).join('-'), day: today, minutes: 45,
      status: 'running', end: now + 45 * minute, remaining: 0,
    })
  }
  if (action === 'reset') {
    storage.removeItem(focusKey)
    return null
  }
  const remaining = remainingMs(current, now)
  const expired = current.status === 'running' && remaining === 0
  if (current.status !== 'pending' && ((action === 'recover' && (expired || current.day !== today))
    || (expired && current.day !== today))) {
    return save({ ...current, status: 'pending', end: 0, remaining: Math.min(remaining, current.minutes * minute) })
  }
  if ((expired && action === 'finish') || (current.status === 'pending' && action === 'confirm')) {
    const credit = completedMinutes(current)
    if (credit <= 0) return current
    try {
      update(current.day, log => ({
        ...log,
        study: { ...log.study, motorMinutes: log.study.motorMinutes + credit, motorDone: true },
      }))
    } catch (error) {
      save({ ...current, status: 'pending', end: 0 })
      throw error
    }
    storage.removeItem(focusKey)
    return null
  }
  if (!remaining || current.status === 'pending') return current
  if (action === 'pause' && current.status === 'running') {
    return save({ ...current, status: 'paused', end: 0, remaining })
  }
  if (action === 'resume' && current.status === 'paused') {
    return save({ ...current, status: 'running', end: now + remaining, remaining: 0 })
  }
  if (action === 'extend') {
    const extra = current.status === 'running'
      ? { end: current.end + 5 * minute }
      : { remaining: remaining + 5 * minute }
    return save({ ...current, ...extra, minutes: current.minutes + 5 })
  }
  return current
}

export function completedMinutes(timer: FocusSession): number {
  return timer.minutes - Math.ceil(timer.remaining / minute)
}

export async function withFocusLock(change: () => void): Promise<void> {
  if (navigator.locks) return navigator.locks.request(focusKey, change)

  // A read/write transaction also serializes tabs on origins without Web Locks.
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(focusKey, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('lock')
    request.onerror = () => reject(request.error)
    request.onsuccess = () => {
      const database = request.result
      const transaction = database.transaction('lock', 'readwrite')
      database.close()
      transaction.oncomplete = () => resolve()
      transaction.onabort = () => reject(transaction.error)
      transaction.objectStore('lock').get(focusKey).onsuccess = () => {
        try {
          change()
        } catch (error) {
          reject(error)
        }
      }
    }
  })
}
