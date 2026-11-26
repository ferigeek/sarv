import { Alert, Button, Card, Empty, Skeleton, Typography } from 'antd'

export function ReportCard({
  title,
  description,
  extra,
  loading = false,
  error = null,
  empty = false,
  emptyText = 'No data in this range.',
  onRetry,
  height = 280,
  children,
  className = '',
}) {
  let content = children

  if (loading) {
    content = (
      <div className="report-card-state" style={{ minHeight: height }}>
        <Skeleton active paragraph={{ rows: 6 }} title={false} />
      </div>
    )
  } else if (error) {
    content = (
      <div className="report-card-state" style={{ minHeight: height }}>
        <Alert
          action={
            onRetry ? (
              <Button onClick={onRetry} size="small">
                Retry
              </Button>
            ) : null
          }
          description={error.message}
          message="Could not load this report"
          showIcon
          type="error"
        />
      </div>
    )
  } else if (empty) {
    content = (
      <div className="report-card-state" style={{ minHeight: height }}>
        <Empty description={emptyText} image={Empty.PRESENTED_IMAGE_SIMPLE} />
      </div>
    )
  }

  return (
    <Card
      className={`report-card ${className}`.trim()}
      extra={extra}
      title={
        <div className="report-card-title">
          <Typography.Text strong>{title}</Typography.Text>
          {description ? (
            <Typography.Text type="secondary" className="report-card-subtitle">
              {description}
            </Typography.Text>
          ) : null}
        </div>
      }
    >
      {content}
    </Card>
  )
}
