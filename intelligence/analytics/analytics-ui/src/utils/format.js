import dayjs from 'dayjs'

const numberFormatter = new Intl.NumberFormat('en-US')
const decimalFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
})

export function formatNumber(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return numberFormatter.format(Number(value))
}

export function formatDecimal(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return decimalFormatter.format(Number(value))
}

export function formatDuration(milliseconds) {
  if (milliseconds === null || milliseconds === undefined) return '—'
  const value = Number(milliseconds)
  if (!Number.isFinite(value)) return '—'
  if (value < 1000) return `${Math.round(value)} ms`
  if (value < 60000) return `${(value / 1000).toFixed(1)} s`
  const minutes = Math.floor(value / 60000)
  const seconds = Math.round((value % 60000) / 1000)
  return `${minutes}m ${seconds}s`
}

export function formatDateTime(value, pattern = 'MMM D, YYYY HH:mm') {
  const date = dayjs(value)
  return date.isValid() ? `${date.format(pattern)} UTC` : '—'
}

export function formatBucketLabel(value, interval) {
  const date = dayjs(value)
  if (!date.isValid()) return '—'
  const pattern =
    interval?.endsWith('m') || interval?.endsWith('h')
      ? 'MMM D, HH:mm'
      : 'MMM D'
  return date.format(pattern)
}

export function formatRangeLabel(start, end) {
  return `${dayjs(start).format('MMM D, HH:mm')} – ${dayjs(end).format(
    'MMM D, HH:mm',
  )} UTC`
}

export function formatHour(hour) {
  if (hour === null || hour === undefined) return '—'
  return `${String(hour).padStart(2, '0')}:00`
}
