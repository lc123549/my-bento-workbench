import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false, appType: 'custom', esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
})
after(() => vite.close())
const { default: TaskCard, TaskList } = await vite.ssrLoadModule('/src/components/TaskCard.tsx')
const { defaultData, emptyLog, completionRate } = await vite.ssrLoadModule('/src/lib/stats.ts')
const data = defaultData()
const rest = '2026-11-22'
const training = '2026-11-21'
const render = (component, props) => renderToStaticMarkup(createElement(component, props))
const list = (log, dayKey, filter) => render(TaskList, { data, dayKey, log, filter, update() {} })

test('今日卡只显示清单筛选与热量，不内嵌计时和完成率', () => {
  const html = render(TaskCard, { data, todayKey: rest, update() {}, setConfig() {} })
  for (const text of ['今日执行清单', '全部', '未完成', '运动热量', '添加动作']) assert.ok(html.includes(text), text)
  assert.doesNotMatch(html, /专注计时|今日完成率|今日已达标|<section[^>]*(col|row)-span/)
})

test('未完成隐藏完成项、空分组和休息日可选任务，月历默认保留所有控件', () => {
  const log = emptyLog()
  log.diet = { breakfast: true, lunch: true, dinner: true }
  const pending = list(log, rest, 'pending')
  assert.doesNotMatch(pending, /饮食控制|早餐|自重循环/)
  assert.match(pending, /快走/)
  const history = list(log, rest)
  assert.match(history, /休息日可选/)
  assert.match(history, /增加学习分钟/)
  assert.equal(history.match(/role="checkbox"/g).length, 6)
  assert.match(history, /已完成/)
  assert.equal(completionRate({ ...data, logs: { [rest]: log } }, rest), 3 / 5)
  log.workout.strengthDone = true
  assert.equal(completionRate({ ...data, logs: { [rest]: log } }, rest), 4 / 6)
})

test('必做全完成可回看，训练日仍需自重训练', () => {
  const log = emptyLog()
  log.diet = { breakfast: true, lunch: true, dinner: true }
  log.workout.walkDone = log.study.motorDone = true
  assert.match(list(log, rest, 'pending'), /查看全部/)
  assert.match(list(log, training, 'pending'), /自重循环/)
  assert.doesNotMatch(list(log, training, 'pending'), /查看全部/)
})

test('撤销只恢复指定勾选，保留之后的计时、运动、同组编辑，重复撤销不反转', async () => {
  const { setTaskChecked } = await vite.ssrLoadModule('/src/lib/taskChecklist.ts')
  for (const [task, group] of [['breakfast', 'diet'], ['walkDone', 'workout'], ['motorDone', 'study']]) {
    const original = emptyLog()
    const latest = setTaskChecked(original, task, true)
    assert.equal(latest[group][task], true)
    assert.equal(original[group][task], false)
    latest.diet.lunch = true
    latest.study.motorMinutes = 50
    latest.workout.strengthSets = 7
    latest.workout.walkMinutes = 40
    const restored = setTaskChecked(latest, task, false)
    assert.deepEqual(restored, { ...latest, [group]: { ...latest[group], [task]: false } })
    assert.equal(setTaskChecked(restored, task, false), restored)
  }
})
