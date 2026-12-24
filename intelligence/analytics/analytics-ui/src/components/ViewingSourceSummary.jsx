import { Typography } from 'antd'

import { formatDuration, formatNumber } from '../utils/format'

const SOURCE_ORDER = ['FEED', 'DETAIL', 'UNKNOWN']

export function ViewingSourceSummary({ bySource = {} }) {
  const sources = SOURCE_ORDER.filter((source) => bySource[source])

  return (
    <div className="viewing-source-grid">
      {sources.map((source) => {
        const stats = bySource[source]
        return (
          <div className="viewing-source-item" key={source}>
            <Typography.Text type="secondary" className="viewing-source-label">
              {source}
            </Typography.Text>
            <Typography.Text strong className="viewing-source-value">
              {formatDuration(stats.average_duration_ms)}
            </Typography.Text>
            <Typography.Text type="secondary" className="viewing-source-samples">
              {formatNumber(stats.samples)} samples
            </Typography.Text>
          </div>
        )
      })}
    </div>
  )
}
