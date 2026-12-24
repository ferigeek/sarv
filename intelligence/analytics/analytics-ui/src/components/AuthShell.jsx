import { Card, Typography } from 'antd'

import { ThemeSwitcher } from './ThemeSwitcher'

export function AuthShell({ title, subtitle, children, footer }) {
  return (
    <div className="auth-page">
      <div className="auth-theme-switch">
        <ThemeSwitcher />
      </div>

      <div className="auth-panel">
        <div className="auth-brand">
          <span className="auth-brand-mark">
            <span />
            <span />
            <span />
          </span>
          <div>
            <Typography.Title level={3} className="auth-brand-title">
              Sarv Analytics
            </Typography.Title>
            <Typography.Text type="secondary">
              Understand how the platform is used
            </Typography.Text>
          </div>
        </div>

        <Card className="auth-card" variant="borderless">
          <Typography.Title level={4} className="auth-title">
            {title}
          </Typography.Title>
          <Typography.Paragraph type="secondary" className="auth-subtitle">
            {subtitle}
          </Typography.Paragraph>
          {children}
        </Card>

        <div className="auth-footer">{footer}</div>
      </div>
    </div>
  )
}
