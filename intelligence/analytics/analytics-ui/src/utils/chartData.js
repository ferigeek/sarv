export function topTypeLabels(topTypes = []) {
  return topTypes
    .map((item) => item.event_type)
    .filter((eventType) => eventType !== 'OTHER')
}

export function buildEventTrendData(buckets = [], topTypes = []) {
  const labels = topTypeLabels(topTypes)
  const includesOther = topTypes.some((item) => item.event_type === 'OTHER')
  if (!buckets.length || !labels.length) return []

  return buckets.flatMap((bucket) => {
    const counts = bucket.counts || {}
    const rows = labels.map((type) => ({
      period_start: bucket.period_start,
      type,
      count: counts[type] || 0,
    }))

    if (includesOther) {
      const otherCount = Object.entries(counts)
        .filter(([type]) => !labels.includes(type))
        .reduce((total, [, count]) => total + count, 0)
      rows.push({
        period_start: bucket.period_start,
        type: 'OTHER',
        count: otherCount,
      })
    }

    return rows
  })
}

export function buildEngagementSeries(buckets = []) {
  return buckets.flatMap((bucket) => [
    {
      period_start: bucket.period_start,
      series: 'Active',
      value: bucket.active_users,
    },
    {
      period_start: bucket.period_start,
      series: 'New',
      value: bucket.new_users,
    },
    {
      period_start: bucket.period_start,
      series: 'Returning',
      value: bucket.returning_users,
    },
  ])
}

export function buildEventTypeData(byType = []) {
  return byType.filter((item) => item.count > 0)
}

export function buildPeakHourData(buckets = []) {
  return buckets.map((bucket) => ({
    ...bucket,
    label: `${String(bucket.hour).padStart(2, '0')}:00`,
  }))
}

export function buildEventPieData(topTypes = []) {
  return topTypes.filter((item) => item.count > 0)
}
