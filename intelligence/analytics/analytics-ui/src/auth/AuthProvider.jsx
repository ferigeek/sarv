import { useEffect, useState } from 'react'

import { login as loginRequest, me as meRequest, register as registerRequest } from '../api/auth'
import { setUnauthorizedHandler } from '../api/client'
import { AuthContext } from './AuthContext'
import { clearAuth, loadAuth, saveAuth } from './tokenStore'

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(loadAuth)
  const [status, setStatus] = useState(() =>
    loadAuth()?.token ? 'checking' : 'anonymous',
  )

  useEffect(() => {
    const stored = loadAuth()
    if (!stored?.token) {
      return undefined
    }

    let cancelled = false

    meRequest()
      .then((user) => {
        if (cancelled) return
        const next = { token: stored.token, user }
        saveAuth(next)
        setAuth(next)
        setStatus('authenticated')
      })
      .catch(() => {
        if (cancelled) return
        clearAuth()
        setAuth(null)
        setStatus('anonymous')
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(() => {
      clearAuth()
      setAuth(null)
      setStatus('anonymous')
    })
    return () => setUnauthorizedHandler(null)
  }, [])

  async function login(credentials) {
    const data = await loginRequest(credentials)
    const next = { token: data.access_token, user: data.user }
    saveAuth(next)
    setAuth(next)
    setStatus('authenticated')
    return data
  }

  async function register(credentials) {
    await registerRequest(credentials)
    return login(credentials)
  }

  function logout() {
    clearAuth()
    setAuth(null)
    setStatus('anonymous')
  }

  const value = {
    status,
    user: auth?.user ?? null,
    token: auth?.token ?? null,
    isAuthenticated: status === 'authenticated',
    login,
    register,
    logout,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
