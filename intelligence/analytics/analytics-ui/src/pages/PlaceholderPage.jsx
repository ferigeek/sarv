import { Card, Empty } from 'antd'

import { PageTitle } from '../components/PageTitle'

export default function PlaceholderPage({ title, description }) {
  return (
    <div className="page-stack">
      <PageTitle description={description} title={title} />
      <Card>
        <Empty description={`${title} is being connected to the analytics API.`} />
      </Card>
    </div>
  )
}
