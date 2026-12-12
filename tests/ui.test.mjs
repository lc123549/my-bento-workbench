import assert from 'node:assert/strict'
import { after, test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createServer } from 'vite'

const vite = await createServer({
  configFile: false,
  appType: 'custom',
  esbuild: { jsx: 'automatic' },
  optimizeDeps: { noDiscovery: true, include: [] },
  server: { middlewareMode: true, hmr: false, watch: null },
})
after(() => vite.close())

const { TaskList } = await vite.ssrLoadModule('/src/components/TaskCard.tsx')
const { ProgressBar, Modal } = await vite.ssrLoadModule('/src/components/ui.tsx')
const { defaultData, emptyLog } = await vite.ssrLoadModule('/src/lib/stats.ts')
const render = (component, props) => renderToStaticMarkup(createElement(component, props))
const taskList = (log) => render(TaskList, {
  data: defaultData(), dayKey: '2026-12-06', log, update: () => {},
})

// A regression that removes the explicit checked state would make assistive
// technology unable to distinguish a completed task from a pending one.
test('任务勾选向辅助技术提供未完成和已完成两种状态', () => {
  const pending = taskList(emptyLog())
  assert.match(pending, /role="checkbox"[^>]*aria-checked="false"|aria-checked="false"[^>]*role="checkbox"/)
  const log = emptyLog()
  log.diet.breakfast = true
  const completed = taskList(log)
  assert.match(completed, /role="checkbox"[^>]*aria-checked="true"|aria-checked="true"[^>]*role="checkbox"/)
})

test('多个增减控件的名称包含任务上下文，避免无法区分', () => {
  const html = taskList(emptyLog())
  for (const name of ['减少快走分钟', '增加快走分钟', '减少自重组数', '增加自重组数', '减少学习分钟', '增加学习分钟']) {
    assert.ok(html.includes(`aria-label="${name}"`), `missing accessible control: ${name}`)
  }
})

test('完成率进度条提供可读取的百分比', () => {
  const html = render(ProgressBar, { value: 0.5 })
  assert.match(html, /role="progressbar"/)
  assert.match(html, /aria-valuenow="50"/)
  assert.match(html, /aria-valuemin="0"/)
  assert.match(html, /aria-valuemax="100"/)
})

test('弹窗提供对话框角色和标题，关闭时不输出对话框', () => {
  const props = { open: true, onClose: () => {}, title: '记录今日体重', children: '内容' }
  const html = render(Modal, props)
  assert.match(html, /role="dialog"/)
  assert.match(html, /aria-modal="true"/)
  assert.match(html, /aria-label="记录今日体重"/)
  assert.equal(render(Modal, { ...props, open: false }), '')
})
