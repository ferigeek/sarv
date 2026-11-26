import { Bar } from '@ant-design/plots'
import { theme as antdTheme } from 'antd'

import { chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { formatNumber } from '../utils/format'

export function EventTypeBar({ data = [], height = 320 }) {
  const { token } = antdTheme.useToken()
  const { resolvedTheme } = useTheme()

  return (
    <Bar
      autoFit
      axis={{
        x: { title: false },
        y: { title: false },
      }}
      data={data}
      height={height}
      style={{ fill: token.colorPrimary, radiusTopRight: 4 }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [
          {
            channel: 'x',
            name: 'Events',
            valueFormatter: (value) => formatNumber(value),
          },
        ],
      }}
      xField="count"
      yField="event_type"
    />
  )
}
