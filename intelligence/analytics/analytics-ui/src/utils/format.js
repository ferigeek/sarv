const numberFormatter = new Intl.NumberFormat('en-US')
const decimalFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 1,
  minimumFractionDigits: 1,
})
const scoreFormatter = new Intl.NumberFormat('en-US', {
  maximumFractionDigits: 3,
})

const MONTHS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
]

function pad(value) {
  return String(value).padStart(2, '0')
}

function utcParts(value) {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth(),
    day: date.getUTCDate(),
    hour: date.getUTCHours(),
    minute: date.getUTCMinutes(),
  }
}

function monthDay(parts, withTime) {
  const base = `${MONTHS[parts.month]} ${parts.day}`
  return withTime ? `${base}, ${pad(parts.hour)}:${pad(parts.minute)}` : base
}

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

export function formatScore(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return '—'
  }
  return scoreFormatter.format(Number(value))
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

export function formatDateTime(value) {
  const parts = utcParts(value)
  if (!parts) return '—'
  return `${MONTHS[parts.month]} ${parts.day}, ${parts.year} ${pad(
    parts.hour,
  )}:${pad(parts.minute)} UTC`
}

export function formatBucketLabel(value, interval) {
  const parts = utcParts(value)
  if (!parts) return '—'
  const withTime =
    interval?.endsWith('m') || interval?.endsWith('h') || !interval
  return monthDay(parts, withTime)
}

export function formatRangeLabel(start, end) {
  const startParts = utcParts(start)
  const endParts = utcParts(end)
  if (!startParts || !endParts) return '—'
  return `${monthDay(startParts, true)} – ${monthDay(endParts, true)} UTC`
}

export function formatHour(hour) {
  if (hour === null || hour === undefined) return '—'
  return `${String(hour).padStart(2, '0')}:00`
}
