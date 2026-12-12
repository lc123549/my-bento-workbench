import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
})
after(() => vite.close())

const kcal = await vite.ssrLoadModule('/src/lib/kcal.ts')
const { defaultData, emptyLog } = await vite.ssrLoadModule('/src/lib/stats.ts')

const DAY = '2026-12-06'
const dataAt = (weight, patch = {}) => {
  const data = defaultData()
  data.logs[DAY] = { ...emptyLog(), weight, ...patch }
  return data
}

test('默认配方在 84.5 kg 时与原型一致：快走 212 + 自重 248 = 460 kcal', () => {
  const k = kcal.plannedKcal(dataAt(84.5), DAY)
  assert.equal(k.walk, 212)
  assert.equal(k.circuit, 248)
  assert.equal(k.extra, 0)
  assert.equal(k.total, 460)
})

test('热量随当天体重等比缩放', () => {
  assert.equal(kcal.walkKcal(35, 90), 226)
  assert.ok(kcal.plannedKcal(dataAt(90), DAY).circuit > 248)
})

test('已消耗只统计已勾选的项目，未勾选的不计入', () => {
  const none = kcal.burnedKcal(dataAt(84.5), DAY)
  assert.equal(none.total, 0)
  const walkOnly = kcal.burnedKcal(dataAt(84.5, { workout: { ...emptyLog().workout, walkDone: true } }), DAY)
  assert.equal(walkOnly.walk, 212)
  assert.equal(walkOnly.circuit, 0)
})

test('额外加练按组数和体重折算，且始终计入', () => {
  const extras = { e1: { name: '平板支撑 60s', count: 2, kcalPerUnit845: 7 } }
  assert.equal(kcal.burnedKcal(dataAt(84.5, { extras }), DAY).extra, 14)
})

test('自重动作按 order 排序', () => {
  const config = defaultData().config
  config.circuit.c9 = { name: '开合跳', reps: 30, kcalPerRep845: 0.3, order: 0 }
  assert.equal(kcal.circuitList(config)[0].id, 'c9')
})
