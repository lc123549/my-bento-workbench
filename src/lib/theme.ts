import { useCallback, useEffect, useState } from 'react'

export type Theme = 'light' | 'dark'

const KEY = 'workbench-theme'
const META_COLOR: Record<Theme, string> = { light: '#DCE7F2', dark: '#0D1A2D' }

/** 主题是设备偏好：只存本机 localStorage，不进入 GitHub 同步的数据 */
function current(): Theme {
  if (typeof document === 'undefined') return 'light'
  return document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
}

function apply(theme: Theme) {
  document.documentElement.dataset.theme = theme
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', META_COLOR[theme])
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(current)

  useEffect(() => {
    apply(theme)
  }, [theme])

  const toggle = useCallback(() => {
    setTheme((t) => {
      const next: Theme = t === 'dark' ? 'light' : 'dark'
      try {
        localStorage.setItem(KEY, next)
      } catch {
        /* 隐私模式下无法保存，仅本次会话生效 */
      }
      return next
    })
  }, [])

  return { theme, toggle }
}
