import * as React from "react"

import { login as apiLogin, register as apiRegister } from "@/api/auth"
import type { RegisterPayload } from "@/api/auth"
import { setOnSessionExpired } from "@/api/client"
import { getMeSummary } from "@/api/users"
import { clearToken, getToken, setToken } from "@/lib/token"
import type { UserSummaryResponse } from "@/types/api"

type AuthContextValue = {
  token: string | null
  user: UserSummaryResponse | null
  ready: boolean
  isAuthenticated: boolean
  login: (username: string, password: string) => Promise<void>
  register: (payload: RegisterPayload) => Promise<void>
  logout: () => void
  refreshUser: () => Promise<void>
}

const AuthContext = React.createContext<AuthContextValue | undefined>(undefined)

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setTokenState] = React.useState<string | null>(getToken)
  const [user, setUser] = React.useState<UserSummaryResponse | null>(null)
  const [ready, setReady] = React.useState(false)

  const logout = React.useCallback(() => {
    clearToken()
    setTokenState(null)
    setUser(null)
    setReady(true)
  }, [])

  const refreshUser = React.useCallback(async () => {
    if (!getToken()) {
      setUser(null)
      return
    }
    setUser(await getMeSummary())
  }, [])

  React.useEffect(() => {
    setOnSessionExpired(() => {
      clearToken()
      setTokenState(null)
      setUser(null)
      setReady(true)
    })
    return () => setOnSessionExpired(null)
  }, [])

  React.useEffect(() => {
    let active = true
    let retryTimer: ReturnType<typeof setTimeout> | undefined
    const storedToken = getToken()

    if (!storedToken) {
      setReady(true)
      return
    }

    const restoreUser = (attempt: number) => {
      getMeSummary()
        .then((summary) => {
          if (active) setUser(summary)
        })
        .catch(() => {
          // Keep a valid-looking session on transient network failures. The API
          // interceptor clears it when the server actually rejects the token.
          if (!active || !getToken() || attempt >= 2) return
          retryTimer = setTimeout(
            () => restoreUser(attempt + 1),
            1_000 * (attempt + 1)
          )
        })
        .finally(() => {
          if (active && attempt === 0) setReady(true)
        })
    }

    restoreUser(0)

    return () => {
      active = false
      if (retryTimer) clearTimeout(retryTimer)
    }
  }, [])

  const establishSession = React.useCallback(async (nextToken: string) => {
    setToken(nextToken)
    setTokenState(nextToken)
    try {
      setUser(await getMeSummary())
    } catch (error) {
      clearToken()
      setTokenState(null)
      setUser(null)
      throw error
    }
  }, [])

  const login = React.useCallback(
    async (username: string, password: string) => {
      const nextToken = await apiLogin({ username, password })
      await establishSession(nextToken)
    },
    [establishSession]
  )

  const register = React.useCallback(
    async (payload: RegisterPayload) => {
      const response = await apiRegister(payload)
      await establishSession(response.token)
    },
    [establishSession]
  )

  const value = React.useMemo(
    () => ({
      token,
      user,
      ready,
      isAuthenticated: Boolean(token),
      login,
      register,
      logout,
      refreshUser,
    }),
    [token, user, ready, login, register, logout, refreshUser]
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const context = React.useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used within AuthProvider")
  return context
}
