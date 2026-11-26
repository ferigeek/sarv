import { Column } from '@ant-design/plots'
import { theme as antdTheme } from 'antd'

import { chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { formatBucketLabel, formatDateTime } from '../utils/format'

export function HourlyEventsChart({ buckets = [], interval = '1h', height = 260 }) {
  const { token } = antdTheme.useToken()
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
      data={buckets}
      height={height}
      style={{ fill: token.colorPrimary, radiusTopLeft: 4, radiusTopRight: 4 }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [{ channel: 'y', name: 'Events' }],
        title: (datum) => formatDateTime(datum.period_start),
      }}
      xField="period_start"
      yField="event_count"
    />
  )
}
