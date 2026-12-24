const compactFormatter = new Intl.NumberFormat(undefined, {
  notation: "compact",
  maximumFractionDigits: 1,
})

export function formatCount(value: number): string {
  return compactFormatter.format(value)
}

export function formatPostDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value

  const now = Date.now()
  const elapsed = now - date.getTime()
  const minute = 60_000
  const hour = 60 * minute
  const day = 24 * hour

  if (elapsed >= 0 && elapsed < minute) return "now"
  if (elapsed >= 0 && elapsed < hour) return `${Math.floor(elapsed / minute)}m`
  if (elapsed >= 0 && elapsed < day) return `${Math.floor(elapsed / hour)}h`

  const thisYear = date.getFullYear() === new Date().getFullYear()
  return date.toLocaleDateString(undefined, {
    month: "short",
    day: "numeric",
    ...(thisYear ? {} : { year: "numeric" }),
  })
}

export function formatFullDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  })
}

export function formatMemberDate(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return value
  return date.toLocaleDateString(undefined, {
    month: "long",
    year: "numeric",
  })
}

export function errorMessage(error: unknown, fallback: string): string {
  if (error && typeof error === "object" && "detail" in error) {
    const detail = (error as { detail?: unknown }).detail
    if (typeof detail === "string" && detail.trim()) return detail
  }
  if (error instanceof Error && error.message) return error.message
  return fallback
}
