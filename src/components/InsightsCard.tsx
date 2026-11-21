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
import { Tag } from './ui'

export default function InsightsCard({ data, todayKey }: { data: AppData; todayKey: string }) {
  // 减重预测
  const rate = lossRate14(data, todayKey)
  const current = latestWeight(data, todayKey)
  let weightText: string
  let weightTag: 'ok' | 'warn' | 'gray' = 'gray'
  if (rate == null) {
    weightText = '体重记录不足两条，先记录几天再来看预测。'
  } else if (current < GOAL_LINE) {
    weightText = '当前体重已低于 80.0 kg，继续保持。'
    weightTag = 'ok'
  } else if (rate > 0.005) {
    const weeks = (current - GOAL_LINE) / rate / 7
    weightText = `近 14 天日均掉秤 ${(rate * 1000).toFixed(0)} g，预计还需 ${weeks.toFixed(1)} 周跌破 80.0 kg。`
    weightTag = 'ok'
  } else {
    weightText = '近两周体重平稳，注意午餐控油。'
    weightTag = 'warn'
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
    { icon: TrendingDown, tag: '减重预测', color: 'ok' as const, text: weightText, c: weightTag },
    {
      icon: Dumbbell,
      tag: '运动出勤',
      color: 'focus' as const,
      text: `本周自重训练 ${sets} 组，快走累计 ${walk} 分钟。`,
      c: 'focus' as const,
    },
    {
      icon: Brain,
      tag: '电机学习',
      color: 'focus' as const,
      text: `本月累计 ${hours.toFixed(1)} h，当前连续学习 ${streak} 天。`,
      c: 'focus' as const,
    },
    {
      icon: Utensils,
      tag: '饮食自律',
      color: dietPct >= 70 ? ('ok' as const) : ('warn' as const),
      text: `近 7 天三餐全勤率 ${dietPct}%。`,
      c: dietPct >= 70 ? ('ok' as const) : ('warn' as const),
    },
  ]

  return (
    <section className="card flex flex-col gap-3 p-4 xl:col-span-3">
      <h2 className="text-sm font-bold">自动规律简报</h2>
      <div className="flex flex-col gap-3">
        {items.map((it) => {
          const Icon = it.icon
          return (
            <div key={it.tag} className="rounded-xl border border-divider p-3">
              <div className="mb-1.5 flex items-center gap-1.5">
                <Icon size={14} className="text-sub" />
                <Tag color={it.c}>{it.tag}</Tag>
              </div>
              <p className="num text-[13px] leading-relaxed text-ink">{it.text}</p>
            </div>
          )
        })}
      </div>
    </section>
  )
}
