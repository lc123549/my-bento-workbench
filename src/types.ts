/** 自重循环里的一个固定动作；kcalPerRep845 是 84.5 kg 体重下每次的热量 */
export interface CircuitMove {
  name: string
  reps: number
  kcalPerRep845: number
  order: number
}

/** 某天的额外加练；kcalPerUnit845 是 84.5 kg 体重下每组的热量 */
export interface ExtraMove {
  name: string
  count: number
  kcalPerUnit845: number
}

export interface Config {
  startWeight: number
  targetWeight: number
  skincareCycleStart: string
  workoutCycleStart: string
  /** 以 id 为键，便于同步时按字段合并 */
  circuit: Record<string, CircuitMove>
}

export interface DayLog {
  weight?: number
  diet: { breakfast: boolean; lunch: boolean; dinner: boolean }
  workout: {
    walkMinutes: number
    walkDone: boolean
    strengthSets: number
    strengthDone: boolean
  }
  study: { motorMinutes: number; motorDone: boolean }
  skincareDone: boolean
  extras: Record<string, ExtraMove>
  updatedAt: number
}

export interface AppData {
  version: number
  config: Config
  logs: Record<string, DayLog>
}

export interface GithubSettings {
  owner: string
  repo: string
  branch: string
  path: string
}

export type SyncState = 'no-token' | 'synced' | 'syncing' | 'offline' | 'error'

export type ViewKey = 'today' | 'month' | 'sync'
