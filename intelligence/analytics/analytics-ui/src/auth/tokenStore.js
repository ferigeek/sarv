const STORAGE_KEY = 'sarv_analytics_auth'

export function loadAuth() {
  if (typeof window === 'undefined') return null
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw)
    if (!parsed?.token) return null
    return parsed
  } catch {
    return null
  }
}

export function saveAuth(auth) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(auth))
  } catch {
    // Persistence is best-effort; the in-memory session still works.
  }
}

export function clearAuth() {
  try {
    window.localStorage.removeItem(STORAGE_KEY)
  } catch {
    // Ignore storage failures.
  }
}

export function getToken() {
  return loadAuth()?.token ?? null
}
