export interface Config {
  startWeight: number
  targetWeight: number
  skincareCycleStart: string
  workoutCycleStart: string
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
