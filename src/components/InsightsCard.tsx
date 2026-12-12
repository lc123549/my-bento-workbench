import { Brain, Dumbbell, TrendingDown, Utensils } from 'lucide-react'
import type { AppData } from '../types'
import {
  getLog,
  GOAL_LINE,
  latestWeight,
  lossRate14,
  monthKeysUntil,
  motorMinutes,
  rangeKeys,
  strengthSetsDone,
  studyStreak,
  sumField,
  walkMinutesDone,
  weekKeysUntil,
} from '../lib/stats'

export default function InsightsCard({ data, todayKey }: { data: AppData; todayKey: string }) {
  // 减重预测
  const rate = lossRate14(data, todayKey)
  const current = latestWeight(data, todayKey)
  let weightText: string
  let weightBig: string | null = null
  if (rate == null) {
    weightText = '体重记录不足两条，先记录几天再来看预测。'
  } else if (current < GOAL_LINE) {
    weightText = '当前体重已低于 80.0 kg，继续保持。'
  } else if (rate > 0.005) {
    const weeks = (current - GOAL_LINE) / rate / 7
    weightBig = weeks.toFixed(1)
    weightText = `近 14 天日均掉秤 ${(rate * 1000).toFixed(0)} g，预计还需 ${weeks.toFixed(1)} 周跌破 80.0 kg。`
  } else {
    weightText = '近两周体重平稳，注意午餐控油。'
  }

  // 运动出勤
  const week = weekKeysUntil(todayKey)
  const sets = sumField(data, week, strengthSetsDone)
  const walk = sumField(data, week, walkMinutesDone)

  // 电机学习
  const month = monthKeysUntil(todayKey)
  const hours = sumField(data, month, motorMinutes) / 60
  const streak = studyStreak(data, todayKey)

  // 饮食自律
  const last7 = rangeKeys(todayKey, 7)
  const full = last7.filter((k) => {
    const d = getLog(data, k).diet
    return d.breakfast && d.lunch && d.dinner
  }).length
  const dietPct = Math.round((full / 7) * 100)

  const items = [
    { icon: TrendingDown, tag: '减重趋势', big: weightBig, unit: '周', text: weightText, color: 'var(--ok)', bg: 'var(--emerald-soft)' },
    { icon: Dumbbell, tag: '运动出勤', big: String(sets), unit: '组', text: `本周自重训练 ${sets} 组，快走累计 ${walk} 分钟。`, color: 'var(--ok)', bg: 'var(--emerald-soft)' },
    { icon: Brain, tag: '电机学习', big: hours.toFixed(1), unit: 'h', text: `本月累计 ${hours.toFixed(1)} h，当前连续学习 ${streak} 天。`, color: 'var(--blue)', bg: 'var(--blue-soft)' },
    { icon: Utensils, tag: '饮食自律', big: String(dietPct), unit: '%', text: `近 7 天三餐全勤率 ${dietPct}%。`, color: 'var(--amber)', bg: 'var(--amber-soft)' },
  ]

  return (
    <section className="card flex flex-col gap-4 p-4 md:col-span-2 md:p-5 xl:col-span-7">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="panel-title">规律简报</h2>
        <p className="text-xs text-sub">根据你的实际记录整理</p>
      </div>
      <div className="grid flex-1 grid-cols-1 gap-3 sm:grid-cols-2">
        {items.map((it) => {
          const Icon = it.icon
          return (
            <div key={it.tag} className="flex flex-col gap-3 rounded-xl bg-canvas p-4">
              <div className="flex items-center gap-2.5 text-sm font-medium">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg" style={{ color: it.color, background: it.bg }}>
                  <Icon size={16} strokeWidth={1.8} />
                </span>
                {it.tag}
              </div>
              <div className="num text-3xl font-semibold leading-none tracking-tight">
                {it.big ?? '—'}
                {it.big && <span className="ml-1.5 text-sm font-normal tracking-normal text-sub">{it.unit}</span>}
              </div>
              <p className="num text-[13px] leading-6 text-sub">{it.text}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
