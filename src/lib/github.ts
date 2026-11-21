import type { AppData, GithubSettings } from '../types'
import { decodeBase64Utf8, encodeBase64Utf8 } from '../utils/base64Utf8'
import { normalizeData } from './storage'
import { isRecord } from './syncMerge'

export class GithubError extends Error {
  constructor(message: string, readonly status: number) {
    super(message)
  }
}

let sequence = 0
const cacheNamespace = Math.random().toString(36).slice(2)

function url(g: GithubSettings): URL {
  const path = g.path.split('/').map(encodeURIComponent).join('/')
  return new URL(`https://api.github.com/repos/${encodeURIComponent(g.owner)}/${encodeURIComponent(g.repo)}/contents/${path}`)
}

function headers(token: string): HeadersInit {
  return {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${token}`,
    'X-GitHub-Api-Version': '2022-11-28',
  }
}

async function fail(res: Response): Promise<never> {
  let msg = res.statusText
  try {
    const j = await res.json()
    if (typeof j?.message === 'string') msg = j.message
  } catch {
    // A non-JSON error still has a usable status.
  }
  throw new GithubError(msg || `HTTP ${res.status}`, res.status)
}

/** Include response-body reading in the timeout; support older mobile browsers without AbortSignal.timeout. */
async function request<T>(
  abort: AbortSignal | undefined,
  work: (signal: AbortSignal) => Promise<T>,
): Promise<T> {
  const controller = new AbortController()
  const cancel = () => controller.abort()
  if (abort?.aborted) cancel()
  abort?.addEventListener('abort', cancel, { once: true })
  const timer = setTimeout(cancel, 15_000)
  try {
    return await work(controller.signal)
  } catch (error) {
    if (controller.signal.aborted && !abort?.aborted) throw new Error('GitHub 请求超时，请稍后重试。')
    throw error
  } finally {
    clearTimeout(timer)
    abort?.removeEventListener('abort', cancel)
  }
}

/** Get content and its SHA together, using a unique cache key even when requests share a millisecond. */
export async function pullFile(
  g: GithubSettings,
  token: string,
  abort?: AbortSignal,
): Promise<{ data: AppData; sha: string } | null> {
  return request(abort, async (signal) => {
    const endpoint = url(g)
    endpoint.searchParams.set('ref', g.branch)
    endpoint.searchParams.set('_wb', `${Date.now()}-${cacheNamespace}-${++sequence}`)
    const res = await fetch(endpoint, { headers: headers(token), cache: 'no-store', signal })
    if (res.status === 404) return null
    if (!res.ok) return fail(res)
    const file = await res.json()
    const invalid = () => new Error(`远端 ${g.path} 不是可读取的工作台数据，已停止同步以避免覆盖。`)
    if (typeof file?.sha !== 'string' || !file.sha || file.encoding !== 'base64' || typeof file.content !== 'string') {
      throw invalid()
    }
    let raw: unknown
    try {
      raw = JSON.parse(decodeBase64Utf8(file.content))
    } catch {
      throw invalid()
    }
    if (!isRecord(raw) || raw.version !== 1 || !isRecord(raw.config) || !isRecord(raw.logs) ||
        !Object.values(raw.logs).every(isRecord)) throw invalid()
    return { data: normalizeData(raw), sha: file.sha }
  })
}

export async function pushFile(
  g: GithubSettings,
  token: string,
  data: AppData,
  sha: string | null,
  message: string,
  abort?: AbortSignal,
): Promise<string> {
  return request(abort, async (signal) => {
    const body = { message, content: encodeBase64Utf8(JSON.stringify(data, null, 2)), branch: g.branch, ...(sha ? { sha } : {}) }
    const res = await fetch(url(g), {
      method: 'PUT', headers: { ...headers(token), 'Content-Type': 'application/json' },
      body: JSON.stringify(body), signal,
    })
    if (!res.ok) return fail(res)
    const result = await res.json()
    if (typeof result?.content?.sha !== 'string' || !result.content.sha) {
      throw new Error('GitHub 未返回文件 SHA，待下次同步确认是否写入。')
    }
    return result.content.sha
  })
}
