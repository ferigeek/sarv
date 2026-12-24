import { Line } from '@ant-design/plots'
import { theme as antdTheme } from 'antd'

import { chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { formatBucketLabel, formatDateTime } from '../utils/format'

export function ActiveUsersChart({ buckets = [], interval = '1h', height = 280 }) {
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
        y: { title: false },
      }}
      data={buckets}
      height={height}
      interaction={{ tooltip: { shared: true } }}
      style={{ lineWidth: 2, stroke: token.colorPrimary }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [{ channel: 'y', name: 'Active users' }],
        title: (datum) => formatDateTime(datum.period_start),
      }}
      xField="period_start"
      yField="active_users"
    />
  )
}
