import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  buildEngagementSeries,
  buildEventPieData,
  buildEventTrendData,
  buildEventTypeData,
  buildPeakHourData,
  topTypeLabels,
} from './chartData.js'

const topTypes = [
  { event_type: 'VIEW_POST', count: 100 },
  { event_type: 'LIKE_POST', count: 80 },
  { event_type: 'LOGIN', count: 60 },
  { event_type: 'CREATE_POST', count: 40 },
  { event_type: 'REPOST_POST', count: 20 },
  { event_type: 'FOLLOW_USER', count: 10 },
  { event_type: 'OTHER', count: 5 },
]

test('topTypeLabels excludes OTHER', () => {
  assert.deepEqual(topTypeLabels(topTypes), [
    'VIEW_POST',
    'LIKE_POST',
    'LOGIN',
    'CREATE_POST',
    'REPOST_POST',
    'FOLLOW_USER',
  ])
})

test('buildEventTrendData stacks top six and groups the rest into OTHER', () => {
  const buckets = [
    {
      period_start: '2026-01-01T00:00:00Z',
      counts: {
        VIEW_POST: 10,
        LIKE_POST: 2,
        LOGIN: 3,
        UNFOLLOW_USER: 7,
        QUOTE_POST: 4,
      },
    },
  ]

  const rows = buildEventTrendData(buckets, topTypes)

  assert.equal(rows.length, 7)
  const other = rows.find((row) => row.type === 'OTHER')
  assert.equal(other.count, 11)
  assert.equal(rows.find((row) => row.type === 'VIEW_POST').count, 10)
  assert.equal(rows.find((row) => row.type === 'FOLLOW_USER').count, 0)
})

test('buildEventTrendData returns an empty array without labels or buckets', () => {
  assert.deepEqual(buildEventTrendData([], []), [])
  assert.deepEqual(buildEventTrendData([], topTypes), [])
  assert.deepEqual(buildEventTrendData([{ period_start: 'x', counts: {} }], []), [])
})

test('buildEngagementSeries flattens buckets into three series', () => {
  const buckets = [
    {
      period_start: '2026-01-01T00:00:00Z',
      active_users: 5,
      new_users: 1,
      returning_users: 4,
    },
  ]
  const rows = buildEngagementSeries(buckets)
  assert.deepEqual(rows, [
    { period_start: '2026-01-01T00:00:00Z', series: 'Active', value: 5 },
    { period_start: '2026-01-01T00:00:00Z', series: 'New', value: 1 },
    { period_start: '2026-01-01T00:00:00Z', series: 'Returning', value: 4 },
  ])
})

test('buildEventTypeData filters zero counts', () => {
  const byType = [
    { event_type: 'VIEW_POST', count: 10 },
    { event_type: 'LOGIN', count: 0 },
  ]
  assert.deepEqual(buildEventTypeData(byType), [{ event_type: 'VIEW_POST', count: 10 }])
})

test('buildEventPieData filters zero counts', () => {
  const data = [
    { event_type: 'VIEW_POST', count: 10 },
    { event_type: 'OTHER', count: 0 },
  ]
  assert.deepEqual(buildEventPieData(data), [{ event_type: 'VIEW_POST', count: 10 }])
})

test('buildPeakHourData adds a zero-padded label', () => {
  const buckets = [
    { hour: 3, event_count: 10, active_users: 2 },
    { hour: 18, event_count: 40, active_users: 9 },
  ]
  const rows = buildPeakHourData(buckets)
  assert.equal(rows[0].label, '03:00')
  assert.equal(rows[1].label, '18:00')
})
