import { Line } from '@ant-design/plots'
import { theme as antdTheme } from 'antd'

import { chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { formatBucketLabel, formatDateTime, formatDuration } from '../utils/format'

export function ViewingTimeChart({
  buckets = [],
  interval = '1h',
  height = 320,
}) {
  const { token } = antdTheme.useToken()
  const { resolvedTheme } = useTheme()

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
        y: {
          labelFormatter: (value) => formatDuration(value),
          title: false,
        },
      }}
      data={buckets}
      height={height}
      style={{ lineWidth: 2, stroke: token.colorPrimary }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [
          {
            channel: 'y',
            name: 'Average duration',
            valueFormatter: (value) => formatDuration(value),
          },
          {
            field: 'samples',
            name: 'Samples',
          },
        ],
        title: (datum) => formatDateTime(datum.period_start),
      }}
      xField="period_start"
      yField="average_duration_ms"
    />
  )
}
