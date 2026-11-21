import type { ReactNode } from 'react'

export function Tag({ color, children }: { color: 'ok' | 'warn' | 'bad' | 'focus' | 'gray'; children: ReactNode }) {
  const m = {
    ok: 'bg-okbg text-emerald-700',
    warn: 'bg-warnbg text-amber-700',
    bad: 'bg-badbg text-red-700',
    focus: 'bg-focusbg text-blue-700',
    gray: 'bg-divider text-sub',
  }[color]
  return <span className={`num inline-block rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${m}`}>{children}</span>
}

export function ProgressBar({ value, color = '#10B981' }: { value: number; color?: string }) {
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-divider">
      <div
        className="h-full rounded-full transition-all duration-500"
        style={{ width: `${Math.round(value * 100)}%`, background: color }}
      />
    </div>
  )
}

export function Modal({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean
  onClose: () => void
  title: string
  children: ReactNode
}) {
  if (!open) return null
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/30 p-0 md:items-center md:p-4" onClick={onClose}>
      <div
        className="card w-full max-w-md rounded-b-none p-5 md:rounded-b-2xl"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-4 flex items-center justify-between">
          <h3 className="text-base font-bold">{title}</h3>
          <button className="btn btn-sm" onClick={onClose}>
            关闭
          </button>
        </div>
        {children}
      </div>
    </div>
  )
}
