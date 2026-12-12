import { Bar, BarChart, Line, LineChart, ResponsiveContainer } from 'recharts'
import { Brain, Dumbbell, Flame, Footprints } from 'lucide-react'
import type { ReactNode } from 'react'
import type { AppData } from '../types'
import {
  allKeys,
  bestStreak,
  completionRate,
  currentStreak,
  getLog,
  motorMinutes,
  rangeKeys,
  strengthSetsDone,
  sumField,
  walkMinutesDone,
  weekKeysUntil,
} from '../lib/stats'

export function heatColor(rate: number, hasRecord: boolean): string {
  if (!hasRecord || rate <= 0) return 'var(--surface-subtle-hover)'
  if (rate < 0.5) return 'color-mix(in srgb, var(--ok) 28%, transparent)'
  if (rate < 0.8) return 'color-mix(in srgb, var(--ok) 58%, transparent)'
  return 'var(--ok)'
}

function MetricShell({
  icon,
  title,
  big,
  unit,
  tag,
  period = '近 7 天',
  children,
}: {
  icon: ReactNode
  title: string
  big: string | number
  unit: string
  tag: ReactNode
  period?: string
  children: ReactNode
}) {
  return (
    <section className="card flex flex-col gap-4 p-4 md:p-5 xl:col-span-3">
      <h2 className="flex items-center gap-2 text-[13px] font-medium text-sub">
        {icon}{title}
      </h2>
      <div className="num text-[34px] font-semibold leading-none tracking-tight">
        {big}<span className="ml-1.5 text-sm font-normal tracking-normal text-sub">{unit}</span>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-1 text-xs text-sub">
        <span>{period}</span>{tag}
      </div>
      <div className="h-9 min-w-0">{children}</div>
    </section>
  )
}

function MiniBar({ values, color }: { values: number[]; color: string }) {
  const d = values.map((v, i) => ({ i, v }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <BarChart data={d} margin={{ top: 2, right: 0, left: 0, bottom: 0 }}>
        <Bar dataKey="v" fill={color} radius={[3, 3, 0, 0]} isAnimationActive={false} />
      </BarChart>
    </ResponsiveContainer>
  )
}

function MiniLine({ values, color }: { values: number[]; color: string }) {
  const d = values.map((v, i) => ({ i, v }))
  return (
    <ResponsiveContainer width="100%" height="100%">
      <LineChart data={d} margin={{ top: 4, right: 4, left: 4, bottom: 4 }}>
        <Line type="monotone" dataKey="v" stroke={color} strokeWidth={2} dot={false} isAnimationActive={false} />
      </LineChart>
    </ResponsiveContainer>
  )
}

export default function MetricCards({ data, todayKey }: { data: AppData; todayKey: string }) {
  const all = allKeys(data)
  const last7 = rangeKeys(todayKey, 7)
  const week = weekKeysUntil(todayKey)
  const today = getLog(data, todayKey)

  const totalSets = sumField(data, all, strengthSetsDone)
  const weekSets = sumField(data, week, strengthSetsDone)
  const totalWalk = sumField(data, all, walkMinutesDone)
  const todayWalk = walkMinutesDone(today)
  const totalHours = sumField(data, all, motorMinutes) / 60
  const todayHours = motorMinutes(today) / 60

  const last14 = rangeKeys(todayKey, 14)

  return (
    <>
      <MetricShell
        icon={<Dumbbell size={16} />}
        title="自重训练"
        big={totalSets}
        unit="组"
        tag={<span className="num text-ok">本周 +{weekSets} 组</span>}
      >
        <MiniBar values={last7.map((k) => sumField(data, [k], strengthSetsDone))} color="var(--ok)" />
      </MetricShell>

      <MetricShell
        icon={<Footprints size={16} />}
        title="晚间快走"
        big={totalWalk}
        unit="min"
        tag={<span className="num text-ok">今日 +{todayWalk} min</span>}
      >
        <MiniLine values={last7.map((k) => sumField(data, [k], walkMinutesDone))} color="var(--ok)" />
      </MetricShell>

      <MetricShell
        icon={<Brain size={16} />}
        title="电机学习"
        big={totalHours.toFixed(1)}
        unit="h"
        tag={<span className="num text-focus">今日 +{todayHours.toFixed(1)} h</span>}
      >
        <MiniLine values={last7.map((k) => sumField(data, [k], motorMinutes) / 60)} color="var(--blue)" />
      </MetricShell>

      <MetricShell
        icon={<Flame size={16} />}
        title="全勤连击"
        big={currentStreak(data, todayKey)}
        unit="天"
        tag={<span className="num">最高 {bestStreak(data)} 天</span>}
        period="近 14 天"
      >
        <div className="flex h-full items-center gap-[3px]">
          {last14.map((k) => (
            <div
              key={k}
              title={k}
              className="aspect-square flex-1 rounded-[3px]"
              style={{ background: heatColor(completionRate(data, k), !!data.logs[k]) }}
            />
          ))}
        </div>
      </MetricShell>
    </>
  )
}
