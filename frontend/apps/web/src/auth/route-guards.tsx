import { Outlet, useLocation, Navigate } from "react-router"

import { useAuth } from "@/auth/auth-context"
import { LoadingState } from "@/components/feedback"

export function RequireAuth() {
  const { isAuthenticated, ready } = useAuth()
  const location = useLocation()

  if (!ready) return <LoadingState label="Opening Sarv" />

  if (!isAuthenticated) {
    return (
      <Navigate
        to="/login"
        replace
        state={{
          from: `${location.pathname}${location.search}${location.hash}`,
        }}
      />
    )
  }

  return <Outlet />
}

export function GuestOnly() {
  const { isAuthenticated, ready } = useAuth()
  if (!ready) return <LoadingState label="Opening Sarv" />
  if (isAuthenticated) return <Navigate to="/" replace />
  return <Outlet />
}
