import { createBrowserRouter } from 'react-router'

import { GuestRoute } from './auth/GuestRoute'
import { ProtectedRoute } from './auth/ProtectedRoute'
import { DashboardLayout } from './components/DashboardLayout'
import { LazyPage } from './components/LazyPage'
import { FilterProvider } from './filters/FilterProvider'
import LoginPage from './pages/LoginPage'
import {
  ActivityPage,
  EngagementPage,
  EventsPage,
  MostActiveUsersPage,
  OverviewPage,
  PeakHoursPage,
  TopicsPage,
  TrendingPostsPage,
  ViewingTimePage,
} from './pages/lazyPages'
import NotFoundPage from './pages/NotFoundPage'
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
          <LazyPage>
            <PeakHoursPage />
          </LazyPage>
        ),
      },
      {
        path: 'viewing-time',
        element: (
          <LazyPage>
            <ViewingTimePage />
          </LazyPage>
        ),
      },
      {
        path: 'most-active-users',
        element: (
          <LazyPage>
            <MostActiveUsersPage />
          </LazyPage>
        ),
      },
      {
        path: 'topics',
        element: (
          <LazyPage>
            <TopicsPage />
          </LazyPage>
        ),
      },
      {
        path: 'trending-posts',
        element: (
          <LazyPage>
            <TrendingPostsPage />
          </LazyPage>
        ),
      },
    ],
  },
  {
    path: '*',
    element: <NotFoundPage />,
  },
])
