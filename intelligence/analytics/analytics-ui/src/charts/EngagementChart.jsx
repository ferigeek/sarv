import { Line } from '@ant-design/plots'

import { chartTheme, SERIES_COLORS } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { buildEngagementSeries } from '../utils/chartData'
import { formatBucketLabel, formatDateTime } from '../utils/format'

export function EngagementChart({ buckets = [], interval = '1h', height = 280 }) {
  const { resolvedTheme } = useTheme()
  const colors = SERIES_COLORS[resolvedTheme]

  return (
    <Line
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
      colorField="series"
      data={buildEngagementSeries(buckets)}
      height={height}
      legend={{ color: { position: 'bottom' } }}
      scale={{
        color: {
          domain: ['Active', 'New', 'Returning'],
          range: [colors.Active, colors.New, colors.Returning],
        },
      }}
      style={{ lineWidth: 2 }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        title: (datum) => formatDateTime(datum.period_start),
      }}
      xField="period_start"
      yField="value"
    />
  )
}
