import { Column } from '@ant-design/plots'

import { chartPalette, chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { buildEventTrendData } from '../utils/chartData'
import { formatBucketLabel, formatDateTime, formatNumber } from '../utils/format'

export function EventTrendChart({
  buckets = [],
  topTypes = [],
  interval = '1h',
  height = 340,
}) {
  const { resolvedTheme } = useTheme()

  return (
    <Column
      autoFit
      axis={{
        x: {
          labelAutoHide: true,
          labelAutoRotate: false,
          labelFormatter: (value) => formatBucketLabel(value, interval),
          title: false,
        },
        y: { title: false },
      }}
      colorField="type"
      data={buildEventTrendData(buckets, topTypes)}
      height={height}
      legend={{ color: { position: 'bottom' } }}
      scale={{ color: { range: chartPalette(resolvedTheme) } }}
      stack
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [
          {
            channel: 'y',
            name: 'Events',
            valueFormatter: (value) => formatNumber(value),
          },
        ],
        title: (datum) => formatDateTime(datum.period_start),
      }}
      xField="period_start"
      yField="count"
    />
  )
}
