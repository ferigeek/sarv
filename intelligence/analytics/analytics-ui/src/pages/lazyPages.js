import { lazy } from 'react'

export const OverviewPage = lazy(() => import('./OverviewPage'))
export const ActivityPage = lazy(() => import('./ActivityPage'))
export const EventsPage = lazy(() => import('./EventsPage'))
export const EngagementPage = lazy(() => import('./EngagementPage'))
export const PeakHoursPage = lazy(() => import('./PeakHoursPage'))
export const ViewingTimePage = lazy(() => import('./ViewingTimePage'))
export const MostActiveUsersPage = lazy(
  () => import('./MostActiveUsersPage'),
)
export const TopicsPage = lazy(() => import('./TopicsPage'))
export const TrendingPostsPage = lazy(() => import('./TrendingPostsPage'))
