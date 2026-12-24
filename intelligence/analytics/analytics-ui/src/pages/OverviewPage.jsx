import {
  ClockCircleOutlined,
  EyeOutlined,
  LineChartOutlined,
  ThunderboltOutlined,
  UserAddOutlined,
} from '@ant-design/icons'
import { Col, Row, Typography } from 'antd'

import { getActivity, getEngagement, getEvents, getFeedViewingTime, getMostActiveUsers, getPeakHours, getTopics, getViewingTime } from '../api/analytics'
import { ActiveUsersChart } from '../charts/ActiveUsersChart'
import { EngagementChart } from '../charts/EngagementChart'
import { EventTopPie } from '../charts/EventTopPie'
import { PeakHoursChart } from '../charts/PeakHoursChart'
import { TopicsChart } from '../charts/TopicsChart'
import { ActiveUsersTable } from '../components/ActiveUsersTable'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { ViewingSourceSummary } from '../components/ViewingSourceSummary'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import { topTopicTerms } from '../utils/topicData'
import {
  formatDuration,
  formatHour,
  formatNumber,
  formatRangeLabel,
} from '../utils/format'
import { buildEventPieData } from '../utils/chartData'

export default function OverviewPage() {
  const filters = useFilters()
  const key = [
    filters.startIso,
    filters.endIso,
    filters.interval,
    filters.refreshKey,
  ]
  const activity = useReport((signal) => getActivity(filters, signal), key)
  const events = useReport((signal) => getEvents(filters, signal), key)
  const engagement = useReport((signal) => getEngagement(filters, signal), key)
  const peak = useReport((signal) => getPeakHours(filters, signal), key)
  const viewing = useReport((signal) => getViewingTime(filters, null, signal), key)
  const feedViewing = useReport(
    (signal) => getFeedViewingTime(filters, signal),
    key,
  )
  const topUsers = useReport(
    (signal) => getMostActiveUsers(filters, 5, signal),
    key,
  )
  const topicKey = [filters.startIso, filters.endIso, filters.refreshKey]
  const topics = useReport(
    (signal) => getTopics(filters, 20, signal),
    topicKey,
  )

  const activityBuckets = activity.data?.buckets ?? []
  const peakHour = peak.data?.peak_hour
  const topTypes = buildEventPieData(events.data?.top_types)
  const overviewTopics = topTopicTerms(topics.data?.topics, 5)
  const busiestCaption = peakHour
    ? `${formatNumber(peakHour.event_count)} events · ${formatNumber(
        peakHour.active_users,
      )} active users`
    : 'No activity in this range'

  return (
    <div className="page-stack">
      <PageTitle
        description="A compact view of platform activity, events, engagement, and top users."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="Overview"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xl={8} xs={24}>
          <KpiCard
            caption="Distinct users in the selected range"
            icon={<LineChartOutlined />}
            loading={activity.loading}
            title="Active users"
            value={formatNumber(activity.data?.active_users)}
          />
        </Col>
        <Col lg={8} sm={12} xl={8} xs={24}>
          <KpiCard
            caption="All recorded user actions"
            icon={<ThunderboltOutlined />}
            loading={events.loading}
            title="Total events"
            value={formatNumber(events.data?.total_events)}
          />
        </Col>
        <Col lg={8} sm={12} xl={8} xs={24}>
          <KpiCard
            caption="Accounts created in the selected range"
            icon={<UserAddOutlined />}
            loading={engagement.loading}
            title="New users"
            value={formatNumber(engagement.data?.totals.new_users)}
          />
        </Col>
        <Col lg={8} sm={12} xl={8} xs={24}>
          <KpiCard
            caption={`${formatNumber(
              feedViewing.data?.overall.samples,
            )} completed feed sessions`}
            icon={<EyeOutlined />}
            loading={feedViewing.loading}
            title="Average feed session"
            value={formatDuration(
              feedViewing.data?.overall.average_duration_ms,
            )}
          />
        </Col>
        <Col lg={8} sm={12} xl={8} xs={24}>
          <KpiCard
            caption={busiestCaption}
            icon={<ClockCircleOutlined />}
            loading={peak.loading}
            title="Busiest hour"
            value={formatHour(peakHour?.hour)}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col lg={16} xs={24}>
          <ReportCard
            description="Distinct active users per interval"
            empty={activity.data?.active_users === 0}
            error={activity.error}
            height={300}
            loading={activity.loading}
            onRetry={filters.refresh}
            title="Active users over time"
          >
            <ActiveUsersChart
              buckets={activityBuckets}
              height={300}
              interval={filters.interval}
            />
          </ReportCard>
        </Col>
        <Col lg={8} xs={24}>
          <ReportCard
            description="Top six event types plus other"
            empty={topTypes.length === 0}
            error={events.error}
            height={300}
            loading={events.loading}
            onRetry={filters.refresh}
            title="Event mix"
          >
            <EventTopPie data={topTypes} height={300} />
          </ReportCard>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col lg={12} xs={24}>
          <ReportCard
            description="Active, new, and returning users"
            empty={
              engagement.data?.totals.active_users === 0 &&
              engagement.data?.totals.new_users === 0
            }
            error={engagement.error}
            height={280}
            loading={engagement.loading}
            onRetry={filters.refresh}
            title="Engagement"
          >
            <EngagementChart
              buckets={engagement.data?.buckets ?? []}
              height={280}
              interval={filters.interval}
            />
          </ReportCard>
        </Col>
        <Col lg={12} xs={24}>
          <ReportCard
            description="Events by UTC hour of day"
            empty={peakHour?.event_count === 0}
            error={peak.error}
            height={280}
            loading={peak.loading}
            onRetry={filters.refresh}
            title="Peak hours"
          >
            <PeakHoursChart
              buckets={peak.data?.buckets ?? []}
              height={280}
              peakHour={peakHour?.hour}
            />
          </ReportCard>
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col lg={14} xs={24}>
          <ReportCard
            description="Top five users by event count"
            empty={topUsers.data?.users.length === 0}
            error={topUsers.error}
            height={260}
            loading={topUsers.loading}
            onRetry={filters.refresh}
            title="Most active users"
          >
            <ActiveUsersTable
              compact
              loading={topUsers.loading}
              users={topUsers.data?.users ?? []}
            />
          </ReportCard>
        </Col>
        <Col lg={10} xs={24}>
          <ReportCard
            description="Average viewing duration by source"
            empty={viewing.data?.overall.samples === 0}
            error={viewing.error}
            height={260}
            loading={viewing.loading}
            onRetry={filters.refresh}
            title="Viewing sources"
          >
            <ViewingSourceSummary
              bySource={viewing.data?.by_source}
            />
          </ReportCard>
        </Col>
      </Row>

      <ReportCard
        description="Top five post terms by aggregate TF-IDF score"
        empty={overviewTopics.length === 0}
        emptyText="No usable post text in this range."
        error={topics.error}
        height={280}
        loading={topics.loading}
        onRetry={filters.refresh}
        title="Post topics"
      >
        <TopicsChart height={280} topics={overviewTopics} />
      </ReportCard>
    </div>
  )
}
