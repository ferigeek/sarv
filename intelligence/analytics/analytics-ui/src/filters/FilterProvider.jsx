import dayjs from 'dayjs'
import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router'

import { FilterContext } from './FilterContext'
import {
  DEFAULT_PRESET,
  INTERVAL_OPTIONS,
  intervalForPreset,
  isPreset,
  presetRange,
} from './rangePresets'

const VALID_INTERVALS = new Set(INTERVAL_OPTIONS.map((option) => option.value))

function readFilters(searchParams, now) {
  const requestedPreset = searchParams.get('preset')
  const preset = isPreset(requestedPreset) ? requestedPreset : DEFAULT_PRESET
  const requestedInterval = searchParams.get('interval')
  const interval = VALID_INTERVALS.has(requestedInterval)
    ? requestedInterval
    : intervalForPreset(preset)

  if (preset === 'custom') {
    const start = dayjs(searchParams.get('start'))
    const end = dayjs(searchParams.get('end'))
    if (start.isValid() && end.isValid() && start.isBefore(end)) {
      return { preset, interval, start, end }
    }
    return { preset: DEFAULT_PRESET, ...presetRange(DEFAULT_PRESET, now) }
  }

  return { preset, interval, ...presetRange(preset, now) }
}

function customParams(filters, start, end, interval = filters.interval) {
  return {
    preset: 'custom',
    start: start.toISOString(),
    end: end.toISOString(),
    interval,
  }
}

export function FilterProvider({ children }) {
  const [searchParams, setSearchParams] = useSearchParams()
  const [nowAnchor, setNowAnchor] = useState(() => dayjs())
  const [refreshKey, setRefreshKey] = useState(0)
  const searchKey = searchParams.toString()

  const filters = useMemo(
    () => readFilters(new URLSearchParams(searchKey), nowAnchor),
    [searchKey, nowAnchor],
  )

  function setPreset(preset) {
    setNowAnchor(dayjs())
    if (preset === 'custom') {
      setSearchParams(
        customParams(filters, filters.start, filters.end),
      )
      return
    }
    setSearchParams({
      preset,
      interval: intervalForPreset(preset),
    })
  }

  function setCustomRange(dates) {
    if (!dates?.[0] || !dates?.[1]) return
    setSearchParams(customParams(filters, dates[0], dates[1]))
  }

  function setInterval(interval) {
    const next = new URLSearchParams(searchParams)
    next.set('interval', interval)
    if (filters.preset !== 'custom') {
      next.set('preset', filters.preset)
    }
    setSearchParams(next)
  }

  function refresh() {
    if (filters.preset !== 'custom') {
      setNowAnchor(dayjs())
    }
    setRefreshKey((current) => current + 1)
  }

  const value = {
    ...filters,
    refreshKey,
    startIso: filters.start.toISOString(),
    endIso: filters.end.toISOString(),
    setPreset,
    setCustomRange,
    setInterval,
    refresh,
  }

  return (
    <FilterContext.Provider value={value}>{children}</FilterContext.Provider>
  )
}
