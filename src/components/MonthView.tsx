import { useState } from 'react'
import { ChevronLeft, ChevronRight, Flame, Target, TrendingUp } from 'lucide-react'
import type { AppData } from '../types'
import { diffDays, mod, parseKey, toKey, weekdayName } from '../lib/date'
import { completionRate, getLog, isStrengthDay } from '../lib/stats'
import { burnedKcal } from '../lib/kcal'
import { Modal, Tag } from './ui'
import { TaskList } from './TaskCard'
import type { LogPatch } from '../store'

const HEAD = ['一', '二', '三', '四', '五', '六', '日']

/** 达标线与 stats.ts 的连击口径一致（完成率 >= 70%） */
const GOAL = 0.7

function ringColor(rate: number): string {
  if (rate >= GOAL) return 'var(--ok)'
  if (rate >= 0.4) return 'var(--blue)'
  return 'var(--amber)'
}

/** 单日环形进度：环填充 = 完成率；全部完成时整圈实心 */
function DayRing({ day, rate, record }: { day: number; rate: number; record: boolean }) {
  const size = 'h-10 w-10 md:h-11 md:w-11'
  if (!record) {
    return (
      <span
        className={`flex ${size} items-center justify-center rounded-full border border-dashed text-sm text-sub`}
        style={{ borderColor: 'var(--divider)', opacity: 0.85 }}
      >
        {day}
      </span>
    )
  }
  const color = ringColor(rate)
  const full = rate >= 0.999
  return (
    <span
      className={`flex ${size} items-center justify-center rounded-full`}
      style={{ background: `conic-gradient(from 0deg, ${color} ${Math.round(rate * 360)}deg, var(--divider) 0)` }}
    >
      <span
        className="flex h-[30px] w-[30px] items-center justify-center rounded-full text-sm font-semibold md:h-[34px] md:w-[34px]"
        style={full ? { background: color, color: 'var(--on-solid)' } : { background: 'var(--glass-bg-elevated)' }}
      >
        {day}
      </span>
    </span>
  )
}

function Stat({ icon, label, value, unit }: { icon: React.ReactNode; label: string; value: string | number; unit: string }) {
  return (
    <div className="rounded-xl bg-canvas px-3 py-2.5 md:px-4">
      <div className="flex items-center gap-1.5 text-xs text-sub">
        {icon}
        {label}
      </div>
      <div className="num mt-1 text-xl font-semibold leading-none tracking-tight md:text-2xl">
        {value}
        <span className="ml-1 text-xs font-normal text-sub">{unit}</span>
      </div>
    </div>
  )
}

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
  const monthKeys = Array.from({ length: daysInMonth }, (_, i) => toKey(new Date(cursor.y, cursor.m, i + 1)))
  const cells: (string | null)[] = [...Array(lead).fill(null), ...monthKeys]
  while (cells.length % 7) cells.push(null)

  const move = (d: number) => {
    const n = new Date(cursor.y, cursor.m + d, 1)
    setCursor({ y: n.getFullYear(), m: n.getMonth() })
  }

  const recorded = monthKeys.filter((k) => data.logs[k])
  const avg = recorded.length ? recorded.reduce((s, k) => s + completionRate(data, k), 0) / recorded.length : 0
  const hit = recorded.filter((k) => completionRate(data, k) >= GOAL).length
  const kcal = recorded.reduce((s, k) => s + burnedKcal(data, k).total, 0)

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
          <button className="btn btn-sm" onClick={() => setCursor({ y: t.getFullYear(), m: t.getMonth() })}>
            本月
          </button>
          <button className="btn btn-sm" onClick={() => move(1)} aria-label="下个月">
            <ChevronRight size={14} />
          </button>
        </div>
      </div>

      <div className="mb-5 grid grid-cols-3 gap-2 md:gap-3">
        <Stat icon={<TrendingUp size={13} />} label="平均完成率" value={Math.round(avg * 100)} unit="%" />
        <Stat icon={<Target size={13} />} label="达标天数" value={`${hit}/${recorded.length}`} unit="天" />
        <Stat icon={<Flame size={13} />} label="运动消耗" value={kcal} unit="kcal" />
      </div>

      <div className="grid grid-cols-7 gap-y-1.5 md:gap-y-2">
        {HEAD.map((h) => (
          <div key={h} className="pb-1 text-center text-xs text-sub">
            {h}
          </div>
        ))}
        {cells.map((k, i) => {
          if (!k) return <div key={`e${i}`} />
          const record = !!data.logs[k]
          const rate = completionRate(data, k)
          const pct = Math.round(rate * 100)
          const burned = record ? burnedKcal(data, k).total : 0
          const isToday = k === todayKey
          const future = diffDays(k, todayKey) > 0
          return (
            <button
              key={k}
              onClick={() => setSel(k)}
              title={record ? `${k} 完成率 ${pct}%${burned ? ` · ${burned} kcal` : ''}` : `${k} 未记录`}
              aria-label={record ? `${k} 完成率 ${pct}%` : `${k} 未记录`}
              className={`mx-auto flex w-full max-w-[64px] flex-col items-center gap-0.5 rounded-2xl py-1.5 transition hover:bg-canvas ${
                isToday ? 'bg-focusbg ring-1 ring-focus' : ''
              } ${future ? 'opacity-60' : ''}`}
            >
              <DayRing day={parseKey(k).getDate()} rate={rate} record={record} />
              <span className="num h-3 text-[10px] leading-3 text-sub">{burned > 0 ? burned : ''}</span>
            </button>
          )
        })}
      </div>

      <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-sub">
        <span className="flex items-center gap-2">
          完成率
          <span
            className="h-2 w-24 rounded-full"
            style={{ background: 'linear-gradient(90deg, var(--amber), var(--blue) 55%, var(--ok))' }}
          />
          <span className="num">低 → 达标 70%+</span>
        </span>
        <span className="flex items-center gap-1.5">
          <span className="h-3 w-3 rounded-full border border-dashed" style={{ borderColor: 'var(--text-muted)' }} />
          未记录
        </span>
        <span className="num">日期下方数字 = 当日运动消耗 kcal</span>
      </div>

      <Modal open={!!sel} onClose={() => setSel(null)} title={sel ? `${sel} ${weekdayName(parseKey(sel))} 补录` : ''}>
        {sel && selLog && (
          <div className="max-h-[70vh] space-y-3 overflow-y-auto">
            <div className="flex flex-wrap gap-1.5">
              <Tag color="focus">{isStrengthDay(data.config, sel) ? '力量日' : '恢复日'}</Tag>
              <Tag color="ok">完成率 {Math.round(completionRate(data, sel) * 100)}%</Tag>
              <Tag color="warn">消耗 {burnedKcal(data, sel).total} kcal</Tag>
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
