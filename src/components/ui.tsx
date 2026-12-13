import { useEffect, useRef, type ReactNode } from 'react'

export function Tag({ color, children }: { color: 'ok' | 'warn' | 'bad' | 'focus' | 'gray'; children: ReactNode }) {
  const m = {
    ok: 'bg-okbg text-okfg',
    warn: 'bg-warnbg text-warnfg',
    bad: 'bg-badbg text-badfg',
    focus: 'bg-focusbg text-focusfg',
    gray: 'bg-divider text-sub',
  }[color]
  return <span className={`num inline-block rounded-md px-2 py-1 text-xs font-medium leading-normal ${m}`}>{children}</span>
}

export function ProgressBar({ value, color = 'var(--ok)' }: { value: number; color?: string }) {
  return (
    <div role="progressbar" aria-label="任务完成率" aria-valuenow={Math.round(value * 100)} aria-valuemin={0} aria-valuemax={100} className="h-1.5 w-full overflow-hidden rounded-full bg-divider">
      <div
        className="h-full rounded-full transition-[width] duration-300"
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
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const element = dialog.current
    if (!open || !element) return
    element.showModal()
    return () => element.close()
  }, [open])
  if (!open) return null
  return (
    <dialog ref={dialog} onCancel={(event) => { event.preventDefault(); onClose() }}
      className="fixed inset-0 m-0 h-dvh max-h-none w-full max-w-none bg-transparent p-0 text-ink backdrop:bg-[var(--overlay)] open:flex open:items-end open:justify-center open:p-2 md:open:items-center md:open:p-4" onClick={onClose}
      role="dialog" aria-modal="true" aria-label={title}>
      <div
        className="card !bg-surface max-h-[calc(100dvh-1rem)] w-full max-w-md overflow-y-auto p-5 shadow-pop md:max-h-[calc(100dvh-2rem)]"
        style={{ paddingBottom: 'max(1.25rem, env(safe-area-inset-bottom))' }}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="mb-5 flex items-center justify-between gap-3">
          <h3 className="text-base font-semibold">{title}</h3>
          <button className="btn btn-sm" onClick={onClose}>关闭</button>
        </div>
        {children}
      </div>
    </dialog>
  )
}
