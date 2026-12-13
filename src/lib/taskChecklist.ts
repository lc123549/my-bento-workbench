import type { DayLog } from '../types'

export const meals = ['breakfast', 'lunch', 'dinner'] as const
export type TaskId = typeof meals[number] | 'walkDone' | 'strengthDone' | 'motorDone'
export type TaskFilter = 'all' | 'pending'

export function isTaskChecked(log: DayLog, task: TaskId): boolean {
  switch (task) {
    case 'motorDone': return log.study.motorDone
    case 'walkDone':
    case 'strengthDone': return log.workout[task]
    default: return log.diet[task]
  }
}

export function isTaskVisible(log: DayLog, task: TaskId, filter: TaskFilter, strengthDay: boolean): boolean {
  if (filter === 'all') return true
  if (task === 'strengthDone' && !strengthDay) return false
  return !isTaskChecked(log, task)
}

export function setTaskChecked(log: DayLog, task: TaskId, checked: boolean): DayLog {
  if (isTaskChecked(log, task) === checked) return log
  switch (task) {
    case 'motorDone':
      return { ...log, study: { ...log.study, motorDone: checked } }
    case 'walkDone':
    case 'strengthDone':
      return { ...log, workout: { ...log.workout, [task]: checked } }
    default:
      return { ...log, diet: { ...log.diet, [task]: checked } }
  }
}
