import { Activity, CalendarDays, FlaskConical, GitBranch, LayoutGrid } from 'lucide-react'
import type { Config, SyncState, ViewKey } from '../types'
import { fmtTime, toKey, weekdayName } from '../lib/date'
import { isStrengthDay, SKINCARE_INFO, skincareDay } from '../lib/stats'

interface Props {
  now: Date
  view: ViewKey
  onView: (v: ViewKey) => void
  config: Config
  sync: SyncState
  lastSync: Date | null
  syncMsg: string
  onRefresh: () => void
}

const VIEWS: { key: ViewKey; label: string; icon: typeof LayoutGrid }[] = [
  { key: 'today', label: '今日看板', icon: LayoutGrid },
  { key: 'month', label: '月度热力图', icon: CalendarDays },
  { key: 'sync', label: 'Git 同步与周期配置', icon: GitBranch },
]

export default function Header({ now, view, onView, config, sync, lastSync, syncMsg, onRefresh }: Props) {
  const key = toKey(now)
  const strength = isStrengthDay(config, key)
  const sk = SKINCARE_INFO[skincareDay(config, key)]

  const syncPill = {
    'no-token': { text: '未配置 Token', dot: 'bg-gray-400', box: 'bg-gray-100 text-sub' },
    synced: {
      text: `Git 已同步 (${lastSync ? fmtTime(lastSync) : '--:--'})`,
      dot: 'bg-ok',
      box: 'bg-okbg text-emerald-700',
    },
    syncing: { text: '同步中...', dot: 'bg-warn breathe', box: 'bg-warnbg text-amber-700' },
    offline: { text: 'Git 待同步', dot: 'bg-warn', box: 'bg-warnbg text-amber-700' },
    error: { text: '同步出错', dot: 'bg-bad', box: 'bg-badbg text-red-700' },
  }[sync]

  return (
    <header className="mb-3 md:mb-4">
      <div className="card flex flex-col gap-3 px-4 py-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-col gap-2 md:flex-row md:items-center md:gap-5">
          <div className="flex items-center gap-2">
            <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-ink text-white">
              <Activity size={16} />
            </span>
            <h1 className="text-[15px] font-bold tracking-wide">EMBEDDED LAB · 个人工作台</h1>
          </div>
          <nav className="flex gap-1 overflow-x-auto rounded-full bg-divider p-1">
            {VIEWS.map((v) => {
              const Icon = v.icon
              const on = view === v.key
              return (
                <button
                  key={v.key}
                  onClick={() => onView(v.key)}
                  className={`flex min-h-[40px] shrink-0 items-center gap-1.5 rounded-full px-3.5 text-[13px] font-medium transition md:min-h-[32px] ${
                    on ? 'bg-white text-ink shadow-card' : 'text-sub hover:text-ink'
                  }`}
                >
                  <Icon size={14} />
                  {v.label}
                </button>
              )
            })}
          </nav>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onRefresh}
            title={syncMsg || '点击立即同步：拉取最新数据并推送本地待同步改动'}
            className={`flex min-h-[36px] items-center gap-2 rounded-full px-3 text-xs font-medium ${syncPill.box}`}
          >
            <span className={`h-2 w-2 rounded-full ${syncPill.dot}`} />
            {syncPill.text}
          </button>
          <span className="flex min-h-[36px] items-center gap-2 rounded-full bg-focusbg px-3 text-xs font-medium text-blue-700">
            <span className="h-2 w-2 rounded-full bg-focus" />
            {strength ? '今晚：快走 + 5组自重' : '今晚：纯快走恢复日'}
          </span>
          <span className="flex min-h-[36px] items-center gap-2 rounded-full bg-warnbg px-3 text-xs font-medium text-amber-700">
            <FlaskConical size={13} />
            {sk.pill}
          </span>
          <div className="num ml-1 text-right leading-tight">
            <div className="text-xl font-bold">{fmtTime(now)}</div>
            <div className="text-[11px] text-sub">
              {key} {weekdayName(now)}
            </div>
          </div>
        </div>
      </div>
    </header>
  )
}
