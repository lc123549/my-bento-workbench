import { useCallback, useEffect, useRef, useState } from 'react'
import { Pause, Play, RotateCcw } from 'lucide-react'
import { toKey } from '../lib/date'
import { beep } from '../lib/hooks'
import {
  changeFocus, completedMinutes, focusKey, readFocus, remainingMs, withFocusLock,
  type FocusAction, type FocusSession, type UpdateLog,
} from '../lib/focusTimer'

interface FocusTimerProps {
  todayKey: string
  update: UpdateLog
  hiddenWhenIdle?: boolean
}

export default function FocusTimer({ todayKey, update, hiddenWhenIdle }: FocusTimerProps) {
  const [timer, setTimer] = useState<FocusSession | null>(null)
  const [now, setNow] = useState(Date.now)
  const [failed, setFailed] = useState(false)
  const latest = useRef({ todayKey, update })
  latest.current = { todayKey, update }

  const apply = useCallback((action: FocusAction, expected: FocusSession | null) => {
    void withFocusLock(() => {
      const timestamp = Date.now()
      const day = toKey(new Date(timestamp))
      let credited = false
      const next = changeFocus(localStorage, action, expected, day, timestamp, (key, patch) => {
        latest.current.update(key, patch)
        credited = true
      })
      setTimer(next)
      setNow(timestamp)
      setFailed(false)
      if (credited && action === 'finish') beep()
    }).catch(() => setFailed(true))
  }, [])

  const refresh = useCallback((opening: boolean) => {
    try {
      const saved = readFocus(localStorage)
      const timestamp = Date.now()
      setTimer(saved)
      setNow(timestamp)
      setFailed(false)
      if (saved && opening && saved.day !== toKey(new Date(timestamp))) {
        apply('recover', saved)
      } else if (saved?.status === 'running' && saved.end <= timestamp) {
        apply(opening ? 'recover' : 'finish', saved)
      }
    } catch {
      setFailed(true)
    }
  }, [apply])

  useEffect(() => {
    refresh(true)
    const onResume = () => refresh(false)
    const onVisibility = () => {
      if (document.visibilityState === 'visible') onResume()
    }
    const onStorage = (event: StorageEvent) => {
      if (event.key === focusKey || event.key === null) onResume()
    }
    window.addEventListener('storage', onStorage)
    window.addEventListener('focus', onResume)
    window.addEventListener('pageshow', onResume)
    document.addEventListener('visibilitychange', onVisibility)
    return () => {
      window.removeEventListener('storage', onStorage)
      window.removeEventListener('focus', onResume)
      window.removeEventListener('pageshow', onResume)
      document.removeEventListener('visibilitychange', onVisibility)
    }
  }, [refresh])

  useEffect(() => {
    if (failed || timer?.status !== 'running') return
    const interval = window.setInterval(() => {
      const timestamp = Date.now()
      setNow(timestamp)
      if (timestamp >= timer.end) {
        window.clearInterval(interval)
        apply('finish', timer)
      }
    }, 250)
    return () => window.clearInterval(interval)
  }, [timer, failed, apply])

  if (failed) {
    return <button type="button" className="btn btn-sm text-badfg" onClick={() => refresh(true)}>专注存储失败，重试</button>
  }
  if (!timer) {
    if (hiddenWhenIdle) return null
    return (
      <button type="button" className="btn btn-primary btn-sm" onClick={() => apply('start', null)}>
        <Play size={13} aria-hidden="true" />开始专注
      </button>
    )
  }

  const running = timer.status === 'running'
  const seconds = Math.ceil(remainingMs(timer, now) / 1000)
  const minutesText = String(Math.floor(seconds / 60)).padStart(2, '0')
  const secondsText = String(seconds % 60).padStart(2, '0')
  const bar = 'inline-flex min-w-0 max-w-full flex-wrap items-center gap-1 rounded-xl bg-focusbg p-1 text-xs text-focusfg'
  if (timer.status === 'pending') {
    return (
      <div role="group" aria-label="确认专注记录" className={bar}>
        <span className="px-1" role="status">{timer.day} · 专注 {completedMinutes(timer)} 分钟</span>
        <button type="button" disabled={!completedMinutes(timer)} className="btn btn-primary btn-sm" onClick={() => apply('confirm', timer)}>确认打卡</button>
        <button type="button" className="btn btn-sm" onClick={() => apply('reset', timer)}>放弃</button>
      </div>
    )
  }
  return (
    <div role="group" aria-label="专注计时" className={bar}>
      {timer.day !== todayKey && <span className="px-1">{timer.day} · {timer.minutes} 分钟，到时确认</span>}
      <span role="timer" className="num px-1 text-base font-semibold">{minutesText}:{secondsText}</span>
      <button type="button" className="btn btn-primary btn-sm !px-2" onClick={() => apply(running ? 'pause' : 'resume', timer)}>
        {running ? <Pause size={13} /> : <Play size={13} />}
        {running ? '暂停' : '继续'}
      </button>
      <button type="button" className="btn btn-sm !px-2" aria-label="增加5分钟" onClick={() => apply('extend', timer)}>+5m</button>
      <button type="button" className="btn btn-sm !px-2" onClick={() => apply('reset', timer)}>
        <RotateCcw size={13} aria-hidden="true" />重置
      </button>
    </div>
  )
}
