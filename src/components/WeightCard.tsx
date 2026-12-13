import { useMemo, useState } from 'react'
import { Plus, Scale } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AppData } from '../types'
import { getLog, GOAL_LINE, latestWeight, weightChange, weightSeries } from '../lib/stats'
import { shortLabel } from '../lib/date'
import { Modal } from './ui'
import type { LogPatch } from '../store'

export default function WeightCard({
  data,
  todayKey,
  openModal,
}: {
  data: AppData
  todayKey: string
  openModal: () => void
}) {
  const current = latestWeight(data, todayKey)
  const { startWeight } = data.config
  const toGoal = +(current - GOAL_LINE).toFixed(1)
  const lost = +(startWeight - current).toFixed(1)
  const week = weightChange(data, todayKey, 7)
  const series = useMemo(
    () => weightSeries(data, todayKey, 30).map((p) => ({ ...p, label: shortLabel(p.date) })),
    [data, todayKey]
  )

  const recorded = getLog(data, todayKey).weight != null
  const weights = series.map((s) => s.weight)
  const lo = Math.floor(Math.min(GOAL_LINE, ...weights) - 1)
  const hi = Math.ceil(Math.max(startWeight, ...weights) + 0.5)

  return (
    <section className="card flex min-w-0 flex-col gap-5 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="panel-title">体重趋势</h2>
        <button className="btn btn-sm !border-transparent !bg-focusbg !text-focusfg hover:!brightness-95" onClick={openModal}>
          <Plus size={14} />{recorded ? '编辑今日体重' : '记录今日体重'}
        </button>
      </div>

      <div className="grid items-center gap-4 sm:grid-cols-[auto_minmax(0,1fr)] sm:gap-8">
        <div>
          <div className="mb-2 text-xs text-sub">{series.length ? '最近记录' : '起始体重'}</div>
          <button onClick={openModal} className="num flex items-baseline gap-1.5 rounded-md text-5xl font-semibold leading-none tracking-tight hover:text-focus" title="点击记录今日体重">
            {current.toFixed(1)}<span className="text-base font-normal tracking-normal text-sub">kg</span>
          </button>
          <p className="num mt-3 text-sm text-sub">
            {toGoal > 0 ? <>距目标 <span className="font-medium text-ink">&lt;80 kg</span> 还差 <span className="font-medium text-ink">{toGoal.toFixed(1)} kg</span></> : <span className="text-ok">已达成目标 &lt;80 kg</span>}
          </p>
        </div>

        <div className="grid grid-cols-2 gap-4 rounded-xl bg-canvas px-4 py-3">
          <div>
            <div className="text-xs text-sub">累计变化</div>
            <div className={`num mt-1 text-lg font-semibold ${lost >= 0 ? 'text-ok' : 'text-ink'}`}>
              {lost > 0 ? '−' : lost < 0 ? '+' : ''}{Math.abs(lost).toFixed(1)} <span className="text-xs font-normal text-sub">kg</span>
            </div>
          </div>
          <div>
            <div className="text-xs text-sub">近 7 天变化</div>
            <div className={`num mt-1 text-lg font-semibold ${week != null && week < 0 ? 'text-ok' : 'text-ink'}`}>
              {week == null ? '—' : `${week > 0 ? '+' : ''}${week.toFixed(1)}`} <span className="text-xs font-normal text-sub">kg</span>
            </div>
          </div>
        </div>
      </div>

      <div className="flex min-h-[240px] flex-1 flex-col">
        <div className="mb-3 flex items-center justify-between text-xs text-sub">
          <span>近 30 天</span>
          <span className="flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-full bg-ok" />体重 · kg</span>
        </div>
        <div className="relative min-h-[220px] min-w-0 flex-1">
          <div className="absolute inset-0">
            {series.length === 0 ? (
              <div className="flex h-full flex-col items-center justify-center gap-3 rounded-xl bg-canvas px-5 text-center">
                <Scale size={24} strokeWidth={1.5} className="text-sub" />
                <p className="text-sm font-medium">还没有体重记录</p>
                <p className="text-xs leading-relaxed text-sub">记录第一笔体重，开始查看变化趋势</p>
                <button className="mt-1 text-sm font-medium text-focus underline-offset-4 hover:underline" onClick={openModal}>记录今日体重</button>
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
                  <defs>
                    <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0%" stopColor="var(--ok)" stopOpacity={0.12} />
                      <stop offset="100%" stopColor="var(--ok)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid vertical={false} stroke="var(--divider)" />
                  <XAxis dataKey="label" tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} tickLine={false} axisLine={false} minTickGap={24} />
                  <YAxis domain={[lo, hi]} tick={{ fontSize: 12, fill: 'var(--text-secondary)' }} tickLine={false} axisLine={false} />
                  <Tooltip
                    formatter={(v: number) => [`${v.toFixed(1)} kg`, '体重']}
                    labelFormatter={(_, p) => p?.[0]?.payload?.date ?? ''}
                    contentStyle={{ borderRadius: 12, border: '1px solid var(--glass-border-subtle)', background: 'var(--glass-bg-elevated)', color: 'var(--text-primary)', fontSize: 12 }}
                  />
                  <ReferenceLine y={GOAL_LINE} stroke="var(--text-secondary)" strokeDasharray="4 4" label={{ value: '目标 80 kg', position: 'insideTopRight', fontSize: 12, fill: 'var(--text-secondary)' }} />
                  <Area type="monotone" dataKey="weight" stroke="var(--ok)" strokeWidth={2} fill="url(#wg)" dot={{ r: 2.5, fill: 'var(--ok)' }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
          </div>
        </div>
      </div>

    </section>
  )
}

export function WeightEditor({ data, todayKey, update, onClose, onSaved }: {
  data: AppData
  todayKey: string
  update: (key: string, patch: LogPatch) => void
  onClose: () => void
  onSaved: (message: string) => void
}) {
  const previous = getLog(data, todayKey).weight
  const current = previous ?? latestWeight(data, todayKey)
  const [val, setVal] = useState(String(current))
  const value = Number(val.trim().replace(',', '.'))
  const valid = /^\d+(?:[.,]\d+)?$/.test(val.trim()) && value >= 20 && value <= 300
  const nudge = (delta: number) => {
    setVal(Math.min(300, Math.max(20, (valid ? value : current) + delta)).toFixed(1))
  }
  const save = () => {
    if (!valid) return
    const weight = Number(value.toFixed(1))
    update(todayKey, (log) => ({ ...log, weight }))
    onSaved(`已保存 ${weight.toFixed(1)} kg`)
    onClose()
  }
  return (
    <Modal open onClose={onClose} title={previous == null ? '记录今日体重' : '编辑今日体重'}>
        <label htmlFor="today-weight" className="label">体重（kg），范围 20–300</label>
        <div className="flex items-center gap-2">
          <button className="btn !px-2 text-xs" onClick={() => nudge(-0.1)}>-0.1 kg</button>
          <input
            id="today-weight"
            className="input num text-center !text-lg font-semibold"
            inputMode="decimal"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            autoFocus
          />
          <button className="btn !px-2 text-xs" onClick={() => nudge(0.1)}>+0.1 kg</button>
        </div>
        {!valid && <p role="alert" className="mt-2 text-sm text-badfg">请输入 20–300 之间的数字</p>}
        <button className="btn btn-primary mt-5 w-full" disabled={!valid} onClick={save}>保存</button>
    </Modal>
  )
}
