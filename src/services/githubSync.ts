import type { AppData, GithubSettings } from '../types'
import { GithubError, pullFile, pushFile } from '../lib/github'
import { mergeData, sameData } from '../lib/syncMerge'

const MAX_CONFLICT_RETRIES = 3

interface SyncInput {
  data: AppData
  pending: boolean
  base?: AppData
  initialize?: boolean
}

export type SyncResult =
  | { kind: 'missing'; data: null }
  | { kind: 'read' | 'created' | 'updated'; data: AppData }

/** Each PUT is based on an immediately preceding read; the SHA guards that read/write gap. */
export async function syncGithub(
  gh: GithubSettings,
  token: string,
  input: SyncInput,
  signal?: AbortSignal,
): Promise<SyncResult> {
  for (let retry = 0; ; retry++) {
    const remote = await pullFile(gh, token, signal)
    if (remote && !input.pending) return { kind: 'read', data: remote.data }
    if (!remote && !input.pending && !input.initialize) return { kind: 'missing', data: null }

    // Always remerge the original edits. A failed PUT has not advanced our common baseline.
    const data = remote ? mergeData(input.data, remote.data, input.base) : input.data
    if (remote && sameData(data, remote.data)) return { kind: 'read', data: remote.data }
    try {
      await pushFile(gh, token, data, remote?.sha ?? null, remote ? 'Update workbench data' : `Initialize ${gh.path}`, signal)
      return { kind: remote ? 'updated' : 'created', data }
    } catch (error) {
      const racedCreate = !remote && error instanceof GithubError && error.status === 422 &&
        /["']?sha["']? (?:wasn't supplied|was not supplied|is required)/i.test(error.message)
      const conflict = error instanceof GithubError && error.status === 409
      if (signal?.aborted || retry >= MAX_CONFLICT_RETRIES || (!conflict && !racedCreate)) throw error
    }
  }
}
