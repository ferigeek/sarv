import { ClockCircleOutlined, EyeOutlined, FieldTimeOutlined } from '@ant-design/icons'
import { Col, Row, Segmented, Typography } from 'antd'
import { useState } from 'react'

import { getFeedViewingTime, getViewingTime } from '../api/analytics'
import { ViewingSourceChart } from '../charts/ViewingSourceChart'
import { ViewingTimeChart } from '../charts/ViewingTimeChart'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { ViewingSourceSummary } from '../components/ViewingSourceSummary'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import {
  formatDuration,
  formatNumber,
  formatRangeLabel,
} from '../utils/format'

const SOURCE_OPTIONS = [
  { value: 'ALL', label: 'All sources' },
  { value: 'FEED', label: 'Feed' },
  { value: 'DETAIL', label: 'Detail' },
]

export default function ViewingTimePage() {
  const filters = useFilters()
  const [source, setSource] = useState('ALL')
  const apiSource = source === 'ALL' ? null : source
  const key = [
    filters.startIso,
    filters.endIso,
    filters.interval,
    filters.refreshKey,
    apiSource,
  ]
  const viewing = useReport(
    (signal) => getViewingTime(filters, apiSource, signal),
    key,
  )
  const feedViewing = useReport(
    (signal) => getFeedViewingTime(filters, signal),
    key,
  )

  const overall = viewing.data?.overall
  const samples = overall?.samples ?? 0
  const average = overall?.average_duration_ms
  const totalDuration =
    average === null || average === undefined ? null : average * samples
  const isEmpty = viewing.data && samples === 0
  const feedOverall = feedViewing.data?.overall
  const feedIsEmpty = feedViewing.data && feedOverall?.samples === 0

  return (
    <div className="page-stack">
      <PageTitle
        description="Average post viewing duration, samples, and source split."
        extra={
          <div className="viewing-filter">
            <Segmented
              aria-label="Viewing source"
              options={SOURCE_OPTIONS}
              value={source}
              onChange={setSource}
            />
            <Typography.Text type="secondary">
              {formatRangeLabel(filters.start, filters.end)}
            </Typography.Text>
          </div>
        }
        title="Viewing time"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Average across valid viewing samples"
            icon={<EyeOutlined />}
            loading={viewing.loading}
            title="Average duration"
            value={formatDuration(average)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="VIEW_POST events with a valid duration"
            icon={<FieldTimeOutlined />}
            loading={viewing.loading}
            title="Viewing samples"
            value={formatNumber(samples)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Average duration multiplied by samples"
            icon={<ClockCircleOutlined />}
            loading={viewing.loading}
            title="Total watched time"
            value={formatDuration(totalDuration)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption={`${formatNumber(
              feedOverall?.samples,
            )} completed feed sessions`}
            icon={<ClockCircleOutlined />}
            loading={feedViewing.loading}
            title="Average feed session"
            value={formatDuration(feedOverall?.average_duration_ms)}
          />
        </Col>
      </Row>

      <Row gutter={[16, 16]}>
        <Col lg={16} xs={24}>
          <ReportCard
            description="Average duration in each interval"
            empty={isEmpty}
            error={viewing.error}
            height={320}
            loading={viewing.loading}
            onRetry={filters.refresh}
            title="Average duration over time"
          >
            <ViewingTimeChart
              buckets={viewing.data?.buckets ?? []}
              height={320}
              interval={filters.interval}
            />
          </ReportCard>
        </Col>
        <Col lg={8} xs={24}>
          <ReportCard
            description="Average duration by metadata source"
            empty={isEmpty}
            error={viewing.error}
            height={320}
            loading={viewing.loading}
            onRetry={filters.refresh}
            title="Duration by source"
          >
            <ViewingSourceChart
              bySource={viewing.data?.by_source}
              height={260}
            />
          </ReportCard>
        </Col>
      </Row>

      <ReportCard
        description="Average total visible time per completed feed tab visit"
        empty={feedIsEmpty}
        error={feedViewing.error}
        height={320}
        loading={feedViewing.loading}
        onRetry={filters.refresh}
        title="Feed session duration"
      >
        <ViewingTimeChart
          buckets={feedViewing.data?.buckets ?? []}
          height={320}
          interval={filters.interval}
        />
      </ReportCard>

      <ReportCard
        description="Overall and per-source viewing statistics"
        empty={isEmpty}
        error={viewing.error}
        height={180}
        loading={viewing.loading}
        onRetry={filters.refresh}
        title="Source summary"
      >
        <ViewingSourceSummary bySource={viewing.data?.by_source} />
      </ReportCard>
    </div>
  )
}
