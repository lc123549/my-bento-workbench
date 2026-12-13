import type { AppData, Config, DayLog } from '../types'
import { addDays, diffDays, mod, parseKey, toKey, weekStartKey } from './date'

export const DEFAULT_CIRCUIT: Config['circuit'] = {
  c1: { name: '胯下拍掌', reps: 68, kcalPerRep845: 0.25, order: 1 },
  c2: { name: '侧提膝', reps: 48, kcalPerRep845: 0.22, order: 2 },
  c3: { name: '深蹲', reps: 24, kcalPerRep845: 0.42, order: 3 },
  c4: { name: '俯卧撑', reps: 20, kcalPerRep845: 0.6, order: 4 },
}

export const DEFAULT_CONFIG: Config = {
  circuit: DEFAULT_CIRCUIT,
  startWeight: 86.0,
  targetWeight: 79.9,
  skincareCycleStart: '2026-11-21',
  workoutCycleStart: '2026-11-21',
}

export const GOAL_LINE = 80.0

export function emptyLog(): DayLog {
  return {
    diet: { breakfast: false, lunch: false, dinner: false },
    workout: { walkMinutes: 35, walkDone: false, strengthSets: 5, strengthDone: false },
    study: { motorMinutes: 0, motorDone: false },
    skincareDone: false,
    extras: {},
    updatedAt: 0,
  }
}

export function defaultData(): AppData {
  return { version: 1, config: { ...DEFAULT_CONFIG, circuit: { ...DEFAULT_CIRCUIT } }, logs: {} }
}

/** 读取某天记录并补全缺省字段，保证旧数据/手改数据也不会让页面崩溃 */
export function getLog(data: AppData, key: string): DayLog {
  const base = emptyLog()
  const l = data.logs[key]
  if (!l) return base
  return {
    weight: l.weight,
    diet: { ...base.diet, ...(l.diet ?? {}) },
    workout: { ...base.workout, ...(l.workout ?? {}) },
    study: { ...base.study, ...(l.study ?? {}) },
    skincareDone: !!l.skincareDone,
    extras: { ...(l.extras ?? {}) },
    updatedAt: l.updatedAt ?? 0,
  }
}

/** 力量训练日：从起始日起每隔一天一次（练一休一） */
export function isStrengthDay(config: Config, key: string): boolean {
  return mod(diffDays(key, config.workoutCycleStart), 2) === 0
}

/** 当天完成率 0~1。休息日的自重训练不计入分母，除非用户实际完成了。 */
export function taskCounts(data: AppData, key: string) {
  const l = getLog(data, key)
  const strengthDay = isStrengthDay(data.config, key)
  let done = 0
  let total = 5
  done += l.diet.breakfast ? 1 : 0
  done += l.diet.lunch ? 1 : 0
  done += l.diet.dinner ? 1 : 0
  done += l.workout.walkDone ? 1 : 0
  done += l.study.motorDone ? 1 : 0
  if (strengthDay || l.workout.strengthDone) {
    total += 1
    done += l.workout.strengthDone ? 1 : 0
  }
  return { done, total }
}

export function completionRate(data: AppData, key: string): number {
  const { done, total } = taskCounts(data, key)
  return done / total
}

export function hasAnyRecord(data: AppData, key: string): boolean {
  return !!data.logs[key]
}

export function rangeKeys(endKey: string, n: number): string[] {
  const end = parseKey(endKey)
  const out: string[] = []
  for (let i = n - 1; i >= 0; i--) out.push(toKey(addDays(end, -i)))
  return out
}

export function latestWeight(data: AppData, upToKey?: string): number {
  const keys = Object.keys(data.logs)
    .filter((k) => data.logs[k].weight != null && (!upToKey || k <= upToKey))
    .sort()
  if (keys.length === 0) return data.config.startWeight
  return data.logs[keys[keys.length - 1]].weight as number
}

/** 近 n 天内有体重记录的点，用于画趋势图 */
export function weightSeries(data: AppData, endKey: string, n: number) {
  return rangeKeys(endKey, n)
    .filter((k) => data.logs[k]?.weight != null)
    .map((k) => ({ date: k, weight: data.logs[k].weight as number }))
}

/** 距今 days 天前（含）以来最早/最晚体重差；记录不足返回 null */
export function weightChange(data: AppData, endKey: string, days: number): number | null {
  const pts = weightSeries(data, endKey, days + 1)
  if (pts.length < 2) return null
  return +(pts[pts.length - 1].weight - pts[0].weight).toFixed(1)
}

/** 近 14 天日均下降速率（kg/天），正数表示在减重；记录不足返回 null */
export function lossRate14(data: AppData, endKey: string): number | null {
  const pts = weightSeries(data, endKey, 14)
  if (pts.length < 2) return null
  const days = diffDays(pts[pts.length - 1].date, pts[0].date)
  if (days <= 0) return null
  return (pts[0].weight - pts[pts.length - 1].weight) / days
}

export function sumField(
  data: AppData,
  keys: string[],
  pick: (l: DayLog) => number
): number {
  return keys.reduce((s, k) => s + (data.logs[k] ? pick(getLog(data, k)) : 0), 0)
}

export const strengthSetsDone = (l: DayLog) => (l.workout.strengthDone ? l.workout.strengthSets : 0)
export const walkMinutesDone = (l: DayLog) => (l.workout.walkDone ? l.workout.walkMinutes : 0)
export const motorMinutes = (l: DayLog) => l.study.motorMinutes

export function allKeys(data: AppData): string[] {
  return Object.keys(data.logs).sort()
}

/** 当前连击：当日完成率 >= 70% 计入；今天还没达标时不打断，从昨天往前算 */
export function currentStreak(data: AppData, todayKey: string): number {
  let cursor = parseKey(todayKey)
  if (completionRate(data, todayKey) < 0.7) cursor = addDays(cursor, -1)
  let n = 0
  while (completionRate(data, toKey(cursor)) >= 0.7) {
    n++
    cursor = addDays(cursor, -1)
    if (n > 3650) break
  }
  return n
}

export function bestStreak(data: AppData): number {
  const keys = allKeys(data)
  let best = 0
  let run = 0
  let prev: string | null = null
  for (const k of keys) {
    const ok = completionRate(data, k) >= 0.7
    if (ok && prev && diffDays(k, prev) === 1 && run > 0) run++
    else run = ok ? 1 : 0
    if (ok) prev = k
    else prev = null
    best = Math.max(best, run)
  }
  return best
}

/** 本周（周一起）所有 key 到今天 */
export function weekKeysUntil(todayKey: string): string[] {
  const start = weekStartKey(parseKey(todayKey))
  const n = diffDays(todayKey, start) + 1
  return rangeKeys(todayKey, n)
}

export function monthKeysUntil(todayKey: string): string[] {
  const d = parseKey(todayKey)
  const first = toKey(new Date(d.getFullYear(), d.getMonth(), 1))
  return rangeKeys(todayKey, diffDays(todayKey, first) + 1)
}

/** 连续学习天数（motorDone 为真），今天未完成时从昨天开始数 */
export function studyStreak(data: AppData, todayKey: string): number {
  let cursor = parseKey(todayKey)
  if (!getLog(data, todayKey).study.motorDone) cursor = addDays(cursor, -1)
  let n = 0
  while (getLog(data, toKey(cursor)).study.motorDone) {
    n++
    cursor = addDays(cursor, -1)
    if (n > 3650) break
  }
  return n
}
