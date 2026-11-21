import { useEffect, useRef, useState } from 'react'
import { Check, Minus, Pause, Play, Plus, RotateCcw } from 'lucide-react'
import type { AppData, DayLog } from '../types'
import { completionRate, getLog, isStrengthDay, SKINCARE_INFO, skincareDay } from '../lib/stats'
import { beep } from '../lib/hooks'
import { ProgressBar, Tag } from './ui'
import type { LogPatch } from '../store'

interface RowProps {
  checked: boolean
  onToggle: () => void
  title: string
  hint?: string
  right?: React.ReactNode
}

function Row({ checked, onToggle, title, hint, right }: RowProps) {
  return (
    <div className="flex min-h-[44px] items-center gap-3 py-1">
      <button
        onClick={onToggle}
        aria-label={title}
        className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition ${
          checked ? 'border-ok bg-ok text-white' : 'border-gray-300 bg-white text-transparent hover:border-ok'
        }`}
      >
        <Check size={14} strokeWidth={3} />
      </button>
      <button onClick={onToggle} className="min-w-0 flex-1 text-left">
        <span className={`strike text-sm ${checked ? 'on' : ''}`}>{title}</span>
        {hint && <div className="text-[11px] text-sub">{hint}</div>}
      </button>
      {right}
    </div>
  )
}

function Stepper({ value, step, unit, onChange, min = 0 }: { value: number; step: number; unit: string; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="flex items-center gap-1">
      <button className="btn btn-sm !px-1.5" onClick={() => onChange(Math.max(min, value - step))} aria-label="减少">
        <Minus size={12} />
      </button>
      <span className="num w-14 text-center text-xs font-semibold">
        {value}
        {unit}
      </span>
      <button className="btn btn-sm !px-1.5" onClick={() => onChange(value + step)} aria-label="增加">
        <Plus size={12} />
      </button>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-t border-divider pt-2 first:border-t-0 first:pt-0">
      <div className="mb-0.5 text-[11px] font-semibold uppercase tracking-wider text-sub">{title}</div>
      {children}
    </div>
  )
}

/** 可复用的任务勾选列表（今日卡与历史补录共用） */
export function TaskList({
  data,
  dayKey,
  log,
  update,
  timer,
}: {
  data: AppData
  dayKey: string
  log: DayLog
  update: (p: LogPatch) => void
  timer?: React.ReactNode
}) {
  const strengthDay = isStrengthDay(data.config, dayKey)
  const sk = SKINCARE_INFO[skincareDay(data.config, dayKey)]
  const setDiet = (k: 'breakfast' | 'lunch' | 'dinner') =>
    update((l) => ({ ...l, diet: { ...l.diet, [k]: !l.diet[k] } }))

  return (
    <div className="space-y-2">
      <Group title="饮食控制">
        <Row checked={log.diet.breakfast} onToggle={() => setDiet('breakfast')} title="早餐：酸奶燕麦蓝莓 + 香蕉" />
        <Row checked={log.diet.lunch} onToggle={() => setDiet('lunch')} title="午餐：正常进食（少油炸）" />
        <Row checked={log.diet.dinner} onToggle={() => setDiet('dinner')} title="晚餐：清淡土豆鸡蛋餐 / 半饭鸡腿" />
      </Group>

      <Group title="运动执行">
        <Row
          checked={log.workout.walkDone}
          onToggle={() => update((l) => ({ ...l, workout: { ...l.workout, walkDone: !l.workout.walkDone } }))}
          title="19:00 晚饭后快走 35-40 分钟"
          right={
            <Stepper
              value={log.workout.walkMinutes}
              step={5}
              unit="m"
              onChange={(v) => update((l) => ({ ...l, workout: { ...l.workout, walkMinutes: v } }))}
            />
          }
        />
        <Row
          checked={log.workout.strengthDone}
          onToggle={() => update((l) => ({ ...l, workout: { ...l.workout, strengthDone: !l.workout.strengthDone } }))}
          title={strengthDay ? '21:00 自重循环 5 组' : '21:00 自重循环（休息日可选）'}
          hint="每组：68胯下拍掌 + 48侧提膝 + 24深蹲 + 20俯卧撑"
          right={
            <Stepper
              value={log.workout.strengthSets}
              step={1}
              unit="组"
              onChange={(v) => update((l) => ({ ...l, workout: { ...l.workout, strengthSets: v } }))}
            />
          }
        />
      </Group>

      <Group title="晚间学习">
        <Row
          checked={log.study.motorDone}
          onToggle={() => update((l) => ({ ...l, study: { ...l.study, motorDone: !l.study.motorDone } }))}
          title="19:30 电机控制学习（目标 45 分钟）"
          hint={`今日已记录 ${log.study.motorMinutes} 分钟`}
          right={
            timer ? undefined : (
              <Stepper
                value={log.study.motorMinutes}
                step={5}
                unit="m"
                onChange={(v) => update((l) => ({ ...l, study: { ...l.study, motorMinutes: v } }))}
              />
            )
          }
        />
        {timer}
      </Group>

      <Group title="睡前护肤">
        <Row
          checked={log.skincareDone}
          onToggle={() => update((l) => ({ ...l, skincareDone: !l.skincareDone }))}
          title="睡前鸡皮肤/毛孔印护理"
        />
        <div className="rounded-lg bg-warnbg px-3 py-2 text-xs leading-relaxed text-amber-800">{sk.tip}</div>
      </Group>
    </div>
  )
}

const TARGET = 45 * 60

/** 内嵌专注倒计时：用结束时间戳计算，切换标签页也不会走偏 */
function FocusTimer({ onFinish }: { onFinish: (minutes: number) => void }) {
  const [total, setTotal] = useState(TARGET)
  const [remain, setRemain] = useState(TARGET)
  const [running, setRunning] = useState(false)
  const endRef = useRef(0)
  const finishRef = useRef(onFinish)
  finishRef.current = onFinish

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => {
      const left = Math.max(0, Math.round((endRef.current - Date.now()) / 1000))
      setRemain(left)
      if (left <= 0) {
        window.clearInterval(id)
        setRunning(false)
        beep()
        finishRef.current(Math.round(total / 60))
        setTotal(TARGET)
        setRemain(TARGET)
      }
    }, 250)
    return () => window.clearInterval(id)
  }, [running, total])

  const toggle = () => {
    if (!running) endRef.current = Date.now() + remain * 1000
    setRunning((r) => !r)
  }
  const reset = () => {
    setRunning(false)
    setTotal(TARGET)
    setRemain(TARGET)
  }
  const add5 = () => {
    setTotal((t) => t + 300)
    setRemain((r) => r + 300)
    endRef.current += 300000
  }
  const mm = String(Math.floor(remain / 60)).padStart(2, '0')
  const ss = String(remain % 60).padStart(2, '0')

  return (
    <div className="mt-1 flex flex-wrap items-center gap-2 rounded-xl bg-focusbg px-3 py-2">
      <span className="num text-2xl font-bold text-focus">
        {mm}:{ss}
      </span>
      <div className="ml-auto flex gap-1.5">
        <button className="btn btn-sm !border-transparent !bg-focus !text-white" onClick={toggle}>
          {running ? <Pause size={13} /> : <Play size={13} />}
          {running ? '暂停' : '开始'}
        </button>
        <button className="btn btn-sm" onClick={reset}>
          <RotateCcw size={13} />
          重置
        </button>
        <button className="btn btn-sm" onClick={add5}>
          +5m
        </button>
      </div>
    </div>
  )
}

export default function TaskCard({
  data,
  todayKey,
  update,
}: {
  data: AppData
  todayKey: string
  update: (key: string, p: LogPatch) => void
}) {
  const log = getLog(data, todayKey)
  const rate = completionRate(data, todayKey)
  const pct = Math.round(rate * 100)

  return (
    <section className="card flex flex-col gap-3 p-4 xl:col-span-5">
      <div>
        <div className="mb-2 flex items-end justify-between">
          <h2 className="text-sm font-bold">今日执行清单</h2>
          <div className="flex items-baseline gap-2">
            <Tag color={pct >= 70 ? 'ok' : 'warn'}>{pct >= 70 ? '达标' : '待执行'}</Tag>
            <span className="num text-3xl font-bold leading-none">{pct}%</span>
          </div>
        </div>
        <ProgressBar value={rate} color={pct >= 70 ? '#10B981' : '#F59E0B'} />
      </div>
      <TaskList
        data={data}
        dayKey={todayKey}
        log={log}
        update={(p) => update(todayKey, p)}
        timer={
          <FocusTimer
            onFinish={(m) =>
              update(todayKey, (l) => ({
                ...l,
                study: { motorMinutes: l.study.motorMinutes + m, motorDone: true },
              }))
            }
          />
        }
      />
    </section>
  )
}
