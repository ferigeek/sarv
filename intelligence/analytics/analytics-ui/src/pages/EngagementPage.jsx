import { LineChartOutlined, TeamOutlined, UserAddOutlined } from '@ant-design/icons'
import { Col, Row, Typography } from 'antd'

import { getEngagement } from '../api/analytics'
import { EngagementChart } from '../charts/EngagementChart'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import { formatNumber, formatRangeLabel } from '../utils/format'

export default function EngagementPage() {
  const filters = useFilters()
  const key = [
    filters.startIso,
    filters.endIso,
    filters.interval,
    filters.refreshKey,
  ]
  const engagement = useReport(
    (signal) => getEngagement(filters, signal),
    key,
  )

  const totals = engagement.data?.totals
  const hasUsers = (totals?.active_users ?? 0) > 0 || (totals?.new_users ?? 0) > 0

  return (
    <div className="page-stack">
      <PageTitle
        description="Active, new, and returning users over time."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="User engagement"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Distinct users with at least one event"
            icon={<LineChartOutlined />}
            loading={engagement.loading}
            title="Active users"
            value={formatNumber(totals?.active_users)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Accounts created in the selected range"
            icon={<UserAddOutlined />}
            loading={engagement.loading}
            title="New users"
            value={formatNumber(totals?.new_users)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Active accounts created before the range"
            icon={<TeamOutlined />}
            loading={engagement.loading}
            title="Returning users"
            value={formatNumber(totals?.returning_users)}
          />
        </Col>
      </Row>

      <ReportCard
        description="Active, new, and returning users per interval"
        empty={!hasUsers}
        error={engagement.error}
        height={360}
        loading={engagement.loading}
        onRetry={filters.refresh}
        title="Engagement over time"
      >
        <EngagementChart
          buckets={engagement.data?.buckets ?? []}
          height={360}
          interval={filters.interval}
        />
      </ReportCard>
    </div>
  )
}
