import { Column } from '@ant-design/plots'
import { theme as antdTheme } from 'antd'

import { chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { buildPeakHourData } from '../utils/chartData'
import { formatHour, formatNumber } from '../utils/format'

export function PeakHoursChart({ buckets = [], peakHour, height = 280 }) {
  const { token } = antdTheme.useToken()
  const { resolvedTheme } = useTheme()
  const data = buildPeakHourData(buckets)

  return (
    <Column
      autoFit
      axis={{
        x: { title: false },
        y: { title: false },
      }}
      data={data}
      height={height}
      style={{
        fill: (datum) =>
          datum.hour === peakHour ? token.colorPrimary : `${token.colorPrimary}55`,
        radiusTopLeft: 4,
        radiusTopRight: 4,
      }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [
          {
            channel: 'y',
            name: 'Events',
            valueFormatter: (value) => formatNumber(value),
          },
          {
            field: 'active_users',
            name: 'Active users',
            valueFormatter: (value) => formatNumber(value),
          },
        ],
        title: (datum) => `${formatHour(datum.hour)} UTC`,
      }}
      xField="label"
      yField="event_count"
    />
  )
}
