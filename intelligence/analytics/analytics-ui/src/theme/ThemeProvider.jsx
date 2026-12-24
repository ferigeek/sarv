import { useEffect, useMemo, useState } from 'react'

import { THEME_STORAGE_KEY } from './themeTokens'
import { ThemeContext } from './ThemeContext'

const DARK_QUERY = '(prefers-color-scheme: dark)'
const VALID_MODES = new Set(['system', 'light', 'dark'])

function getSystemTheme() {
  if (typeof window === 'undefined' || !window.matchMedia) return 'light'
  return window.matchMedia(DARK_QUERY).matches ? 'dark' : 'light'
}

function getStoredMode() {
  try {
    const stored = window.localStorage.getItem(THEME_STORAGE_KEY)
    if (VALID_MODES.has(stored)) return stored
  } catch {
    // Storage can be unavailable in private or restricted contexts.
  }
  return 'system'
}

export function ThemeProvider({ children }) {
  const [mode, setMode] = useState(getStoredMode)
  const [systemTheme, setSystemTheme] = useState(getSystemTheme)

  useEffect(() => {
    const media = window.matchMedia(DARK_QUERY)
    const onChange = (event) => {
      setSystemTheme(event.matches ? 'dark' : 'light')
    }

    media.addEventListener('change', onChange)
    return () => media.removeEventListener('change', onChange)
  }, [])

  useEffect(() => {
    try {
      window.localStorage.setItem(THEME_STORAGE_KEY, mode)
    } catch {
      // Ignore storage failures; the in-memory selection still works.
    }
  }, [mode])

  const resolvedTheme = mode === 'system' ? systemTheme : mode

  useEffect(() => {
    document.documentElement.dataset.theme = resolvedTheme
    document.documentElement.style.colorScheme = resolvedTheme
  }, [resolvedTheme])

  const value = useMemo(
    () => ({ mode, resolvedTheme, setMode }),
    [mode, resolvedTheme],
  )

  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
}
