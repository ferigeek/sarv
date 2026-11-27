import assert from 'node:assert/strict'
import { test } from 'node:test'

import {
  formatBucketLabel,
  formatDateTime,
  formatDecimal,
  formatDuration,
  formatHour,
  formatNumber,
  formatRangeLabel,
  formatScore,
} from './format.js'

test('formatNumber renders integers and dash for missing values', () => {
  assert.equal(formatNumber(0), '0')
  assert.equal(formatNumber(1234), '1,234')
  assert.equal(formatNumber(1200000), '1,200,000')
  assert.equal(formatNumber(null), '—')
  assert.equal(formatNumber(undefined), '—')
})

test('formatDecimal renders one decimal place', () => {
  assert.equal(formatDecimal(4.5), '4.5')
  assert.equal(formatDecimal(4.56), '4.6')
  assert.equal(formatDecimal(null), '—')
})

test('formatScore renders TF-IDF scores with up to three decimals', () => {
  assert.equal(formatScore(1.23456), '1.235')
  assert.equal(formatScore(2), '2')
  assert.equal(formatScore(null), '—')
})

test('formatDuration scales milliseconds into readable units', () => {
  assert.equal(formatDuration(null), '—')
  assert.equal(formatDuration(500), '500 ms')
  assert.equal(formatDuration(4200), '4.2 s')
  assert.equal(formatDuration(75000), '1m 15s')
  assert.equal(formatDuration(60000), '1m 0s')
})

test('formatHour zero pads and handles missing values', () => {
  assert.equal(formatHour(0), '00:00')
  assert.equal(formatHour(5), '05:00')
  assert.equal(formatHour(18), '18:00')
  assert.equal(formatHour(null), '—')
})

test('formatBucketLabel renders UTC and varies by interval', () => {
  const value = '2026-01-01T00:00:00Z'
  assert.equal(formatBucketLabel(value, '1h'), 'Jan 1, 00:00')
  assert.equal(formatBucketLabel(value, '15m'), 'Jan 1, 00:00')
  assert.equal(formatBucketLabel(value, '1d'), 'Jan 1')
  assert.equal(formatBucketLabel(value, '1w'), 'Jan 1')
})

test('formatDateTime renders full UTC timestamp', () => {
  assert.equal(
    formatDateTime('2026-01-01T09:05:00Z'),
    'Jan 1, 2026 09:05 UTC',
  )
})

test('formatRangeLabel renders both bounds in UTC', () => {
  assert.equal(
    formatRangeLabel('2026-01-01T09:00:00Z', '2026-01-02T18:30:00Z'),
    'Jan 1, 09:00 – Jan 2, 18:30 UTC',
  )
})
