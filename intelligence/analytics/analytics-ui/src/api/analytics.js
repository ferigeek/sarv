import { request } from './client'

function rangeParams(filters) {
  return {
    start_time: filters.start.toISOString(),
    end_time: filters.end.toISOString(),
    interval: filters.interval,
  }
}

export function getActivity(filters, signal) {
  return request('/api/analytics/activity', {
    params: rangeParams(filters),
    signal,
  })
}

export function getEvents(filters, signal) {
  return request('/api/analytics/events', {
    params: rangeParams(filters),
    signal,
  })
}

export function getEngagement(filters, signal) {
  return request('/api/analytics/engagement', {
    params: rangeParams(filters),
    signal,
  })
}

export function getPeakHours(filters, signal) {
  return request('/api/analytics/peak-hours', {
    params: {
      start_time: filters.start.toISOString(),
      end_time: filters.end.toISOString(),
    },
    signal,
  })
}

export function getViewingTime(filters, source, signal) {
  return request('/api/analytics/viewing-time', {
    params: {
      ...rangeParams(filters),
      source: source || undefined,
    },
    signal,
  })
}

export function getFeedViewingTime(filters, signal) {
  return request('/api/analytics/feed-viewing-time', {
    params: rangeParams(filters),
    signal,
  })
}

export function getTrendingPosts(filters, limit, signal) {
  return request('/api/analytics/trending-posts', {
    params: {
      start_time: filters.start.toISOString(),
      end_time: filters.end.toISOString(),
      limit,
    },
    signal,
  })
}

export function getMostActiveUsers(filters, limit, signal) {
  return request('/api/analytics/most-active-users', {
    params: {
      start_time: filters.start.toISOString(),
      end_time: filters.end.toISOString(),
      limit,
    },
    signal,
  })
}

export function getTopics(filters, limit, signal) {
  return request('/api/analytics/topics', {
    params: {
      start_time: filters.start.toISOString(),
      end_time: filters.end.toISOString(),
      limit,
    },
    signal,
  })
}
