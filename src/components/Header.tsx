import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { Activity, CalendarDays, GitBranch, LayoutGrid, Moon, Sun } from 'lucide-react'
import type { Config, SyncState, ViewKey } from '../types'
import { fmtTime, toKey, weekdayName } from '../lib/date'
import { isStrengthDay } from '../lib/stats'
import { useTheme } from '../lib/theme'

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
  { key: 'sync', label: '同步与配置', icon: GitBranch },
]

const SLIDE_MS = 420

/** 导航里滑动的指示块：切换时平移到目标按钮，移动过程中显示为绿色 */
function useSlidingIndicator(view: ViewKey) {
  const navRef = useRef<HTMLElement>(null)
  const btnRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const [box, setBox] = useState<{ left: number; width: number } | null>(null)
  const [moving, setMoving] = useState(false)
  const first = useRef(true)
  const timer = useRef<ReturnType<typeof setTimeout>>()

  const measure = () => {
    const el = btnRefs.current[view]
    if (el) setBox({ left: el.offsetLeft, width: el.offsetWidth })
  }

  useLayoutEffect(() => {
    measure()
    if (first.current) {
      first.current = false
      return
    }
    setMoving(true)
    clearTimeout(timer.current)
    timer.current = setTimeout(() => setMoving(false), SLIDE_MS)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  useEffect(() => {
    const onResize = () => measure()
    window.addEventListener('resize', onResize)
    const ro = typeof ResizeObserver !== 'undefined' && navRef.current ? new ResizeObserver(onResize) : null
    if (ro && navRef.current) ro.observe(navRef.current)
    return () => {
      window.removeEventListener('resize', onResize)
      ro?.disconnect()
      clearTimeout(timer.current)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view])

  return { navRef, btnRefs, box, moving }
}

export default function Header({ now, view, onView, config, sync, lastSync, syncMsg, onRefresh }: Props) {
  const key = toKey(now)
  const { theme, toggle } = useTheme()
  const strength = isStrengthDay(config, key)
  const { navRef, btnRefs, box, moving } = useSlidingIndicator(view)
  const status = {
    'no-token': { text: '未配置同步', dot: 'bg-[var(--text-muted)]', color: 'text-sub' },
    synced: { text: `已同步 ${lastSync ? fmtTime(lastSync) : ''}`, dot: 'bg-ok', color: 'text-ok' },
    syncing: { text: '同步中…', dot: 'bg-focus breathe', color: 'text-focus' },
    offline: { text: '待同步', dot: 'bg-warn', color: 'text-warnfg' },
    error: { text: '同步出错', dot: 'bg-bad', color: 'text-badfg' },
  }[sync]

  return (
    <header className="mb-5 md:mb-6">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-4 py-2 md:py-3">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent on-solid">
            <Activity size={19} strokeWidth={1.8} />
          </span>
          <div>
            <h1 className="text-base font-semibold tracking-tight">个人工作台</h1>
            <div className="text-[11px] font-medium tracking-[0.14em] text-sub">EMBEDDED LAB</div>
          </div>
        </div>

        <nav
          ref={navRef}
          aria-label="工作台导航"
          className="glass-pill relative order-3 flex w-full gap-1 rounded-full p-1 md:order-none md:w-auto"
        >
          {box && (
            <span
              aria-hidden
              className={`pointer-events-none absolute top-1 bottom-1 left-0 rounded-full shadow-card ${
                moving ? 'bg-ok' : 'bg-surface'
              }`}
              style={{
                width: box.width,
                transform: `translateX(${box.left}px)`,
                transition: `transform ${SLIDE_MS}ms cubic-bezier(0.34, 1.3, 0.5, 1), width ${SLIDE_MS}ms ease, background-color 200ms ease`,
              }}
            />
          )}
          {VIEWS.map((v) => {
            const Icon = v.icon
            const selected = view === v.key
            return (
              <button
                key={v.key}
                ref={(el) => {
                  btnRefs.current[v.key] = el
                }}
                onClick={() => onView(v.key)}
                aria-current={selected ? 'page' : undefined}
                className={`relative z-10 flex min-h-[42px] min-w-0 flex-1 items-center justify-center gap-1.5 whitespace-nowrap rounded-full px-2 text-xs font-medium transition-colors md:min-h-[36px] md:flex-none md:px-4 md:text-[13px] ${
                  selected ? (moving ? 'on-solid' : 'text-ink') : 'text-sub hover:text-ink'
                }`}
              >
                <Icon size={14} className="hidden min-[360px]:block" />
                {v.label}
              </button>
            )
          })}
        </nav>

        <div className="flex items-center gap-3 md:gap-5">
          <button
            onClick={onRefresh}
            title={syncMsg || '点击同步：拉取最新数据并推送本地改动'}
            className={`hidden min-h-[36px] items-center gap-1.5 rounded-lg px-1 text-xs font-medium hover:bg-canvas min-[480px]:inline-flex ${status.color}`}
          >
            <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
            {status.text}
          </button>
          <button
            onClick={toggle}
            aria-label={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
            title={theme === 'dark' ? '切换到浅色主题' : '切换到深色主题'}
            className="glass-pill inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-full text-sub transition-colors hover:text-ink md:h-9 md:w-9"
          >
            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
          </button>
          <div className="num text-right">
            <div className="text-2xl font-semibold leading-none tracking-tight">{fmtTime(now)}</div>
            <div className="mt-1 text-xs text-sub">{weekdayName(now)}</div>
          </div>
        </div>
      </div>

      <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1 border-t border-line pt-3 text-xs leading-relaxed text-sub">
        <span className="num">{key}</span>
        <span>{strength ? '今晚：快走 + 5组自重' : '今晚：快走恢复日'}</span>
        <button onClick={onRefresh} title={syncMsg || '点击立即同步'} className={`flex min-h-[32px] items-center gap-1.5 min-[480px]:hidden ${status.color}`}>
          <span className={`h-1.5 w-1.5 rounded-full ${status.dot}`} />
          {status.text}
        </button>
      </div>
    </header>
  )
}
