import { useEffect, useState } from 'react'
import { ChevronDown, Scale } from 'lucide-react'
import type { ViewKey } from './types'
import { useStore } from './store'
import { useNow } from './lib/hooks'
import { toKey } from './lib/date'
import { getLog, isStrengthDay, taskCounts } from './lib/stats'
import Header from './components/Header'
import TaskCard from './components/TaskCard'
import WeightCard, { WeightEditor } from './components/WeightCard'
import InsightsCard from './components/InsightsCard'
import MetricCards from './components/MetricCards'
import MonthView from './components/MonthView'
import SyncView from './components/SyncView'
import FocusTimer from './components/FocusTimer'
import { ProgressBar } from './components/ui'

export default function App() {
  const store = useStore()
  const now = useNow()
  const [view, setView] = useState<ViewKey>('today')
  const [reviewOpen, setReviewOpen] = useState(false)
  const [weightDate, setWeightDate] = useState<string | null>(null)
  const [savedWeight, setSavedWeight] = useState('')
  useEffect(() => {
    if (!savedWeight) return
    const timeout = window.setTimeout(() => setSavedWeight(''), 2500)
    return () => window.clearTimeout(timeout)
  }, [savedWeight])
  const todayKey = toKey(now)
  const today = view === 'today'
  const { done, total } = taskCounts(store.data, todayKey)
  const weight = getLog(store.data, todayKey).weight
  const openWeight = () => {
    setSavedWeight('')
    setWeightDate(todayKey)
  }

  return (
    <div className="mx-auto max-w-[1360px] px-3 pt-3 md:px-6 md:pt-5 xl:px-8"
      style={{ paddingBottom: 'max(1.5rem, calc(env(safe-area-inset-bottom) + 1rem))' }}>
      <Header now={now} view={view} onView={setView} sync={store.sync} lastSync={store.lastSync}
        syncMsg={store.syncMsg} onRefresh={() => void store.refresh()} />
      <div className={today ? 'card mb-4 flex flex-wrap items-center gap-4 p-4 md:gap-6 md:p-5' : 'mb-4 empty:hidden'}>
        {today && (
          <div className="min-w-0 flex-[1_1_260px]">
            <div className="mb-2 flex items-baseline justify-between gap-2">
              <h2 className="num text-xl font-semibold tracking-tight md:text-2xl">
                {done === total ? '今日全部完成' : <>今天还剩 <span className="text-focusfg">{total - done}</span> 项</>}
              </h2>
              <span className="num text-sm font-medium text-sub">{Math.round(done / total * 100)}%</span>
            </div>
            <ProgressBar value={done / total} color={done === total ? 'var(--ok)' : 'var(--blue)'} />
            <p className="num mt-2 text-xs text-sub">已完成 {done}/{total} · {isStrengthDay(store.data.config, todayKey) ? '力量日 · 快走 + 自重训练' : '恢复日 · 快走'}</p>
          </div>
        )}
        <div className="flex min-w-0 flex-wrap items-center gap-2 max-sm:w-full max-sm:[&>button]:flex-1">
          <FocusTimer todayKey={todayKey} update={store.updateLog} hiddenWhenIdle={!today} />
          {today && (
            <button className="btn num" onClick={openWeight} aria-label={weight == null ? '记体重' : `编辑今日体重 ${weight.toFixed(1)} kg`}>
              <Scale size={17} />{weight == null ? '记体重' : `${weight.toFixed(1)} kg`}
            </button>
          )}
        </div>
      </div>
      {savedWeight && <div role="status" className="pointer-events-none fixed left-1/2 top-6 z-50 -translate-x-1/2 whitespace-nowrap rounded-full bg-ink px-5 py-3 text-sm text-surface shadow-pop">{savedWeight}</div>}
      {today && (
        <main className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
          <TaskCard key={todayKey} data={store.data} todayKey={todayKey} update={store.updateLog} setConfig={store.setConfig} />
          <button className="btn justify-between lg:hidden" aria-expanded={reviewOpen} aria-controls="review" onClick={() => setReviewOpen(!reviewOpen)}>
            今日回顾<ChevronDown size={18} className={reviewOpen ? 'rotate-180' : ''} />
          </button>
          <aside id="review" aria-label="今日回顾" className={`min-w-0 grid-cols-1 gap-4 lg:grid ${reviewOpen ? 'grid' : 'hidden'}`}>
            <WeightCard data={store.data} todayKey={todayKey} openModal={openWeight} />
            <InsightsCard data={store.data} todayKey={todayKey} />
            <div className="grid grid-cols-2 gap-3 md:grid-cols-4 lg:grid-cols-2"><MetricCards data={store.data} todayKey={todayKey} /></div>
          </aside>
        </main>
      )}
      {view === 'month' && <MonthView data={store.data} todayKey={todayKey} update={store.updateLog} />}
      {view === 'sync' && <SyncView store={store} />}
      {weightDate && <WeightEditor data={store.data} todayKey={weightDate} update={store.updateLog}
        onClose={() => setWeightDate(null)} onSaved={setSavedWeight} />}
    </div>
  )
}
