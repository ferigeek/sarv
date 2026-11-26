import {
  ClockCircleOutlined,
  TeamOutlined,
  ThunderboltOutlined,
} from '@ant-design/icons'
import { Col, Row, Typography } from 'antd'

import { getPeakHours } from '../api/analytics'
import { PeakHoursChart } from '../charts/PeakHoursChart'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import { formatHour, formatNumber, formatRangeLabel } from '../utils/format'

export default function PeakHoursPage() {
  const filters = useFilters()
  const key = [
    filters.startIso,
    filters.endIso,
    filters.refreshKey,
  ]
  const peak = useReport((signal) => getPeakHours(filters, signal), key)
  const peakHour = peak.data?.peak_hour
  const isEmpty = peak.data && peakHour?.event_count === 0

  return (
    <div className="page-stack">
      <PageTitle
        description="The hourly distribution of events and active users in UTC."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="Peak hours"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Hour with the most events in the selected range"
            icon={<ClockCircleOutlined />}
            loading={peak.loading}
            title="Busiest hour"
            value={formatHour(peakHour?.hour)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Events recorded during the peak hour"
            icon={<ThunderboltOutlined />}
            loading={peak.loading}
            title="Events at peak"
            value={formatNumber(peakHour?.event_count)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Distinct users active during the peak hour"
            icon={<TeamOutlined />}
            loading={peak.loading}
            title="Active users at peak"
            value={formatNumber(peakHour?.active_users)}
          />
        </Col>
      </Row>

      <ReportCard
        description="Events and active users for each UTC hour of day"
        empty={isEmpty}
        error={peak.error}
        height={380}
        loading={peak.loading}
        onRetry={filters.refresh}
        title="Hourly event distribution"
      >
        <PeakHoursChart
          buckets={peak.data?.buckets ?? []}
          height={380}
          peakHour={peakHour?.hour}
        />
      </ReportCard>
    </div>
  )
}
