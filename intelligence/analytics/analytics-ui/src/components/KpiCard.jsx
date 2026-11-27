import { Card, Statistic, Typography } from 'antd'

export function KpiCard({ title, value, icon, caption, loading = false, suffix }) {
  return (
    <Card className="kpi-card" loading={loading}>
      <div className="kpi-card-content">
        {icon ? <span className="kpi-card-icon">{icon}</span> : null}
        <div className="kpi-card-body">
          <Statistic
            title={title}
            value={value ?? '—'}
            suffix={suffix}
            styles={{ content: { fontSize: 24, fontWeight: 600, lineHeight: 1.2 } }}
          />
          {caption ? (
            <Typography.Text type="secondary" className="kpi-card-caption">
              {caption}
            </Typography.Text>
          ) : null}
        </div>
      </div>
    </Card>
  )
}
