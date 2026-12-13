import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { renderToStaticMarkup } from 'react-dom/server'
import { createElement } from 'react'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false, appType: 'custom', esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
})
after(() => vite.close())
const { changeFocus, readFocus, remainingMs, focusKey } = await vite.ssrLoadModule('/src/lib/focusTimer.ts')
const day = '2026-12-13'
const start = new Date(2026, 11, 13, 12).getTime()
const minute = 60000

function setup() {
  const values = new Map()
  const storage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: key => values.delete(key),
  }
  const credits = []
  const update = (key, patch) => credits.push([key, patch({ study: { motorMinutes: 10 }, weight: 80 })])
  const act = (action, expected, elapsed = 0, today = day) =>
    changeFocus(storage, action, expected, today, start + elapsed * minute, update)
  return { storage, credits, act, timer: act('start', null) }
}

test('暂停刷新冻结剩余时间，继续和两种加时均按截止时间计算', () => {
  const { storage, timer, act, credits } = setup()
  assert.equal(remainingMs(timer, start), 45 * minute)
  const paused = act('pause', timer, 3)
  assert.deepEqual(readFocus(storage), paused)
  assert.equal(remainingMs(paused, start + 30 * minute), 42 * minute)
  const extended = act('extend', paused, 30)
  const running = act('resume', extended, 31)
  assert.equal(running.end, start + 78 * minute)
  const latest = act('extend', running, 32)
  assert.equal(latest.minutes, 55)
  assert.equal(act('reset', latest, 33), null)
  assert.equal(readFocus(storage), null)
  assert.deepEqual(credits, [])
})

test('两个标签先后获得锁，只有首个到期操作入账，旧操作不影响新计时', () => {
  const { timer, act, credits, storage } = setup()
  const other = readFocus(storage)
  act('finish', timer, 46)
  assert.equal(act('finish', other, 46), null)
  assert.deepEqual(credits, [[day, { study: { motorMinutes: 55, motorDone: true }, weight: 80 }]])
  const next = act('start', null, 47)
  assert.deepEqual(act('reset', other, 48), next)
})

test('过期重开或跨日到期：持久确认，按原日期记一次，也可放弃', () => {
  for (const action of ['recover', 'finish']) {
    const { timer, act, credits, storage } = setup()
    const today = action === 'recover' ? day : '2026-12-14'
    const pending = act(action, timer, 60, today)
    assert.equal(pending.status, 'pending')
    assert.deepEqual(readFocus(storage), pending)
    act('finish', timer, 61, today)
    assert.deepEqual(credits, [])
    act('confirm', pending, 62, today)
    act('confirm', pending, 62, today)
    assert.equal(credits.length, 1)
    assert.equal(credits[0][0], day)
  }
  const { timer, act, credits } = setup()
  assert.equal(act('reset', act('recover', timer, 50), 51), null)
  assert.deepEqual(credits, [])
})

test('跨日重开暂停会话只确认已完成的整分钟', () => {
  const { timer, act, credits, storage } = setup()
  const paused = act('pause', timer, 7.5)
  const pending = act('recover', paused, 900, '2026-12-14')
  assert.equal(pending.status, 'pending')
  assert.deepEqual(readFocus(storage), pending)
  act('confirm', pending, 901, '2026-12-14')
  assert.equal(credits[0][1].study.motorMinutes, 17)
})

test('过早结束、损坏的本地记录均不打卡', () => {
  const { timer, act, storage, credits } = setup()
  assert.deepEqual(act('finish', timer, 44), timer)
  for (const raw of ['{', 'null', JSON.stringify({ ...timer, minutes: -5 })]) {
    storage.setItem(focusKey, raw)
    assert.equal(readFocus(storage), null)
  }
  assert.deepEqual(credits, [])
})

test('默认导出空闲按钮，hiddenWhenIdle 隐藏按钮', async () => {
  const { default: FocusTimer } = await vite.ssrLoadModule('/src/components/FocusTimer.tsx')
  const render = hiddenWhenIdle => renderToStaticMarkup(createElement(FocusTimer, { todayKey: day, hiddenWhenIdle }))
  assert.match(render(false), /开始专注/)
  assert.equal(render(true), '')
})
