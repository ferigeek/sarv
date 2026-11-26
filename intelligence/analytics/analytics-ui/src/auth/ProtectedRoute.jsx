import { Navigate, useLocation } from 'react-router'

import { FullPageLoader } from '../components/FullPageLoader'
import { useAuth } from './useAuth'

export function ProtectedRoute({ children }) {
  const { status } = useAuth()
  const location = useLocation()

  if (status === 'checking') return <FullPageLoader />
  if (status !== 'authenticated') {
    return <Navigate to="/login" replace state={{ from: location }} />
  }
  return children
}
