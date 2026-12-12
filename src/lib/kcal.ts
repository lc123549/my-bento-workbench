import type { AppData, Config, DayLog, ExtraMove } from '../types'
import { getLog, latestWeight } from './stats'

/** 配方里的每次/每组热量，都是按这个体重标定的 */
export const REF_WEIGHT = 84.5
/** 快走：约 4.3 MET，kcal = 4.3 × 体重(kg) × 小时 */
export const WALK_MET = 4.3

const scale = (weight: number) => weight / REF_WEIGHT

export interface CircuitRow {
  id: string
  name: string
  reps: number
  kcalPerRep845: number
  order: number
}

/** 按 order 排好的自重循环动作 */
export function circuitList(config: Config): CircuitRow[] {
  return Object.entries(config.circuit)
    .map(([id, m]) => ({ id, ...m }))
    .sort((a, b) => a.order - b.order || a.id.localeCompare(b.id))
}

export function walkKcal(minutes: number, weight: number): number {
  return Math.round(WALK_MET * weight * (Math.max(0, minutes) / 60))
}

export function moveSetKcal(reps: number, kcalPerRep845: number, weight: number): number {
  return reps * kcalPerRep845 * scale(weight)
}

/** 自重循环每组的热量（未取整，避免多组累计误差） */
export function circuitSetKcal(config: Config, weight: number): number {
  return Object.values(config.circuit).reduce((s, m) => s + moveSetKcal(m.reps, m.kcalPerRep845, weight), 0)
}

export function circuitKcal(config: Config, sets: number, weight: number): number {
  return Math.round(circuitSetKcal(config, weight) * Math.max(0, sets))
}

export function extraItemKcal(item: ExtraMove, weight: number): number {
  return Math.round(item.count * item.kcalPerUnit845 * scale(weight))
}

export function extraKcal(extras: Record<string, ExtraMove>, weight: number): number {
  return Object.values(extras).reduce((s, item) => s + extraItemKcal(item, weight), 0)
}

export interface KcalBreakdown {
  weight: number
  walk: number
  circuit: number
  extra: number
  total: number
}

function breakdown(config: Config, log: DayLog, weight: number, onlyDone: boolean): KcalBreakdown {
  const walk = !onlyDone || log.workout.walkDone ? walkKcal(log.workout.walkMinutes, weight) : 0
  const circuit = !onlyDone || log.workout.strengthDone ? circuitKcal(config, log.workout.strengthSets, weight) : 0
  // 额外加练是做完才会记录的，所以始终计入
  const extra = extraKcal(log.extras, weight)
  return { weight, walk, circuit, extra, total: walk + circuit + extra }
}

/** 当天体重：取当天及之前最近一次记录，没有则用初始体重 */
export const weightOn = (data: AppData, key: string) => latestWeight(data, key)

/** 按计划全部做完的预计热量（用于今日预估） */
export function plannedKcal(data: AppData, key: string): KcalBreakdown {
  return breakdown(data.config, getLog(data, key), weightOn(data, key), false)
}

/** 只统计已勾选完成的项目（用于历史与月度汇总） */
export function burnedKcal(data: AppData, key: string): KcalBreakdown {
  return breakdown(data.config, getLog(data, key), weightOn(data, key), true)
}
