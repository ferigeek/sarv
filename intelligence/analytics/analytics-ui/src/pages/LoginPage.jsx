import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { Alert, App, Button, Form, Input, Typography } from 'antd'
import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'

import { useAuth } from '../auth/useAuth'
import { AuthShell } from '../components/AuthShell'

export default function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const { message } = App.useApp()
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)

  async function handleSubmit(values) {
    setError(null)
    setSubmitting(true)
    try {
      await login(values)
      message.success('Signed in')
      navigate(location.state?.from?.pathname || '/', { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Unable to sign in')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Sign in"
      subtitle="Use your analytics dashboard account to continue."
      footer={
        <Typography.Text type="secondary">
          No account yet? <Link to="/register">Create one</Link>
        </Typography.Text>
      }
    >
      {error ? (
        <Alert
          className="auth-alert"
          message={error}
          showIcon
          type="error"
        />
      ) : null}

      <Form
        autoComplete="on"
        layout="vertical"
        onFinish={handleSubmit}
        requiredMark={false}
      >
        <Form.Item
          label="Username"
          name="username"
          rules={[{ required: true, message: 'Enter your username' }]}
        >
          <Input
            autoComplete="username"
            prefix={<UserOutlined />}
            placeholder="admin"
            size="large"
          />
        </Form.Item>

        <Form.Item
          label="Password"
          name="password"
          rules={[{ required: true, message: 'Enter your password' }]}
        >
          <Input.Password
            autoComplete="current-password"
            prefix={<LockOutlined />}
            placeholder="Your password"
            size="large"
          />
        </Form.Item>

        <Button
          block
          htmlType="submit"
          loading={submitting}
          size="large"
          type="primary"
        >
          Sign in
        </Button>
      </Form>
    </AuthShell>
  )
}
