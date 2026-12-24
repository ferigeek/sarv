import { FileTextOutlined, TagsOutlined, TrophyOutlined } from '@ant-design/icons'
import { Alert, Col, Row, Typography } from 'antd'

import { getTopics } from '../api/analytics'
import { TopicsChart } from '../charts/TopicsChart'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import { formatNumber, formatRangeLabel, formatScore } from '../utils/format'

const TOPIC_LIMIT = 20

export default function TopicsPage() {
  const filters = useFilters()
  const key = [filters.startIso, filters.endIso, filters.refreshKey]
  const topics = useReport(
    (signal) => getTopics(filters, TOPIC_LIMIT, signal),
    key,
  )

  const terms = topics.data?.topics ?? []
  const topTerm = terms[0]
  const isEmpty = Boolean(topics.data) && terms.length === 0

  return (
    <div className="page-stack">
      <PageTitle
        description="The most distinctive words in posts during the selected range, ranked by aggregate TF-IDF."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="Post topics"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Non-empty, non-deleted posts analyzed"
            icon={<FileTextOutlined />}
            loading={topics.loading}
            title="Posts analyzed"
            value={formatNumber(topics.data?.post_count)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Highest aggregate TF-IDF score"
            icon={<TagsOutlined />}
            loading={topics.loading}
            title="Dominant term"
            value={topTerm?.term ?? '—'}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Importance across the selected post corpus"
            icon={<TrophyOutlined />}
            loading={topics.loading}
            title="Top term score"
            value={formatScore(topTerm?.score)}
          />
        </Col>
      </Row>

      <ReportCard
        description={`Top ${TOPIC_LIMIT} terms by aggregate TF-IDF score`}
        empty={isEmpty}
        emptyText="No usable post text in this range."
        error={topics.error}
        height={440}
        loading={topics.loading}
        onRetry={filters.refresh}
        title="Topic importance"
      >
        <TopicsChart height={440} topics={terms} />
      </ReportCard>

      {!topics.loading && !topics.error && terms.length > 0 ? (
        <Alert
          description={topics.data?.summary}
          message="Dominant topics"
          showIcon
          type="info"
        />
      ) : null}

      <Typography.Text type="secondary">
        A term scores highly when it recurs within posts and is distinctive
        across the selected corpus. Document frequency shows how many posts
        contain each term.
      </Typography.Text>
    </div>
  )
}
