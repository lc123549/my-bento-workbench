const pad = (n: number) => String(n).padStart(2, '0')

/** 本地时区的 yyyy-MM-dd */
export function toKey(d: Date): string {
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

export function parseKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, (m || 1) - 1, d || 1)
}

export function addDays(d: Date, n: number): Date {
  const r = new Date(d.getFullYear(), d.getMonth(), d.getDate())
  r.setDate(r.getDate() + n)
  return r
}

/** a - b 的整天数（按本地日期，不受夏令时影响） */
export function diffDays(a: string, b: string): number {
  const da = parseKey(a)
  const db = parseKey(b)
  const ua = Date.UTC(da.getFullYear(), da.getMonth(), da.getDate())
  const ub = Date.UTC(db.getFullYear(), db.getMonth(), db.getDate())
  return Math.round((ua - ub) / 86400000)
}

/** 总是返回非负余数 */
export function mod(n: number, m: number): number {
  return ((n % m) + m) % m
}

export function fmtTime(d: Date): string {
  return `${pad(d.getHours())}:${pad(d.getMinutes())}`
}

const WEEK = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
export function weekdayName(d: Date): string {
  return WEEK[d.getDay()]
}

/** 本周一的日期 key */
export function weekStartKey(d: Date): string {
  const offset = mod(d.getDay() - 1, 7)
  return toKey(addDays(d, -offset))
}

export function shortLabel(key: string): string {
  const d = parseKey(key)
  return `${d.getMonth() + 1}/${d.getDate()}`
}
