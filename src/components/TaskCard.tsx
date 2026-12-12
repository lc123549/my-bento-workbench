import { useEffect, useRef, useState } from 'react'
import { Check, Flame, Minus, Pause, Play, Plus, RotateCcw, Trash2 } from 'lucide-react'
import type { AppData, CircuitMove, Config, DayLog } from '../types'
import { completionRate, getLog, isStrengthDay } from '../lib/stats'
import { beep } from '../lib/hooks'
import { burnedKcal, circuitKcal, circuitList, circuitSetKcal, moveSetKcal, plannedKcal, walkKcal, weightOn } from '../lib/kcal'
import { ProgressBar } from './ui'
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
    <div className={`task-row ${right ? 'with-control' : ''}`}>
      <button
        onClick={onToggle}
        role="checkbox"
        aria-checked={checked}
        aria-label={title}
        className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg hover:bg-canvas"
      >
        <span className={`flex h-[22px] w-[22px] items-center justify-center rounded-md border transition-colors ${
          checked ? 'border-ok bg-ok on-solid' : 'border-[var(--text-muted)] bg-surface text-transparent'
        }`}>
          <Check size={14} strokeWidth={2.5} aria-hidden="true" />
        </span>
      </button>
      <button onClick={onToggle} tabIndex={-1} className="min-h-[36px] min-w-0 text-left leading-relaxed">
        <span className={`strike text-sm ${checked ? 'on' : 'font-medium'}`}>{title}</span>
        {hint && <div className="mt-0.5 text-xs leading-relaxed text-sub">{hint}</div>}
      </button>
      {right && <div className="col-start-2 mb-1 justify-self-start min-[480px]:col-start-auto min-[480px]:mb-0">{right}</div>}
    </div>
  )
}

function Stepper({ value, step, unit, label, onChange, min = 0 }: { value: number; step: number; unit: string; label: string; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="task-stepper">
      <button className="stepper-button" onClick={() => onChange(Math.max(min, value - step))} aria-label={`减少${label}`}>
        <Minus size={14} />
      </button>
      <span className="num min-w-[42px] whitespace-nowrap text-center text-xs font-medium">
        {value}<span className="ml-0.5 text-sub">{unit}</span>
      </span>
      <button className="stepper-button" onClick={() => onChange(value + step)} aria-label={`增加${label}`}>
        <Plus size={14} />
      </button>
    </div>
  )
}

function Group({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <h3 className="mb-1 text-xs font-medium text-sub">{title}</h3>
      {children}
    </div>
  )
}

/** 次数输入：可直接输入数字，也可 ±5 微调 */
function RepsInput({ value, label, onChange }: { value: number; label: string; onChange: (v: number) => void }) {
  const commit = (el: HTMLInputElement) => {
    const v = Math.round(Number(el.value))
    if (Number.isFinite(v) && v >= 1 && v <= 999) onChange(v)
    else el.value = String(value)
  }
  return (
    <div className="task-stepper">
      <button className="stepper-button" onClick={() => onChange(Math.max(1, value - 5))} aria-label={`减少${label}次数`}>
        <Minus size={14} />
      </button>
      <input
        key={value}
        className="num w-[40px] bg-transparent text-center text-xs font-medium outline-none"
        inputMode="numeric"
        defaultValue={value}
        aria-label={`${label}次数`}
        onBlur={(e) => commit(e.currentTarget)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
      <span className="-ml-1 text-xs text-sub">次</span>
      <button className="stepper-button" onClick={() => onChange(Math.min(999, value + 5))} aria-label={`增加${label}次数`}>
        <Plus size={14} />
      </button>
    </div>
  )
}

/** 自重循环的动作配方：改次数、删动作、加动作，并显示每组估算热量 */
function CircuitEditor({
  config,
  weight,
  sets,
  setConfig,
}: {
  config: Config
  weight: number
  sets: number
  setConfig: (c: Partial<Config>) => void
}) {
  const [adding, setAdding] = useState(false)
  const [draft, setDraft] = useState({ name: '', reps: '20', kcal: '0.3' })
  const moves = circuitList(config)
  const save = (circuit: Config['circuit']) => setConfig({ circuit })
  const patch = (id: string, p: Partial<CircuitMove>) => save({ ...config.circuit, [id]: { ...config.circuit[id], ...p } })
  const remove = (id: string) => {
    const next = { ...config.circuit }
    delete next[id]
    save(next)
  }
  const reps = Math.round(Number(draft.reps))
  const kcal = Number(draft.kcal)
  const valid = draft.name.trim() !== '' && reps >= 1 && reps <= 999 && kcal > 0 && kcal <= 5
  const add = () => {
    if (!valid) return
    const order = moves.reduce((m, x) => Math.max(m, x.order), 0) + 1
    const id = `c${Date.now().toString(36)}`
    save({ ...config.circuit, [id]: { name: draft.name.trim(), reps, kcalPerRep845: kcal, order } })
    setDraft({ name: '', reps: '20', kcal: '0.3' })
    setAdding(false)
  }
  const perSet = circuitSetKcal(config, weight)

  return (
    <div className="mb-1 ml-2 mt-1 rounded-xl bg-canvas p-3 min-[480px]:ml-11">
      <div className="mb-2 flex items-center justify-between gap-2 text-xs text-sub">
        <span className="font-medium">动作配方（每组）</span>
        <span className="num inline-flex items-center gap-1">
          <Flame size={12} className="text-warnfg" />
          每组约 <b className="text-ink">{Math.round(perSet)}</b> kcal · {sets} 组 ≈ <b className="text-ink">{circuitKcal(config, sets, weight)}</b>
        </span>
      </div>
      <ul className="space-y-1.5">
        {moves.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-[72px] flex-1 text-sm font-medium">{m.name}</span>
            <RepsInput value={m.reps} label={m.name} onChange={(v) => patch(m.id, { reps: v })} />
            <span className="num w-[64px] text-right text-xs text-sub">≈ {Math.round(moveSetKcal(m.reps, m.kcalPerRep845, weight))} kcal</span>
            <button
              onClick={() => remove(m.id)}
              aria-label={`删除${m.name}`}
              className="flex h-8 w-8 items-center justify-center rounded-lg text-sub hover:bg-surface hover:text-badfg"
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
        {moves.length === 0 && <li className="text-xs text-sub">还没有动作，添加一个吧。</li>}
      </ul>
      {adding ? (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div className="min-w-[96px] flex-1">
            <label className="label">动作名</label>
            <input className="input" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="如：开合跳" />
          </div>
          <div className="w-[64px]">
            <label className="label">次数</label>
            <input className="input num" inputMode="numeric" value={draft.reps} onChange={(e) => setDraft({ ...draft, reps: e.target.value })} />
          </div>
          <div className="w-[84px]">
            <label className="label">kcal/次</label>
            <input className="input num" inputMode="decimal" value={draft.kcal} onChange={(e) => setDraft({ ...draft, kcal: e.target.value })} />
          </div>
          <button className="btn btn-primary btn-sm" disabled={!valid} onClick={add}>添加</button>
          <button className="btn btn-sm !border-transparent" onClick={() => setAdding(false)}>取消</button>
          <p className="w-full text-[11px] text-sub">kcal/次 为 {84.5} kg 体重下的估算：轻量 0.2、中等 0.4、高强度 0.6 左右，会按当天体重自动折算。</p>
        </div>
      ) : (
        <button className="btn btn-sm mt-2" onClick={() => setAdding(true)}>
          <Plus size={13} />
          添加动作
        </button>
      )}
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
  setConfig,
}: {
  data: AppData
  dayKey: string
  log: DayLog
  update: (p: LogPatch) => void
  timer?: React.ReactNode
  /** 提供时显示动作配方编辑器（仅今日卡使用） */
  setConfig?: (c: Partial<Config>) => void
}) {
  const strengthDay = isStrengthDay(data.config, dayKey)
  const weight = weightOn(data, dayKey)
  const setDiet = (k: 'breakfast' | 'lunch' | 'dinner') =>
    update((l) => ({ ...l, diet: { ...l.diet, [k]: !l.diet[k] } }))

  return (
    <div className="space-y-4">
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
          hint={`约 ${walkKcal(log.workout.walkMinutes, weight)} kcal`}
          right={
            <Stepper
              label="快走分钟"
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
          hint={`${log.workout.strengthSets} 组 ≈ ${circuitKcal(data.config, log.workout.strengthSets, weight)} kcal`}
          right={
            <Stepper
              label="自重组数"
              value={log.workout.strengthSets}
              step={1}
              unit="组"
              onChange={(v) => update((l) => ({ ...l, workout: { ...l.workout, strengthSets: v } }))}
            />
          }
        />
        {setConfig && (
          <CircuitEditor config={data.config} weight={weight} sets={log.workout.strengthSets} setConfig={setConfig} />
        )}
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
                label="学习分钟"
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
    <div className="mt-2 flex flex-wrap items-center gap-3 rounded-xl bg-focusbg px-3 py-3">
      <div>
        <div className="mb-1 text-xs font-medium text-focusfg">专注计时</div>
        <span className="num text-[28px] font-semibold leading-none tracking-tight text-focusfg">{mm}:{ss}</span>
      </div>
      <div className="ml-auto flex gap-1.5">
        <button className="btn btn-primary btn-sm" onClick={toggle}>
          {running ? <Pause size={13} /> : <Play size={13} />}
          {running ? '暂停' : '开始'}
        </button>
        <button className="btn btn-sm !border-transparent" onClick={reset}>
          <RotateCcw size={13} />
          重置
        </button>
        <button className="btn btn-sm !border-transparent" onClick={add5}>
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
  setConfig,
}: {
  data: AppData
  todayKey: string
  update: (key: string, p: LogPatch) => void
  setConfig: (c: Partial<Config>) => void
}) {
  const log = getLog(data, todayKey)
  const rate = completionRate(data, todayKey)
  const pct = Math.round(rate * 100)
  const planned = plannedKcal(data, todayKey)
  const burned = burnedKcal(data, todayKey)
  const kcalRate = planned.total > 0 ? Math.min(1, burned.total / planned.total) : 0

  return (
    <section className="card flex flex-col gap-5 p-4 md:col-span-2 md:p-5 xl:col-span-5 xl:row-span-2">
      <div>
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold tracking-tight">今日执行清单</h2>
            <p className="mt-1 text-xs text-sub">饮食、运动与学习</p>
          </div>
          <div className="text-right">
            <span className={`num text-3xl font-semibold leading-none tracking-tight ${pct >= 70 ? 'text-ok' : 'text-ink'}`}>{pct}<span className="ml-0.5 text-base text-sub">%</span></span>
            <div className="mt-1 text-xs text-sub">{pct >= 70 ? '今日已达标' : '今日完成率'}</div>
          </div>
        </div>
        <ProgressBar value={rate} color={pct >= 70 ? 'var(--ok)' : 'var(--blue)'} />
        <div className="mt-3 flex items-baseline justify-between text-xs text-sub">
          <span>运动热量 · 按 {burned.weight.toFixed(1)} kg 估算</span>
          <span className="num">
            <b className="text-sm font-semibold text-ink">{burned.total}</b> / {planned.total} kcal
          </span>
        </div>
        <div className="mt-1.5">
          <ProgressBar value={kcalRate} color="var(--ok)" />
        </div>
      </div>
      <TaskList
        data={data}
        dayKey={todayKey}
        log={log}
        update={(p) => update(todayKey, p)}
        setConfig={setConfig}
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
