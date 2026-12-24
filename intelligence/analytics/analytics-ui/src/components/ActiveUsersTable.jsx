import { Table, Typography } from 'antd'

import { formatNumber } from '../utils/format'

const COLUMNS = [
  {
    title: '#',
    dataIndex: 'rank',
    key: 'rank',
    width: 56,
  },
  {
    title: 'User',
    dataIndex: 'username',
    key: 'username',
    render: (value, record) => (
      <div className="active-user-cell">
        <Typography.Text strong>{value}</Typography.Text>
        <Typography.Text type="secondary" className="active-user-display">
          {record.display_name}
        </Typography.Text>
      </div>
    ),
  },
  {
    align: 'right',
    title: 'Events',
    dataIndex: 'event_count',
    key: 'event_count',
    width: 120,
    render: (value) => <Typography.Text strong>{formatNumber(value)}</Typography.Text>,
  },
]

export function ActiveUsersTable({ users = [], loading = false, compact = false }) {
  const dataSource = users.map((user, index) => ({
    ...user,
    rank: index + 1,
  }))

  return (
    <Table
      columns={COLUMNS}
      dataSource={dataSource}
      loading={loading}
      pagination={
        compact
          ? false
          : {
              pageSize: 10,
              showSizeChanger: false,
            }
      }
      rowKey="user_id"
      scroll={{ x: 420 }}
      size={compact ? 'small' : 'middle'}
    />
  )
}
