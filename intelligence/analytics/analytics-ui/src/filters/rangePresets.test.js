import assert from 'node:assert/strict'
import { test } from 'node:test'

import dayjs from 'dayjs'

import {
  bucketCount,
  intervalForPreset,
  isPreset,
  presetRange,
  validateRange,
} from './rangePresets.js'

test('intervalForPreset returns the documented interval', () => {
  assert.equal(intervalForPreset('24h'), '15m')
  assert.equal(intervalForPreset('7d'), '1h')
  assert.equal(intervalForPreset('30d'), '1d')
  assert.equal(intervalForPreset('unknown'), '1h')
})

test('isPreset recognizes supported presets', () => {
  assert.equal(isPreset('7d'), true)
  assert.equal(isPreset('custom'), true)
  assert.equal(isPreset('nope'), false)
})

test('presetRange anchors relative ranges to now', () => {
  const now = dayjs('2026-01-01T00:00:00Z')
  const range = presetRange('24h', now)
  assert.equal(range.interval, '15m')
  assert.equal(range.start.toISOString(), '2025-12-31T00:00:00.000Z')
  assert.equal(range.end.toISOString(), '2026-01-01T00:00:00.000Z')
})

test('bucketCount computes buckets per step', () => {
  const start = dayjs('2026-01-01T00:00:00Z')
  const end = dayjs('2026-01-01T03:00:00Z')
  assert.equal(bucketCount(start, end, '1h'), 3)
  assert.equal(bucketCount(start, end, '15m'), 12)
})

test('validateRange rejects reversed, invalid, and oversized ranges', () => {
  const start = dayjs('2026-01-01T00:00:00Z')
  const end = dayjs('2026-01-01T03:00:00Z')

  assert.equal(validateRange(start, end, '1h'), null)
  assert.match(validateRange(end, start, '1h'), /before/)
  assert.equal(
    validateRange(start, start.add(1001, 'hour'), '1h'),
    'This range creates more than 1000 buckets. Choose a larger interval or a shorter range.',
  )
})
