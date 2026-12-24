import {
  ClockCircleOutlined,
  LineChartOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { Col, Row, Typography } from 'antd'

import { getActivity } from '../api/analytics'
import { ActiveUsersChart } from '../charts/ActiveUsersChart'
import { HourlyEventsChart } from '../charts/HourlyEventsChart'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import {
  formatHour,
  formatNumber,
  formatRangeLabel,
} from '../utils/format'

export default function ActivityPage() {
  const filters = useFilters()
  const key = [
    filters.startIso,
    filters.endIso,
    filters.interval,
    filters.refreshKey,
  ]
  const activity = useReport((signal) => getActivity(filters, signal), key)

  const buckets = activity.data?.buckets ?? []
  const busiest = activity.data?.busiest_hour
  const totalEvents = buckets.reduce(
    (total, bucket) => total + bucket.event_count,
    0,
  )

  return (
    <div className="page-stack">
      <PageTitle
        description="Active users, hourly activity, and the busiest hour."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="Activity"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Distinct users with at least one event"
            icon={<LineChartOutlined />}
            loading={activity.loading}
            title="Active users"
            value={formatNumber(activity.data?.active_users)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption={`${formatNumber(busiest?.event_count)} events during this hour`}
            icon={<ClockCircleOutlined />}
            loading={activity.loading}
            title="Busiest hour"
            value={formatHour(busiest?.hour)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Sum of events in the selected interval buckets"
            icon={<ThunderboltOutlined />}
            loading={activity.loading}
            title="Events"
            value={formatNumber(totalEvents)}
          />
        </Col>
      </Row>

      <ReportCard
        description="Distinct active users in each interval"
        empty={activity.data?.active_users === 0}
        error={activity.error}
        height={340}
        loading={activity.loading}
        onRetry={filters.refresh}
        title="Active users over time"
      >
        <ActiveUsersChart
          buckets={buckets}
          height={340}
          interval={filters.interval}
        />
      </ReportCard>

      <ReportCard
        description="Events recorded in each interval"
        empty={activity.data?.active_users === 0}
        error={activity.error}
        height={320}
        loading={activity.loading}
        onRetry={filters.refresh}
        title="Hourly activity"
      >
        <HourlyEventsChart
          buckets={buckets}
          height={320}
          interval={filters.interval}
        />
      </ReportCard>
    </div>
  )
}
