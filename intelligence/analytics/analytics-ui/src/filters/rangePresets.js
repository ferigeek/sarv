import dayjs from 'dayjs'

export const MAX_BUCKETS = 1000
export const DEFAULT_PRESET = '7d'

export const PRESET_OPTIONS = [
  { value: '24h', label: 'Last 24 hours', hours: 24, interval: '15m' },
  { value: '7d', label: 'Last 7 days', hours: 24 * 7, interval: '1h' },
  { value: '30d', label: 'Last 30 days', hours: 24 * 30, interval: '1d' },
  { value: 'custom', label: 'Custom range', hours: null, interval: null },
]

export const INTERVAL_OPTIONS = [
  { value: '15m', label: '15 minutes' },
  { value: '1h', label: '1 hour' },
  { value: '6h', label: '6 hours' },
  { value: '1d', label: '1 day' },
  { value: '1w', label: '1 week' },
]

const INTERVAL_MS = {
  '15m': 15 * 60 * 1000,
  '1h': 60 * 60 * 1000,
  '6h': 6 * 60 * 60 * 1000,
  '1d': 24 * 60 * 60 * 1000,
  '1w': 7 * 24 * 60 * 60 * 1000,
}

export function isPreset(value) {
  return PRESET_OPTIONS.some((option) => option.value === value)
}

export function intervalForPreset(preset) {
  return (
    PRESET_OPTIONS.find((option) => option.value === preset)?.interval || '1h'
  )
}

export function presetRange(preset, now = dayjs()) {
  const option = PRESET_OPTIONS.find((item) => item.value === preset)
  if (!option?.hours) {
    return {
      start: now.subtract(7, 'day'),
      end: now,
      interval: '1h',
    }
  }
  return {
    start: now.subtract(option.hours, 'hour'),
    end: now,
    interval: option.interval,
  }
}

export function bucketCount(start, end, interval) {
  const step = INTERVAL_MS[interval]
  if (!step || !start?.isValid?.() || !end?.isValid?.()) return Infinity
  const duration = end.valueOf() - start.valueOf()
  if (duration <= 0) return Infinity
  return Math.ceil(duration / step)
}

export function validateRange(start, end, interval) {
  if (!start?.isValid?.() || !end?.isValid?.()) {
    return 'Choose a valid start and end time.'
  }
  if (!start.isBefore(end)) {
    return 'The start time must be before the end time.'
  }
  if (bucketCount(start, end, interval) > MAX_BUCKETS) {
    return `This range creates more than ${MAX_BUCKETS} buckets. Choose a larger interval or a shorter range.`
  }
  return null
}

export function presetLabel(preset) {
  return (
    PRESET_OPTIONS.find((option) => option.value === preset)?.label ||
    'Custom range'
  )
}
