import { useEffect, useRef } from 'react'
import { Check, X } from 'lucide-react'
import type { AppData, DayLog } from '../types'
import { parseKey, shortLabel, weekdayName } from '../lib/date'
import { getLog, isStrengthDay, rangeKeys } from '../lib/stats'
import type { LogPatch } from '../store'

type CellState = 'done' | 'missed' | 'pending' | 'rest'

interface Item {
  id: string
  label: string
  isDone: (l: DayLog) => boolean
  toggle: LogPatch
}

const ITEMS: Item[] = [
  {
    id: 'breakfast',
    label: '早餐',
    isDone: (l) => l.diet.breakfast,
    toggle: (l) => ({ ...l, diet: { ...l.diet, breakfast: !l.diet.breakfast } }),
  },
  {
    id: 'lunch',
    label: '午餐',
    isDone: (l) => l.diet.lunch,
    toggle: (l) => ({ ...l, diet: { ...l.diet, lunch: !l.diet.lunch } }),
  },
  {
    id: 'dinner',
    label: '晚餐',
    isDone: (l) => l.diet.dinner,
    toggle: (l) => ({ ...l, diet: { ...l.diet, dinner: !l.diet.dinner } }),
  },
  {
    id: 'walk',
    label: '晚间快走',
    isDone: (l) => l.workout.walkDone,
    toggle: (l) => ({ ...l, workout: { ...l.workout, walkDone: !l.workout.walkDone } }),
  },
  {
    id: 'strength',
    label: '隔日自重',
    isDone: (l) => l.workout.strengthDone,
    toggle: (l) => ({ ...l, workout: { ...l.workout, strengthDone: !l.workout.strengthDone } }),
  },
  {
    id: 'motor',
    label: '电机学习',
    isDone: (l) => l.study.motorDone,
    toggle: (l) => ({ ...l, study: { ...l.study, motorDone: !l.study.motorDone } }),
  },
  {
    id: 'skincare',
    label: '睡前护肤',
    isDone: (l) => l.skincareDone,
    toggle: (l) => ({ ...l, skincareDone: !l.skincareDone }),
  },
]

function cellState(item: Item, log: DayLog, isTrainingDay: boolean, isToday: boolean): CellState {
  if (item.isDone(log)) return 'done'
  if (item.id === 'strength' && !isTrainingDay) return 'rest'
  return isToday ? 'pending' : 'missed'
}

function StateIcon({ state }: { state: CellState }) {
  if (state === 'done') {
    return (
      <span
        className="flex h-6 w-6 items-center justify-center rounded-full text-white"
        style={{ background: '#10B981' }}
      >
        <Check size={14} strokeWidth={3} />
      </span>
    )
  }
  if (state === 'missed') {
    return (
      <span
        className="flex h-6 w-6 items-center justify-center rounded-full"
        style={{ background: '#FEF2F2', color: '#EF4444' }}
      >
        <X size={14} strokeWidth={3} />
      </span>
    )
  }
  if (state === 'rest') {
    return (
      <span className="rounded-full bg-gray-100 px-2 py-0.5 text-[11px] font-medium text-gray-400">休</span>
    )
  }
  return <span className="block h-6 w-6 rounded-full border-2 border-dashed border-gray-300" />
}

const STATE_TEXT: Record<CellState, string> = {
  done: '已完成',
  missed: '未完成',
  pending: '待完成',
  rest: '休息日',
}

export default function ExecutionMatrixCard({
  data,
  todayKey,
  update,
}: {
  data: AppData
  todayKey: string
  update: (key: string, p: LogPatch) => void
}) {
  const keys = rangeKeys(todayKey, 14)
  const scrollRef = useRef<HTMLDivElement>(null)

  // 窄屏下默认滚动到最右侧，让「今日」列可见
  useEffect(() => {
    const el = scrollRef.current
    if (el) el.scrollLeft = el.scrollWidth
  }, [])

  const days = keys.map((key) => {
    const log = getLog(data, key)
    const isToday = key === todayKey
    const training = isStrengthDay(data.config, key)
    const states = ITEMS.map((it) => cellState(it, log, training, isToday))
    // 休息日且未打卡的自重不计入应做项
    const required = states.filter((s) => s !== 'rest')
    const missing = required.filter((s) => s !== 'done').length
    return { key, isToday, states, missing }
  })

  const stickyCell = 'sticky left-0 z-10 bg-white'

  return (
    <section className="card p-4 md:col-span-2 md:p-5 xl:col-span-12">
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="text-sm font-bold">近 14 天执行明细矩阵</h2>
        <span className="text-[11px] text-sub">点击单元格可补录 / 取消</span>
      </div>

      <div ref={scrollRef} className="overflow-x-auto scroll-smooth">
        <table className="w-full border-separate border-spacing-0 text-center">
          <thead>
            <tr>
              <th className={`${stickyCell} min-w-[84px] border-b border-divider px-2 pb-2 text-left text-[11px] font-medium text-sub`}>
                项目
              </th>
              {days.map((d) => (
                <th
                  key={d.key}
                  className={`min-w-[52px] border-b border-divider px-1 pb-2 align-bottom ${
                    d.isToday ? 'rounded-t-lg bg-focusbg' : ''
                  }`}
                >
                  <div className={`num text-xs font-semibold ${d.isToday ? 'text-focus' : 'text-ink'}`}>
                    {shortLabel(d.key)}
                  </div>
                  <div className={`text-[10px] font-normal ${d.isToday ? 'font-bold text-focus' : 'text-sub'}`}>
                    {d.isToday ? '今日' : weekdayName(parseKey(d.key))}
                  </div>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            <tr>
              <th className={`${stickyCell} border-b border-divider px-2 py-2 text-left text-xs font-bold`}>
                当日状态
              </th>
              {days.map((d) => (
                <td
                  key={d.key}
                  className={`border-b border-divider px-1 py-2 ${d.isToday ? 'bg-focusbg' : ''}`}
                >
                  {d.missing === 0 ? (
                    <span className="inline-block whitespace-nowrap rounded-md bg-okbg px-1.5 py-0.5 text-[11px] font-semibold text-emerald-700">
                      全勤
                    </span>
                  ) : (
                    <span className="inline-block whitespace-nowrap rounded-md bg-warnbg px-1.5 py-0.5 text-[11px] font-semibold text-amber-700">
                      缺 {d.missing} 项
                    </span>
                  )}
                </td>
              ))}
            </tr>
            {ITEMS.map((item, r) => (
              <tr key={item.id}>
                <th
                  className={`${stickyCell} whitespace-nowrap px-2 py-1.5 text-left text-xs font-medium ${
                    r < ITEMS.length - 1 ? 'border-b border-divider/60' : ''
                  }`}
                >
                  {item.label}
                </th>
                {days.map((d) => (
                  <td
                    key={d.key}
                    className={`px-1 py-1 ${r < ITEMS.length - 1 ? 'border-b border-divider/60' : ''} ${
                      d.isToday ? `bg-focusbg ${r === ITEMS.length - 1 ? 'rounded-b-lg' : ''}` : ''
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => update(d.key, item.toggle)}
                      aria-label={`${d.key} ${item.label}：${STATE_TEXT[d.states[r]]}，点击切换`}
                      className="mx-auto flex min-h-[36px] min-w-[44px] items-center justify-center rounded-lg transition hover:bg-black/5 active:scale-95 md:min-h-[32px]"
                    >
                      <StateIcon state={d.states[r]} />
                    </button>
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  )
}
