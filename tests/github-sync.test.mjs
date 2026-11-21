import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
})
after(() => vite.close())

const { pullFile, pushFile } = await vite.ssrLoadModule('/src/lib/github.ts')
const { DEFAULT_GH } = await vite.ssrLoadModule('/src/lib/storage.ts')
const { mergeData } = await vite.ssrLoadModule('/src/lib/syncMerge.ts')
const { defaultData, emptyLog } = await vite.ssrLoadModule('/src/lib/stats.ts')
const date = '2026-11-21'
const otherDate = '2026-11-22'
const previousDate = '2026-11-20'
const local = (logs) => ({ ...defaultData(), logs })
const log = (updatedAt, fields = {}) => ({ ...emptyLog(), updatedAt, ...fields })
const json = (data, status = 200) => new Response(JSON.stringify(data), { status })
const file = (data, sha) => json({ sha, encoding: 'base64', content: Buffer.from(JSON.stringify(data)).toString('base64').replace(/.{40}/g, '$&\r\n') })
const waitFor = async (condition) => {
  for (let i = 0; i < 100 && !condition(); i++) await new Promise((resolve) => setTimeout(resolve, 5))
  assert.ok(condition(), 'condition did not become true')
}

test('每次 GET 都使用新的缓存键，并绕过浏览器缓存；文件和 SHA 来自同一响应', async (t) => {
  const urls = []
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    urls.push(new URL(url))
    assert.equal(options.cache, 'no-store')
    return file(local({}), `sha-${urls.length}`)
  })
  assert.equal((await pullFile(DEFAULT_GH, 'mock')).sha, 'sha-1')
  assert.equal((await pullFile(DEFAULT_GH, 'mock')).sha, 'sha-2')
  assert.equal(urls[1].searchParams.get('ref'), 'main')
  assert.notEqual(urls[0].href, urls[1].href)
})

test('GitHub 读写保留中文、emoji 和带换行的 Base64', async (t) => {
  const data = local({ [date]: log(2, { note: '晨间打卡：酸奶 🥣' }) })
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return file(data, 'old-sha')
    const body = JSON.parse(options.body)
    assert.equal(body.sha, 'old-sha')
    assert.deepEqual(JSON.parse(Buffer.from(body.content, 'base64').toString('utf8')), data)
    return json({ content: { sha: 'new-sha' } })
  })
  const result = await pullFile(DEFAULT_GH, 'mock')
  assert.deepEqual(result.data, data)
  assert.equal(await pushFile(DEFAULT_GH, 'mock', data, result.sha, 'update'), 'new-sha')
})

test('相同日期逐字段合并，保留两端勾选、较大分钟数和更新的体重', () => {
  const pc = log(5, { weight: 83.5, diet: { breakfast: true, lunch: false, dinner: false }, workout: { walkMinutes: 45, walkDone: true, strengthSets: 5, strengthDone: false } })
  const mobile = log(6, { weight: 82.5, diet: { breakfast: false, lunch: true, dinner: false }, workout: { walkMinutes: 40, walkDone: false, strengthSets: 5, strengthDone: false }, study: { motorMinutes: 45, motorDone: true } })
  const merged = mergeData(local({ [date]: pc, [previousDate]: log(1) }), local({ [date]: mobile, [otherDate]: log(2) }))
  assert.deepEqual(merged.logs[date].diet, { breakfast: true, lunch: true, dinner: false })
  assert.equal(merged.logs[date].workout.walkMinutes, 45)
  assert.equal(merged.logs[date].workout.walkDone, true)
  assert.equal(merged.logs[date].study.motorMinutes, 45)
  assert.equal(merged.logs[date].weight, 82.5)
  assert.equal(merged.logs[date].updatedAt, 6)
  assert.equal(Object.keys(merged.logs).length, 3)
})

test('另一端没改该字段时，显式撤销勾选和下调时长不会被恢复', () => {
  const baseLog = log(1, { diet: { breakfast: true, lunch: false, dinner: false }, study: { motorMinutes: 45, motorDone: true } })
  const pc = { ...baseLog, updatedAt: 2, diet: { ...baseLog.diet, breakfast: false }, study: { ...baseLog.study, motorMinutes: 30 } }
  const mobile = { ...baseLog, updatedAt: 3, diet: { ...baseLog.diet, lunch: true } }
  const merged = mergeData(local({ [date]: pc }), local({ [date]: mobile }), local({ [date]: baseLog }))
  assert.deepEqual(merged.logs[date].diet, { breakfast: false, lunch: true, dinner: false })
  assert.equal(merged.logs[date].study.motorMinutes, 30)
})

test('损坏的远端内容不得当作空白 AppData 推回', async (t) => {
  t.mock.method(globalThis, 'fetch', async () => file({ otherDocument: true }, 'sha-1'))
  await assert.rejects(pullFile(DEFAULT_GH, 'mock'), /data\.json/)
})

const syncService = () => vite.ssrLoadModule('/src/services/githubSync.ts')
const syncController = () => vite.ssrLoadModule('/src/services/syncController.ts')
const payload = (body) => JSON.parse(Buffer.from(body.content, 'base64').toString('utf8'))

function memoryStorage(t) {
  const values = new Map()
  const prior = Object.getOwnPropertyDescriptor(globalThis, 'localStorage')
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem: (key) => values.get(key) ?? null,
      setItem: (key, value) => values.set(key, String(value)),
      removeItem: (key) => values.delete(key),
    },
  })
  t.after(() => {
    if (prior) Object.defineProperty(globalThis, 'localStorage', prior)
    else delete globalThis.localStorage
  })
}

test('PUT 409 后重新拉取，然后用最新 SHA 写入双端同一天的改动', async (t) => {
  const { syncGithub } = await syncService()
  const original = local({ [date]: log(1) })
  const pc = local({ [date]: log(2, { diet: { breakfast: true, lunch: false, dinner: false } }) })
  const phone = local({ [date]: log(3, { study: { motorMinutes: 42, motorDone: true } }) })
  let reads = 0
  const writes = []
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return ++reads === 1 ? file(original, 'sha-1') : file(phone, 'sha-2')
    const body = JSON.parse(options.body)
    writes.push(body)
    if (writes.length === 1) return json({ message: 'Conflict' }, 409)
    return json({ content: { sha: 'sha-3' } })
  })
  const synced = await syncGithub(DEFAULT_GH, 'mock', { data: pc, base: original, pending: true })
  assert.equal(reads, 2)
  assert.deepEqual(writes.map((body) => body.sha), ['sha-1', 'sha-2'])
  assert.equal(payload(writes[1]).logs[date].diet.breakfast, true)
  assert.deepEqual(payload(writes[1]).logs[date].study, { motorMinutes: 42, motorDone: true })
  assert.deepEqual(synced.data, payload(writes[1]))
})

test('最多重试 3 次冲突，不重试权限错误或其他 422', async (t) => {
  const { syncGithub } = await syncService()
  const initial = local({})
  let status = 409
  let reads = 0
  let writes = 0
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return file(initial, `sha-${++reads}`)
    writes++
    return json({ message: 'test error' }, status)
  })
  const queue = { data: local({ [date]: log(1) }), base: initial, pending: true }
  await assert.rejects(syncGithub(DEFAULT_GH, 'mock', queue), { status: 409 })
  assert.equal(reads, 4)
  assert.equal(writes, 4)
  for (status of [403, 422]) {
    reads = writes = 0
    await assert.rejects(syncGithub(DEFAULT_GH, 'mock', queue), { status })
    assert.equal(reads, 1)
    assert.equal(writes, 1)
  }
})

test('两个设备同时首次创建，GitHub 缺少 SHA 的 422 也会重新拉取并合并', async (t) => {
  const { syncGithub } = await syncService()
  let reads = 0
  const writes = []
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return ++reads === 1 ? json({ message: 'Not Found' }, 404) : file(local({ [otherDate]: log(2) }), 'peer-sha')
    writes.push(JSON.parse(options.body))
    return writes.length === 1 ? json({ message: 'Invalid request.\n\n"sha" wasn\'t supplied.' }, 422) : json({ content: { sha: 'updated-sha' } })
  })
  const synced = await syncGithub(DEFAULT_GH, 'mock', { data: local({ [date]: log(3) }), pending: true })
  assert.equal(writes[0].sha, undefined)
  assert.equal(writes[1].sha, 'peer-sha')
  assert.deepEqual(Object.keys(synced.data.logs).sort(), [date, otherDate])
})

test('断网打卡存入 localStorage，刷新后回到前台自动补推', async (t) => {
  const { SyncController, bindSyncEvents } = await syncController()
  memoryStorage(t)
  let offline = true
  let remote = local({})
  let attempts = 0
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return file(remote, 'sha-live')
    attempts++
    if (offline) throw new TypeError('Failed to fetch')
    remote = payload(JSON.parse(options.body))
    return json({ content: { sha: 'ack-sha' } })
  })
  const pc = new SyncController(DEFAULT_GH, 'mock')
  pc.updateLog(date, (l) => ({ ...l, skincareDone: true }))
  await pc.refresh()
  assert.equal(attempts, 1)
  assert.notEqual(pc.getSnapshot().sync, 'synced')
  pc.stop()
  const reopened = new SyncController(DEFAULT_GH, 'mock')
  const win = new EventTarget()
  const doc = Object.assign(new EventTarget(), { visibilityState: 'hidden' })
  const unbind = bindSyncEvents(reopened, win, doc)
  t.after(unbind)
  assert.equal(reopened.getSnapshot().data.logs[date].skincareDone, true)
  doc.dispatchEvent(new Event('visibilitychange'))
  assert.equal(attempts, 1)
  offline = false
  doc.visibilityState = 'visible'
  doc.dispatchEvent(new Event('visibilitychange'))
  await waitFor(() => reopened.getSnapshot().sync === 'synced')
  assert.equal(remote.logs[date].skincareDone, true)
  const reloaded = new SyncController(DEFAULT_GH, 'mock')
  await reloaded.refresh()
  assert.equal(attempts, 2, '已确认的队列在重启后不应再次写入')
})

test('同步请求进行中发生的新编辑不会被响应覆盖或错误确认', async (t) => {
  const { SyncController } = await syncController()
  memoryStorage(t)
  let release
  let remote = local({ [date]: log(1, { skincareDone: true }) })
  let writes = 0
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return file(remote, `sha-${writes}`)
    writes++
    const body = payload(JSON.parse(options.body))
    if (writes === 1) await new Promise((resolve) => { release = resolve })
    remote = body
    return json({ content: { sha: `sha-${writes}` } })
  })
  const controller = new SyncController(DEFAULT_GH, 'mock')
  t.after(controller.stop)
  controller.updateLog(date, (l) => ({ ...l, diet: { ...l.diet, breakfast: true } }))
  const flushing = controller.refresh()
  await waitFor(() => release)
  controller.updateLog(date, (l) => ({ ...l, diet: { ...l.diet, breakfast: false, lunch: true } }))
  release()
  await flushing
  assert.deepEqual(controller.getSnapshot().data.logs[date].diet, { breakfast: false, lunch: true, dinner: false })
  assert.equal(controller.getSnapshot().data.logs[date].skincareDone, true)
  await controller.refresh()
  assert.deepEqual(remote.logs[date].diet, { breakfast: false, lunch: true, dinner: false })
  assert.equal(remote.logs[date].skincareDone, true)
  assert.equal(writes, 2)
})

test('在线事件补推：首次打卡遇到 404 时创建，测试连接同样支持空文件', async (t) => {
  const { SyncController, bindSyncEvents } = await syncController()
  memoryStorage(t)
  let remote = null
  let writes = 0
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return remote ? file(remote, 'sha-1') : json({ message: 'Not Found' }, 404)
    const body = JSON.parse(options.body)
    assert.equal(body.sha, undefined)
    remote = payload(body)
    return json({ content: { sha: `sha-${++writes}` } }, 201)
  })
  const controller = new SyncController(DEFAULT_GH, 'mock')
  const win = new EventTarget()
  t.after(bindSyncEvents(controller, win, Object.assign(new EventTarget(), { visibilityState: 'visible' })))
  controller.updateLog(date, (l) => ({ ...l, skincareDone: true }))
  win.dispatchEvent(new Event('online'))
  await waitFor(() => controller.getSnapshot().sync === 'synced')
  assert.equal(remote.logs[date].skincareDone, true)
  remote = null
  assert.match(await controller.connectAndInit(), /已创建/)
  assert.equal(writes, 2)
})

test('恢复在线事件早于旧请求失败时，仍会再次尝试推送待同步数据', async (t) => {
  const { SyncController, bindSyncEvents } = await syncController()
  memoryStorage(t)
  let failPreviousWrite
  let writes = 0
  let saved
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return file(local({}), 'sha-live')
    if (++writes === 1) return new Promise((_resolve, reject) => { failPreviousWrite = reject })
    saved = payload(JSON.parse(options.body))
    return json({ content: { sha: 'ack-sha' } })
  })
  const controller = new SyncController(DEFAULT_GH, 'mock')
  const win = new EventTarget()
  t.after(bindSyncEvents(controller, win, Object.assign(new EventTarget(), { visibilityState: 'visible' })))
  controller.updateLog(date, (l) => ({ ...l, skincareDone: true }))
  const first = controller.refresh()
  await waitFor(() => failPreviousWrite)
  win.dispatchEvent(new Event('online'))
  failPreviousWrite(new TypeError('previous connection closed'))
  await first
  await waitFor(() => writes === 2)
  assert.equal(saved.logs[date].skincareDone, true)
})

test('远端已收到上次 PUT 但客户端没收到响应时，只确认队列，不重复提交', async (t) => {
  const { SyncController } = await syncController()
  memoryStorage(t)
  let remote = local({})
  let writes = 0
  t.mock.method(globalThis, 'fetch', async (_url, options) => {
    if (options.method !== 'PUT') return file(remote, `sha-${writes}`)
    writes++
    remote = payload(JSON.parse(options.body))
    throw new TypeError('response lost')
  })
  const controller = new SyncController(DEFAULT_GH, 'mock')
  t.after(controller.stop)
  controller.updateLog(date, (l) => ({ ...l, skincareDone: true }))
  await controller.refresh()
  assert.equal(writes, 1)
  assert.notEqual(controller.getSnapshot().sync, 'synced')
  await controller.refresh()
  assert.equal(controller.getSnapshot().sync, 'synced')
  assert.equal(writes, 1)
})
