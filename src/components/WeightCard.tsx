import { useMemo, useState } from 'react'
import { Plus } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import type { AppData } from '../types'
import { getLog, GOAL_LINE, latestWeight, weightChange, weightSeries } from '../lib/stats'
import { shortLabel } from '../lib/date'
import { Modal, Tag } from './ui'
import type { LogPatch } from '../store'

export default function WeightCard({
  data,
  todayKey,
  update,
}: {
  data: AppData
  todayKey: string
  update: (key: string, p: LogPatch) => void
}) {
  const [open, setOpen] = useState(false)
  const [val, setVal] = useState('')

  const current = latestWeight(data, todayKey)
  const { startWeight } = data.config
  const toGoal = +(current - GOAL_LINE).toFixed(1)
  const lost = +(startWeight - current).toFixed(1)
  const week = weightChange(data, todayKey, 7)

  const series = useMemo(
    () => weightSeries(data, todayKey, 30).map((p) => ({ ...p, label: shortLabel(p.date) })),
    [data, todayKey]
  )

  const openModal = () => {
    const today = getLog(data, todayKey).weight
    setVal(String(today ?? current))
    setOpen(true)
  }
  const nudge = (d: number) => {
    const n = parseFloat(val)
    setVal(((Number.isNaN(n) ? current : n) + d).toFixed(1))
  }
  const save = () => {
    const n = parseFloat(val)
    if (Number.isNaN(n) || n < 20 || n > 300) return
    update(todayKey, (l) => ({ ...l, weight: +n.toFixed(1) }))
    setOpen(false)
  }

  const weights = series.map((s) => s.weight)
  const lo = Math.floor(Math.min(GOAL_LINE, ...weights) - 1)
  const hi = Math.ceil(Math.max(startWeight, ...weights) + 0.5)

  return (
    <section className="card flex flex-col gap-3 p-4 xl:col-span-4">
      <div className="flex items-start justify-between">
        <div>
          <h2 className="text-sm font-bold">体重</h2>
          <button onClick={openModal} className="num mt-1 text-5xl font-bold leading-none tracking-tight hover:text-ok" title="点击记录今日体重">
            {current.toFixed(1)}
            <span className="ml-1 text-lg font-medium text-sub">kg</span>
          </button>
        </div>
        <button className="btn btn-sm" onClick={openModal}>
          <Plus size={14} />
          记录今日体重
        </button>
      </div>

      <div className="flex flex-wrap gap-1.5">
        <Tag color={toGoal > 0 ? 'warn' : 'ok'}>
          {toGoal > 0 ? `距目标 <80kg 还差 ${toGoal.toFixed(1)} kg` : '已达成目标 <80kg'}
        </Tag>
        <Tag color={lost >= 0 ? 'ok' : 'bad'}>
          累计已减 {lost >= 0 ? '-' : '+'}
          {Math.abs(lost).toFixed(1)} kg
        </Tag>
        <Tag color={week == null ? 'gray' : week <= 0 ? 'ok' : 'bad'}>
          近 7 天变化 {week == null ? '--' : `${week > 0 ? '+' : ''}${week.toFixed(1)} kg`}
        </Tag>
      </div>

      <div className="h-[200px] min-h-[160px] flex-1">
        {series.length === 0 ? (
          <div className="flex h-full items-center justify-center rounded-xl bg-divider text-xs text-sub">
            记录体重后这里会显示近 30 天趋势
          </div>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 8, left: -18, bottom: 0 }}>
              <defs>
                <linearGradient id="wg" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#10B981" stopOpacity={0.3} />
                  <stop offset="100%" stopColor="#10B981" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#F3F4F6" />
              <XAxis dataKey="label" tick={{ fontSize: 10, fill: '#6B7280' }} tickLine={false} axisLine={false} minTickGap={24} />
              <YAxis domain={[lo, hi]} tick={{ fontSize: 10, fill: '#6B7280' }} tickLine={false} axisLine={false} />
              <Tooltip
                formatter={(v: number) => [`${v.toFixed(1)} kg`, '体重']}
                labelFormatter={(_, p) => p?.[0]?.payload?.date ?? ''}
                contentStyle={{ borderRadius: 10, border: '1px solid #E5E7EB', fontSize: 12 }}
              />
              <ReferenceLine
                y={GOAL_LINE}
                stroke="#EF4444"
                strokeDasharray="4 4"
                label={{ value: '目标线', position: 'insideTopRight', fontSize: 10, fill: '#EF4444' }}
              />
              <Area type="monotone" dataKey="weight" stroke="#10B981" strokeWidth={2} fill="url(#wg)" dot={{ r: 2.5, fill: '#10B981' }} />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      <Modal open={open} onClose={() => setOpen(false)} title="记录今日体重">
        <div className="flex items-center gap-2">
          <button className="btn" onClick={() => nudge(-0.1)}>
            -0.1 kg
          </button>
          <input
            className="input num text-center text-lg font-bold"
            inputMode="decimal"
            value={val}
            onChange={(e) => setVal(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && save()}
            autoFocus
          />
          <button className="btn" onClick={() => nudge(0.1)}>
            +0.1 kg
          </button>
        </div>
        <button className="btn btn-primary mt-4 w-full" onClick={save}>
          保存
        </button>
      </Modal>
    </section>
  )
}
