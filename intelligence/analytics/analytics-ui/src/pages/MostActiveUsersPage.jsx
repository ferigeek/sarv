import { SearchOutlined, TrophyOutlined, UserOutlined } from '@ant-design/icons'
import { Col, Input, Row, Typography } from 'antd'
import { useMemo, useState } from 'react'

import { getActivity, getMostActiveUsers } from '../api/analytics'
import { ActiveUsersTable } from '../components/ActiveUsersTable'
import { KpiCard } from '../components/KpiCard'
import { PageTitle } from '../components/PageTitle'
import { ReportCard } from '../components/ReportCard'
import { useFilters } from '../filters/useFilters'
import { useReport } from '../hooks/useReport'
import { formatNumber, formatRangeLabel } from '../utils/format'

export default function MostActiveUsersPage() {
  const filters = useFilters()
  const [query, setQuery] = useState('')
  const key = [
    filters.startIso,
    filters.endIso,
    filters.refreshKey,
  ]
  const leaderboard = useReport(
    (signal) => getMostActiveUsers(filters, 100, signal),
    key,
  )
  const activity = useReport((signal) => getActivity(filters, signal), key)

  const users = useMemo(
    () => leaderboard.data?.users ?? [],
    [leaderboard.data],
  )
  const topUser = users[0]
  const filteredUsers = useMemo(() => {
    const needle = query.trim().toLowerCase()
    if (!needle) return users
    return users.filter(
      (user) =>
        user.username.toLowerCase().includes(needle) ||
        user.display_name.toLowerCase().includes(needle),
    )
  }, [query, users])

  return (
    <div className="page-stack">
      <PageTitle
        description="The users with the highest event counts in the selected range."
        extra={
          <Typography.Text type="secondary">
            {formatRangeLabel(filters.start, filters.end)}
          </Typography.Text>
        }
        title="Most active users"
      />

      <Row gutter={[16, 16]}>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption={
              topUser ? formatNumber(topUser.event_count) + ' events' : 'No activity'
            }
            icon={<TrophyOutlined />}
            loading={leaderboard.loading}
            title="Top user"
            value={topUser?.username ?? '—'}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Distinct users with at least one event in range"
            icon={<UserOutlined />}
            loading={activity.loading}
            title="Active users"
            value={formatNumber(activity.data?.active_users)}
          />
        </Col>
        <Col lg={8} sm={12} xs={24}>
          <KpiCard
            caption="Events attributed to the top user"
            icon={<TrophyOutlined />}
            loading={leaderboard.loading}
            title="Top user events"
            value={formatNumber(topUser?.event_count)}
          />
        </Col>
      </Row>

      <ReportCard
        description="Ranked by event count, up to 100 users"
        empty={users.length === 0}
        error={leaderboard.error}
        extra={
          <Input
            allowClear
            aria-label="Search users"
            className="leaderboard-search"
            placeholder="Search username or name"
            prefix={<SearchOutlined />}
            value={query}
            onChange={(event) => setQuery(event.target.value)}
          />
        }
        height={420}
        loading={leaderboard.loading}
        onRetry={filters.refresh}
        title="Leaderboard"
      >
        <ActiveUsersTable key={query} users={filteredUsers} />
      </ReportCard>
    </div>
  )
}
