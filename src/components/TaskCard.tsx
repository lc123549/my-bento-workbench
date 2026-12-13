import { useEffect, useState } from 'react'
import { Check, Flame, Minus, Plus, Trash2 } from 'lucide-react'
import type { AppData, CircuitMove, Config, DayLog } from '../types'
import { getLog, isStrengthDay } from '../lib/stats'
import { isTaskChecked, isTaskVisible, meals, setTaskChecked, type TaskFilter, type TaskId } from '../lib/taskChecklist'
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
    <div className="flex flex-wrap items-center gap-2 py-1">
      <button
        onClick={onToggle}
        role="checkbox"
        aria-checked={checked}
        aria-label={title}
        className="flex min-h-11 min-w-0 flex-[1_1_210px] items-center rounded-lg text-left leading-relaxed hover:bg-canvas"
      >
        <span className={`mx-[11px] flex h-[22px] w-[22px] shrink-0 items-center justify-center rounded-md border transition-colors ${
          checked ? 'border-ok bg-ok on-solid' : 'border-[var(--text-muted)] bg-surface text-transparent'
        }`}>
          <Check size={14} strokeWidth={2.5} aria-hidden="true" />
        </span>
        <span>
          <span className={`strike text-sm ${checked ? 'on' : 'font-medium'}`}>{title}</span>
          {checked && <span className="ml-2 whitespace-nowrap text-xs text-ok">已完成</span>}
          {hint && <span className="mt-0.5 block text-xs text-sub">{hint}</span>}
        </span>
      </button>
      {right && <div className="ml-auto">{right}</div>}
    </div>
  )
}

function Stepper({ value, step, unit, label, onChange, min = 0 }: { value: number; step: number; unit: string; label: string; onChange: (v: number) => void; min?: number }) {
  return (
    <div className="task-stepper">
      <button className="stepper-button min-h-11 min-w-11" onClick={() => onChange(Math.max(min, value - step))} aria-label={`减少${label}`}>
        <Minus size={14} />
      </button>
      <span className="num min-w-[42px] whitespace-nowrap text-center text-xs font-medium">
        {value}<span className="ml-0.5 text-sub">{unit}</span>
      </span>
      <button className="stepper-button min-h-11 min-w-11" onClick={() => onChange(value + step)} aria-label={`增加${label}`}>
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
      <button className="stepper-button min-h-11 min-w-11" onClick={() => onChange(Math.max(1, value - 5))} aria-label={`减少${label}次数`}>
        <Minus size={14} />
      </button>
      <input
        key={value}
        className="num h-11 w-11 bg-transparent text-center text-xs font-medium"
        inputMode="numeric"
        defaultValue={value}
        aria-label={`${label}次数`}
        onBlur={(e) => commit(e.currentTarget)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') e.currentTarget.blur()
        }}
      />
      <span className="-ml-1 text-xs text-sub">次</span>
      <button className="stepper-button min-h-11 min-w-11" onClick={() => onChange(Math.min(999, value + 5))} aria-label={`增加${label}次数`}>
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
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs text-sub">
        <span className="font-medium">动作配方（每组）</span>
        <span className="num inline-flex items-center gap-1">
          <Flame size={12} className="text-warnfg" />
          每组约 <b className="text-ink">{Math.round(perSet)}</b> kcal · {sets} 组 ≈ <b className="text-ink">{circuitKcal(config, sets, weight)}</b>
        </span>
      </div>
      <ul className="space-y-1.5">
        {moves.map((m) => (
          <li key={m.id} className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <span className="min-w-[72px] flex-1 text-sm font-medium [overflow-wrap:anywhere]">{m.name}</span>
            <RepsInput value={m.reps} label={m.name} onChange={(v) => patch(m.id, { reps: v })} />
            <span className="num w-[64px] text-right text-xs text-sub">≈ {Math.round(moveSetKcal(m.reps, m.kcalPerRep845, weight))} kcal</span>
            <button
              onClick={() => remove(m.id)}
              aria-label={`删除${m.name}`}
              className="flex h-11 w-11 items-center justify-center rounded-lg text-sub hover:bg-surface hover:text-badfg"
            >
              <Trash2 size={14} />
            </button>
          </li>
        ))}
      </ul>
      {moves.length === 0 && <p className="text-xs text-sub">还没有动作，添加一个吧。</p>}
      {adding ? (
        <div className="mt-2 flex flex-wrap items-end gap-2">
          <div className="min-w-[96px] flex-1">
            <label className="label">动作名</label>
            <input className="input min-h-11" value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="如：开合跳" />
          </div>
          <div className="w-[64px]">
            <label className="label">次数</label>
            <input className="input num min-h-11" inputMode="numeric" value={draft.reps} onChange={(e) => setDraft({ ...draft, reps: e.target.value })} />
          </div>
          <div className="w-[84px]">
            <label className="label">kcal/次</label>
            <input className="input num min-h-11" inputMode="decimal" value={draft.kcal} onChange={(e) => setDraft({ ...draft, kcal: e.target.value })} />
          </div>
          <button className="btn btn-primary min-h-11" disabled={!valid} onClick={add}>添加</button>
          <button className="btn min-h-11 !border-transparent" onClick={() => setAdding(false)}>取消</button>
          <p className="w-full text-[11px] text-sub">kcal/次 为 {84.5} kg 体重下的估算：轻量 0.2、中等 0.4、高强度 0.6 左右，会按当天体重自动折算。</p>
        </div>
      ) : (
        <button className="btn mt-2 min-h-11" onClick={() => setAdding(true)}>
          <Plus size={13} />
          添加动作
        </button>
      )}
    </div>
  )
}

const mealTitles = {
  breakfast: '早餐：酸奶燕麦蓝莓 + 香蕉',
  lunch: '午餐：正常进食（少油炸）',
  dinner: '晚餐：清淡土豆鸡蛋餐 / 半饭鸡腿',
}

interface TaskChange {
  task: TaskId
  title: string
  checked: boolean
}

/** 月历补录默认展示全部任务，不显示今日筛选和撤销。 */
export function TaskList({ data, dayKey, log, update, setConfig, filter = 'all', onShowAll, onChange }: {
  data: AppData
  dayKey: string
  log: DayLog
  update: (patch: LogPatch) => void
  setConfig?: (config: Partial<Config>) => void
  filter?: TaskFilter
  onShowAll?: () => void
  onChange?: (change: TaskChange) => void
}) {
  const strengthDay = isStrengthDay(data.config, dayKey)
  const weight = weightOn(data, dayKey)
  const visible = (task: TaskId) => isTaskVisible(log, task, filter, strengthDay)
  const visibleMeals = meals.filter(visible)
  const showWalk = visible('walkDone')
  const showStrength = visible('strengthDone')
  const showStudy = visible('motorDone')

  function rowProps(task: TaskId, title: string): RowProps {
    const checked = isTaskChecked(log, task)
    return {
      title, checked,
      onToggle() {
        update((latest) => setTaskChecked(latest, task, !checked))
        onChange?.({ task, title, checked: !checked })
      },
    }
  }

  if (!visibleMeals.length && !showWalk && !showStrength && !showStudy) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-canvas px-3 py-2 text-sm">
        <span role="status">今日必做任务已全部完成</span>
        <button className="btn min-h-11" onClick={onShowAll}>查看全部</button>
      </div>
    )
  }

  return (
    <div className="space-y-4">
      {visibleMeals.length > 0 && (
        <Group title="饮食控制">
          {visibleMeals.map((meal) => <Row key={meal} {...rowProps(meal, mealTitles[meal])} />)}
        </Group>
      )}
      {(showWalk || showStrength) && (
        <Group title="运动执行">
          {showWalk && (
            <Row
              {...rowProps('walkDone', '19:00 晚饭后快走 35-40 分钟')}
              hint={`约 ${walkKcal(log.workout.walkMinutes, weight)} kcal`}
              right={
                <Stepper label="快走分钟" value={log.workout.walkMinutes} step={5} unit="m"
                  onChange={(walkMinutes) => update((latest) => ({ ...latest, workout: { ...latest.workout, walkMinutes } }))}
                />
              }
            />
          )}
          {showStrength && (
            <Row
              {...rowProps('strengthDone', strengthDay ? '21:00 自重循环 5 组' : '21:00 自重循环（休息日可选）')}
              hint={`${log.workout.strengthSets} 组 ≈ ${circuitKcal(data.config, log.workout.strengthSets, weight)} kcal`}
              right={
                <Stepper label="自重组数" value={log.workout.strengthSets} step={1} unit="组"
                  onChange={(strengthSets) => update((latest) => ({ ...latest, workout: { ...latest.workout, strengthSets } }))}
                />
              }
            />
          )}
          {showStrength && setConfig && (
            <CircuitEditor config={data.config} weight={weight} sets={log.workout.strengthSets} setConfig={setConfig} />
          )}
        </Group>
      )}
      {showStudy && (
        <Group title="晚间学习">
          <Row
            {...rowProps('motorDone', '19:30 电机控制学习（目标 45 分钟）')}
            hint={`已记录 ${log.study.motorMinutes} 分钟`}
            right={
              <Stepper label="学习分钟" value={log.study.motorMinutes} step={5} unit="m"
                onChange={(motorMinutes) => update((latest) => ({ ...latest, study: { ...latest.study, motorMinutes } }))}
              />
            }
          />
        </Group>
      )}
    </div>
  )
}

export default function TaskCard({ data, todayKey, update, setConfig }: {
  data: AppData
  todayKey: string
  update: (key: string, patch: LogPatch) => void
  setConfig: (config: Partial<Config>) => void
}) {
  const [filter, setFilter] = useState<TaskFilter>('all')
  const [change, setChange] = useState<TaskChange | null>(null)
  const log = getLog(data, todayKey)
  const planned = plannedKcal(data, todayKey)
  const burned = burnedKcal(data, todayKey)
  const kcalRate = planned.total > 0 ? Math.min(1, burned.total / planned.total) : 0

  useEffect(() => setChange(null), [todayKey])
  useEffect(() => {
    if (!change) return
    const timeout = window.setTimeout(() => setChange(null), 6000)
    return () => window.clearTimeout(timeout)
  }, [change])

  function undo() {
    if (!change) return
    update(todayKey, (latest) => setTaskChecked(latest, change.task, !change.checked))
    setChange(null)
  }

  return (
    <section className="card flex flex-col gap-5 p-4 md:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-lg font-semibold tracking-tight">今日执行清单</h2>
        <div role="group" aria-label="任务筛选" className="flex rounded-xl bg-canvas p-1">
          {(['all', 'pending'] as const).map((option) => (
            <button key={option} aria-pressed={filter === option} onClick={() => setFilter(option)}
              className={`min-h-11 rounded-lg px-3 text-sm ${filter === option ? 'bg-surface font-medium text-ink' : 'text-sub'}`}>
              {option === 'all' ? '全部' : '未完成'}
            </button>
          ))}
        </div>
      </div>
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-1 text-xs text-sub">
          <span>运动热量 · 按 {burned.weight.toFixed(1)} kg 估算</span>
          <span className="num"><b className="text-sm font-semibold text-ink">{burned.total}</b> / {planned.total} kcal</span>
        </div>
        <div className="mt-1.5"><ProgressBar value={kcalRate} color="var(--ok)" /></div>
      </div>
      <TaskList data={data} dayKey={todayKey} log={log} update={(patch) => update(todayKey, patch)}
        setConfig={setConfig} filter={filter} onShowAll={() => setFilter('all')} onChange={setChange} />
      {change && isTaskChecked(log, change.task) === change.checked && (
        <div className="sticky bottom-4 z-10 flex items-center justify-between gap-2 rounded-xl bg-surface px-3 py-1 text-sm shadow-lg">
          <span role="status">{change.checked ? '已完成' : '已取消完成'}：{change.title}</span>
          <button className="btn min-h-11 shrink-0" onClick={undo}>撤销</button>
        </div>
      )}
    </section>
  )
}
