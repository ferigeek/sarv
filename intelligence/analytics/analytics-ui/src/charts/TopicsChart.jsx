import { Bar } from '@ant-design/plots'
import { theme as antdTheme } from 'antd'

import { chartTheme } from './chartTheme'
import { useTheme } from '../theme/useTheme'
import { buildTopicChartData } from '../utils/topicData'
import { formatNumber, formatScore } from '../utils/format'

export function TopicsChart({ topics = [], height = 420 }) {
  const { token } = antdTheme.useToken()
  const { resolvedTheme } = useTheme()
  const data = buildTopicChartData(topics)

  return (
    <Bar
      autoFit
      axis={{
        x: {
          labelFormatter: (value) => formatScore(value),
          title: false,
        },
        y: {
          labelAutoHide: false,
          title: false,
        },
      }}
      data={data}
      height={height}
      style={{
        fill: token.colorPrimary,
        radiusBottomRight: 4,
        radiusTopRight: 4,
      }}
      theme={chartTheme(resolvedTheme)}
      tooltip={{
        items: [
          {
            channel: 'x',
            name: 'TF-IDF score',
            valueFormatter: (value) => formatScore(value),
          },
          {
            field: 'document_frequency',
            name: 'Posts containing term',
            valueFormatter: (value) => formatNumber(value),
          },
        ],
        title: (datum) => datum.term,
      }}
      xField="score"
      yField="term"
    />
  )
}
