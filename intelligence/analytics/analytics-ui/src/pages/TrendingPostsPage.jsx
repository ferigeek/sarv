import { FireOutlined, MessageOutlined, RiseOutlined } from '@ant-design/icons'
import { Col, Row, Table, Tag, Typography } from 'antd'

import { getTrendingPosts } from '../api/analytics'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import {
  formatDateTime,
  formatNumber,
  formatRangeLabel,
} from '../utils/format'

const TRENDING_LIMIT = 20

const COLUMNS = [
  {
    title: '#',
    key: 'rank',
    width: 56,
    render: (_, __, index) => index + 1,
  },
  {
    title: 'Post',
    dataIndex: 'content',
    key: 'content',
    render: (content, post) => (
      <div className="trending-post-cell">
        <Typography.Text ellipsis={{ tooltip: content }} strong>
          {content || '(media post)'}
        </Typography.Text>
        <Typography.Text type="secondary">
          @{post.username} · {formatDateTime(post.created_at)}
        </Typography.Text>
      </div>
    ),
  },
  {
    title: 'Engagement',
    dataIndex: 'engagement_score',
    key: 'engagement_score',
    width: 130,
    sorter: (left, right) => left.engagement_score - right.engagement_score,
    render: (value) => <Tag color="volcano">{formatNumber(value)}</Tag>,
  },
  {
    title: 'Likes',
    dataIndex: 'like_count',
    key: 'like_count',
    width: 90,
    render: formatNumber,
  },
  {
    title: 'Comments',
    dataIndex: 'comment_count',
    key: 'comment_count',
    width: 110,
    render: formatNumber,
  },
  {
    title: 'Views',
    dataIndex: 'view_count',
    key: 'view_count',
    width: 90,
    render: formatNumber,
  },
]

export default function TrendingPostsPage() {
  const filters = useFilters()
  const key = [filters.startIso, filters.endIso, filters.refreshKey]
  const trending = useReport(
    (signal) => getTrendingPosts(filters, TRENDING_LIMIT, signal),
    key,
  )
  const posts = trending.data?.posts ?? []
  const topPost = posts[0]

  return (
    <div className="page-stack">
      <PageTitle
        description="Posts with the highest combined likes, comments, and views in the selected range."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="Trending posts"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Highest combined engagement score"
            icon={<FireOutlined />}
            loading={trending.loading}
            title="Top score"
            value={formatNumber(topPost?.engagement_score)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Posts returned by the leaderboard"
            icon={<MessageOutlined />}
            loading={trending.loading}
            title="Trending posts"
            value={formatNumber(posts.length)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Likes per post across the selected range"
            icon={<RiseOutlined />}
            loading={trending.loading}
            title="Average likes"
            value={
              posts.length
                ? formatNumber(
                    posts.reduce((sum, post) => sum + post.like_count, 0) /
                      posts.length,
                  )
                : '—'
            }
          />
        </Col>
      </Row>

      <ReportCard
        description="Score = likes + comments + views; newest posts win ties"
        empty={Boolean(trending.data) && posts.length === 0}
        emptyText="No posts were published in this range."
        error={trending.error}
        height={440}
        loading={trending.loading}
        onRetry={filters.refresh}
        title="Post engagement leaderboard"
      >
        <Table
          columns={COLUMNS}
          dataSource={posts}
          pagination={{ pageSize: 10, showSizeChanger: false }}
          rowKey="post_id"
          scroll={{ x: 700 }}
        />
      </ReportCard>
    </div>
  )
}
