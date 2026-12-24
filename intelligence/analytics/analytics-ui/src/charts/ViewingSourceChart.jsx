import { Bar } from '@ant-design/plots'
import { theme as antdTheme } from 'antd'

import { chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { formatDuration, formatNumber } from '../utils/format'

export function ViewingSourceChart({ bySource = {}, height = 260 }) {
  const { token } = antdTheme.useToken()
  const { resolvedTheme } = useTheme()

  const data = Object.entries(bySource)
    .map(([source, stats]) => ({
      source,
      average_duration_ms: stats.average_duration_ms ?? 0,
      samples: stats.samples,
    }))
    .filter((item) => item.samples > 0)

  return (
    <Bar
      autoFit
      axis={{
        x: {
          labelFormatter: (value) => formatDuration(value),
          title: false,
        },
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
            name: 'Average duration',
            valueFormatter: (value) => formatDuration(value),
          },
          {
            field: 'samples',
            name: 'Samples',
            valueFormatter: (value) => formatNumber(value),
          },
        ],
        title: 'source',
      }}
      xField="average_duration_ms"
      yField="source"
    />
  )
}
