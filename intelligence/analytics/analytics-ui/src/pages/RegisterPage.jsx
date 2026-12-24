import { LockOutlined, UserOutlined } from '@ant-design/icons'
import { Alert, App, Button, Form, Input, Typography } from 'antd'
import { useEffect, useState } from 'react'
import { Link, useNavigate } from 'react-router'

import { getRegistrationStatus } from '../api/auth'
import { useAuth } from '../auth/useAuth'
import { AuthShell } from '../components/AuthShell'

const USERNAME_RULE = /^[a-z0-9_.-]{3,50}$/

export default function RegisterPage() {
  const { register } = useAuth()
  const navigate = useNavigate()
  const { message } = App.useApp()
  const [form] = Form.useForm()
  const [error, setError] = useState(null)
  const [submitting, setSubmitting] = useState(false)
  const [checking, setChecking] = useState(true)

  useEffect(() => {
    let active = true
    getRegistrationStatus()
      .then((status) => {
        if (active && !status.open) navigate('/login', { replace: true })
      })
      .catch(() => {
        if (active) setError('Unable to check registration availability')
      })
      .finally(() => {
        if (active) setChecking(false)
      })
    return () => {
      active = false
    }
  }, [navigate])

  async function handleSubmit(values) {
    setError(null)
    setSubmitting(true)
    try {
      await register({
        username: values.username,
        password: values.password,
      })
      message.success('Account created')
      navigate('/', { replace: true })
    } catch (requestError) {
      setError(requestError.message || 'Unable to create the account')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthShell
      title="Create an account"
      subtitle="Register a dashboard account to access the platform reports."
      footer={
        <Typography.Text type="secondary">
          Already registered? <Link to="/login">Sign in</Link>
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
        form={form}
        layout="vertical"
        onFinish={handleSubmit}
        requiredMark={false}
      >
        <Form.Item
          label="Username"
          name="username"
          rules={[
            { required: true, message: 'Choose a username' },
            {
              pattern: USERNAME_RULE,
              message:
                'Use 3-50 lowercase letters, digits, dots, underscores, or hyphens',
            },
          ]}
        >
          <Input
            autoComplete="username"
            prefix={<UserOutlined />}
            placeholder="analyst"
            size="large"
          />
        </Form.Item>

        <Form.Item
          label="Password"
          name="password"
          rules={[
            { required: true, message: 'Choose a password' },
            { min: 8, message: 'Use at least 8 characters' },
          ]}
        >
          <Input.Password
            autoComplete="new-password"
            prefix={<LockOutlined />}
            placeholder="At least 8 characters"
            size="large"
          />
        </Form.Item>

        <Form.Item
          dependencies={['password']}
          label="Confirm password"
          name="confirmPassword"
          rules={[
            { required: true, message: 'Repeat the password' },
            ({ getFieldValue }) => ({
              validator(_, value) {
                if (!value || getFieldValue('password') === value) {
                  return Promise.resolve()
                }
                return Promise.reject(new Error('Passwords do not match'))
              },
            }),
          ]}
        >
          <Input.Password
            autoComplete="new-password"
            prefix={<LockOutlined />}
            placeholder="Repeat the password"
            size="large"
          />
        </Form.Item>

        <Button
          block
          disabled={checking}
          htmlType="submit"
          loading={submitting || checking}
          size="large"
          type="primary"
        >
          Create account
        </Button>
      </Form>
    </AuthShell>
  )
}
