import { Navigate } from 'react-router'

import { FullPageLoader } from '../components/FullPageLoader'
import { useAuth } from './useAuth'

export function GuestRoute({ children }) {
  const { status } = useAuth()

  if (status === 'checking') return <FullPageLoader />
  if (status === 'authenticated') return <Navigate to="/" replace />
  return children
}
