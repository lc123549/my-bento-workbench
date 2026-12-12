import { useState } from 'react'
import type { ViewKey } from './types'
import { useStore } from './store'
import { useNow } from './lib/hooks'
import { toKey } from './lib/date'
import Header from './components/Header'
import TaskCard from './components/TaskCard'
import WeightCard from './components/WeightCard'
import InsightsCard from './components/InsightsCard'
import MetricCards from './components/MetricCards'
import MonthView from './components/MonthView'
import SyncView from './components/SyncView'

export default function App() {
  const store = useStore()
  const now = useNow()
  const [view, setView] = useState<ViewKey>('today')
  const todayKey = toKey(now)

  return (
    <div
      className="mx-auto max-w-[1560px] px-3 pt-3 md:px-6 md:pt-4 xl:px-8"
      style={{ paddingBottom: 'max(1.5rem, calc(env(safe-area-inset-bottom) + 1rem))' }}
    >
      <Header
        now={now}
        view={view}
        onView={setView}
        config={store.data.config}
        sync={store.sync}
        lastSync={store.lastSync}
        syncMsg={store.syncMsg}
        onRefresh={() => void store.refresh()}
      />

      {view === 'today' && (
        <main className="grid grid-cols-1 items-stretch gap-4 md:grid-cols-2 xl:grid-cols-12 xl:gap-5">
          <TaskCard data={store.data} todayKey={todayKey} update={store.updateLog} setConfig={store.setConfig} />
          <WeightCard data={store.data} todayKey={todayKey} update={store.updateLog} />
          <InsightsCard data={store.data} todayKey={todayKey} />
          <MetricCards data={store.data} todayKey={todayKey} />
        </main>
      )}
      {view === 'month' && <MonthView data={store.data} todayKey={todayKey} update={store.updateLog} />}
      {view === 'sync' && <SyncView store={store} />}
    </div>
  )
}
