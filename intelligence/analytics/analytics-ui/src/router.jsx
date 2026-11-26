import { createBrowserRouter } from 'react-router'

import { GuestRoute } from './auth/GuestRoute'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { DashboardLayout } from './components/DashboardLayout'
import { LazyPage } from './components/LazyPage'
import { FilterProvider } from './filters/FilterProvider'
import LoginPage from './pages/LoginPage'
import { ActivityPage, EngagementPage, EventsPage, OverviewPage } from './pages/lazyPages'
import NotFoundPage from './pages/NotFoundPage'
import PlaceholderPage from './pages/PlaceholderPage'
import RegisterPage from './pages/RegisterPage'

export const router = createBrowserRouter([
  {
    path: '/login',
    element: (
      <GuestRoute>
        <LoginPage />
      </GuestRoute>
    ),
  },
  {
    path: '/register',
    element: (
      <GuestRoute>
        <RegisterPage />
      </GuestRoute>
    ),
  },
  {
    path: '/',
    element: (
      <ProtectedRoute>
        <FilterProvider>
          <DashboardLayout />
        </FilterProvider>
      </ProtectedRoute>
    ),
    children: [
      {
        index: true,
        element: (
          <LazyPage>
            <OverviewPage />
          </LazyPage>
        ),
      },
      {
        path: 'activity',
        element: (
          <LazyPage>
            <ActivityPage />
          </LazyPage>
        ),
      },
      {
        path: 'events',
        element: (
          <LazyPage>
            <EventsPage />
          </LazyPage>
        ),
      },
      {
        path: 'engagement',
        element: (
          <LazyPage>
            <EngagementPage />
          </LazyPage>
        ),
      },
      {
        path: 'peak-hours',
        element: (
          <PlaceholderPage
            description="The hourly distribution of events and active users in UTC."
            title="Peak hours"
          />
        ),
      },
      {
        path: 'viewing-time',
        element: (
          <PlaceholderPage
            description="Average post viewing duration, samples, and source split."
            title="Viewing time"
          />
        ),
      },
      {
        path: 'most-active-users',
        element: (
          <PlaceholderPage
            description="The users with the highest event counts in the selected range."
            title="Most active users"
          />
        ),
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
