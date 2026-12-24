import { Spin } from 'antd'

export function FullPageLoader() {
  return (
    <div className="full-page-loader">
      <Spin size="large" />
    </div>
  )
}
