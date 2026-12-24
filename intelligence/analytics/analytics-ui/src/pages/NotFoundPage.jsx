import { Button, Result } from 'antd'
import { useNavigate } from 'react-router'

export default function NotFoundPage() {
  const navigate = useNavigate()

  return (
    <div className="not-found-page">
      <Result
        status="404"
        title="Page not found"
        subTitle="The dashboard page you requested does not exist."
        extra={
          <Button type="primary" onClick={() => navigate('/')}>
            Back to overview
          </Button>
        }
      />
    </div>
  )
}
