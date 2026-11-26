import { Typography } from 'antd'

export function PageTitle({ title, description, extra }) {
  return (
    <div className="page-title">
      <div>
        <Typography.Title level={2} className="page-title-heading">
          {title}
        </Typography.Title>
        {description ? (
          <Typography.Text type="secondary">{description}</Typography.Text>
        ) : null}
      </div>
      {extra ? <div className="page-title-extra">{extra}</div> : null}
    </div>
  )
}
