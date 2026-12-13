import { Activity, CalendarDays, GitBranch, ListChecks, Moon, Sun } from 'lucide-react'
import type { SyncState, ViewKey } from '../types'
import { fmtTime, toKey, weekdayName } from '../lib/date'
import { useTheme } from '../lib/theme'

interface Props {
  now: Date
  view: ViewKey
  onView: (view: ViewKey) => void
  sync: SyncState
  lastSync: Date | null
  syncMsg: string
  onRefresh: () => void
}

const views = [
  { key: 'today', label: '今日看板', icon: ListChecks },
  { key: 'month', label: '月度热力图', icon: CalendarDays },
  { key: 'sync', label: '同步与配置', icon: GitBranch },
] as const

export default function Header({ now, view, onView, sync, lastSync, syncMsg, onRefresh }: Props) {
  const { theme, toggle } = useTheme()
  const status = {
    'no-token': { text: '本机记录', color: 'text-sub' },
    synced: { text: lastSync ? `已同步 ${fmtTime(lastSync)}` : '已同步', color: 'text-okfg' },
    syncing: { text: '同步中…', color: 'text-focusfg' },
    offline: { text: '待同步', color: 'text-warnfg' },
    error: { text: '同步出错', color: 'text-badfg' },
  }[sync]
  const themeLabel = theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'

  return (
    <header className="mb-4 flex flex-wrap items-center justify-between gap-y-3 lg:mb-6">
      <div className="flex items-center gap-2.5">
        <span className="on-solid grid h-10 w-10 place-items-center rounded-xl bg-accent">
          <Activity size={22} />
        </span>
        <div>
          <h1 className="font-semibold tracking-tight">个人工作台</h1>
          <time dateTime={toKey(now)} className="num block text-xs text-sub">
            {now.getMonth() + 1}月{now.getDate()}日 · {weekdayName(now)}
          </time>
        </div>
      </div>
      <nav aria-label="工作台导航" className="order-3 grid w-full grid-cols-3 rounded-2xl bg-canvas p-1 lg:order-none lg:w-[420px]">
        {views.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            onClick={() => onView(key)}
            aria-current={view === key ? 'page' : undefined}
            className="flex min-h-11 items-center justify-center gap-1.5 rounded-xl text-xs font-medium text-sub transition-colors hover:text-ink aria-[current=page]:bg-surface aria-[current=page]:text-focusfg aria-[current=page]:shadow-sm sm:text-sm"
          >
            <Icon size={16} className="hidden min-[360px]:block" />{label}
          </button>
        ))}
      </nav>
      <div className="flex items-center gap-2">
        <button
          onClick={sync === 'no-token' ? () => onView('sync') : onRefresh}
          disabled={sync === 'syncing'}
          title={sync === 'no-token' ? '配置同步' : syncMsg || '立即同步'}
          className={`num flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-xs ${status.color}`}
        >
          <span className="h-1.5 w-1.5 rounded-full bg-current" />{status.text}
        </button>
        <button onClick={toggle} aria-label={themeLabel} title={themeLabel} className="grid h-11 w-11 place-items-center rounded-full bg-surface text-sub hover:text-ink">
          {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
        </button>
      </div>
    </header>
  )
}
