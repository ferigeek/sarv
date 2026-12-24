import { BarChartOutlined, TagsOutlined, ThunderboltOutlined } from '@ant-design/icons'
import { Col, Row, Typography } from 'antd'

import { getEvents } from '../api/analytics'
import { EventTopPie } from '../charts/EventTopPie'
import { EventTrendChart } from '../charts/EventTrendChart'
import { EventTypeBar } from '../charts/EventTypeBar'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import {
  buildEventPieData,
  buildEventTypeData,
} from '../utils/chartData'
import { formatNumber, formatRangeLabel } from '../utils/format'

export default function EventsPage() {
  const filters = useFilters()
  const key = [
    filters.startIso,
    filters.endIso,
    filters.interval,
    filters.refreshKey,
  ]
  const events = useReport((signal) => getEvents(filters, signal), key)

  const byType = buildEventTypeData(events.data?.by_type)
  const topTypes = buildEventPieData(events.data?.top_types)
  const topType = byType[0]
  const hasEvents = (events.data?.total_events ?? 0) > 0

  return (
    <div className="page-stack">
      <PageTitle
        description="Event totals, type breakdown, trends, and the top six event types."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="Event breakdown"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="All recorded user actions in range"
            icon={<ThunderboltOutlined />}
            loading={events.loading}
            title="Total events"
            value={formatNumber(events.data?.total_events)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Event types with at least one occurrence"
            icon={<TagsOutlined />}
            loading={events.loading}
            title="Active event types"
            value={formatNumber(byType.length)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption={
              topType
                ? `${formatNumber(topType.count)} events`
                : 'No events in this range'
            }
            icon={<BarChartOutlined />}
            loading={events.loading}
            title="Most frequent type"
            value={topType?.event_type ?? '—'}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col lg={15} xs={24}>
          <ReportCard
            description="Counts by event type in the selected range"
            empty={!hasEvents}
            error={events.error}
            height={320}
            loading={events.loading}
            onRetry={filters.refresh}
            title="Events by type"
          >
            <EventTypeBar data={byType} height={320} />
          </ReportCard>
        </Col>
        <Col lg={9} xs={24}>
          <ReportCard
            description="Top six types plus other"
            empty={topTypes.length === 0}
            error={events.error}
            height={320}
            loading={events.loading}
            onRetry={filters.refresh}
            title="Top event types"
          >
            <EventTopPie data={topTypes} height={320} />
          </ReportCard>
        </Col>
      </Row>

      <ReportCard
        description="Stacked event counts in each interval"
        empty={!hasEvents}
        error={events.error}
        height={340}
        loading={events.loading}
        onRetry={filters.refresh}
        title="Event counts over time"
      >
        <EventTrendChart
          buckets={events.data?.buckets ?? []}
          height={340}
          interval={filters.interval}
          topTypes={events.data?.top_types ?? []}
        />
      </ReportCard>
    </div>
  )
}
