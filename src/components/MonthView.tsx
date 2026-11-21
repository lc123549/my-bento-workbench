import { useState } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import type { AppData } from '../types'
import { diffDays, mod, parseKey, toKey, weekdayName } from '../lib/date'
import { completionRate, getLog, isStrengthDay, skincareDay } from '../lib/stats'
import { heatColor } from './MetricCards'
import { Modal, Tag } from './ui'
import { TaskList } from './TaskCard'
import type { LogPatch } from '../store'

const HEAD = ['一', '二', '三', '四', '五', '六', '日']

export default function MonthView({
  data,
  todayKey,
  update,
}: {
  data: AppData
  todayKey: string
  update: (key: string, p: LogPatch) => void
}) {
  const t = parseKey(todayKey)
  const [cursor, setCursor] = useState({ y: t.getFullYear(), m: t.getMonth() })
  const [sel, setSel] = useState<string | null>(null)

  const first = new Date(cursor.y, cursor.m, 1)
  const daysInMonth = new Date(cursor.y, cursor.m + 1, 0).getDate()
  const lead = mod(first.getDay() - 1, 7)
  const cells: (string | null)[] = [
    ...Array(lead).fill(null),
    ...Array.from({ length: daysInMonth }, (_, i) => toKey(new Date(cursor.y, cursor.m, i + 1))),
  ]
  while (cells.length % 7) cells.push(null)

  const move = (d: number) => {
    const n = new Date(cursor.y, cursor.m + d, 1)
    setCursor({ y: n.getFullYear(), m: n.getMonth() })
  }

  const selLog = sel ? getLog(data, sel) : null

  return (
    <section className="card p-4 md:p-6">
      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-base font-bold">
          {cursor.y} 年 {cursor.m + 1} 月
        </h2>
        <div className="flex gap-1.5">
          <button className="btn btn-sm" onClick={() => move(-1)} aria-label="上个月">
            <ChevronLeft size={14} />
          </button>
          <button
            className="btn btn-sm"
            onClick={() => setCursor({ y: t.getFullYear(), m: t.getMonth() })}
          >
            本月
          </button>
          <button className="btn btn-sm" onClick={() => move(1)} aria-label="下个月">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="grid grid-cols-7 gap-1.5 md:gap-2">
        {HEAD.map((h) => (
          <div key={h} className="pb-1 text-center text-xs text-sub">
            {h}
          </div>
        ))}
        {cells.map((k, i) =>
          k ? (
            <button
              key={k}
              onClick={() => setSel(k)}
              className={`num flex aspect-square flex-col items-center justify-center rounded-xl text-sm font-semibold transition hover:ring-2 hover:ring-focus/40 ${
                k === todayKey ? 'ring-2 ring-ink' : ''
              }`}
              style={{
                background: heatColor(completionRate(data, k), !!data.logs[k]),
                color: completionRate(data, k) >= 0.5 && data.logs[k] ? '#fff' : '#111827',
              }}
            >
              {parseKey(k).getDate()}
              {data.logs[k] && (
                <span className="text-[10px] font-normal opacity-80">
                  {Math.round(completionRate(data, k) * 100)}%
                </span>
              )}
            </button>
          ) : (
            <div key={`e${i}`} />
          )
        )}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-sub">
        完成率：
        {[
          ['#F3F4F6', '0%'],
          ['#BBF7D0', '1-49%'],
          ['#4ADE80', '50-79%'],
          ['#16A34A', '80-100%'],
        ].map(([c, l]) => (
          <span key={l} className="flex items-center gap-1">
            <span className="h-3 w-3 rounded-sm" style={{ background: c }} />
            {l}
          </span>
        ))}
      </div>

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel} ${weekdayName(parseKey(sel))} 补录` : ''}>
        {sel && selLog && (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto">
            <div className="flex flex-wrap gap-1.5">
              <Tag color="focus">{isStrengthDay(data.config, sel) ? '力量日' : '恢复日'}</Tag>
              <Tag color="warn">护肤 D{skincareDay(data.config, sel)}</Tag>
              <Tag color="ok">完成率 {Math.round(completionRate(data, sel) * 100)}%</Tag>
              {diffDays(sel, todayKey) > 0 && <Tag color="gray">未来日期</Tag>}
            </div>
            <div>
              <label className="label">当日体重 (kg)</label>
              <input
                className="input num"
                inputMode="decimal"
                placeholder="未记录"
                defaultValue={selLog.weight ?? ''}
                key={sel}
                onBlur={(e) => {
                  const v = parseFloat(e.target.value)
                  update(sel, (l) => ({ ...l, weight: Number.isNaN(v) ? undefined : +v.toFixed(1) }))
                }}
              />
            </div>
            <TaskList data={data} dayKey={sel} log={selLog} update={(p) => update(sel, p)} />
          </div>
        )}
      </Modal>
    </section>
  )
}
