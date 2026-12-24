import { Pie } from '@ant-design/plots'

import { chartPalette, chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { formatNumber } from '../utils/format'

export function EventTopPie({ data = [], height = 280 }) {
  const { resolvedTheme } = useTheme()

  return (
    <Pie
      angleField="count"
      autoFit
      colorField="event_type"
      data={data}
      height={height}
      innerRadius={0.62}
      label={false}
      legend={{ color: { position: 'bottom' } }}
      scale={{ color: { range: chartPalette(resolvedTheme) } }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [
          {
            field: 'count',
            name: 'Events',
            valueFormatter: (value) => formatNumber(value),
          },
        ],
        title: 'event_type',
      }}
    />
  )
}
