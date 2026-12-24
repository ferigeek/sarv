import {
  BarChartOutlined,
  ClockCircleOutlined,
  DashboardOutlined,
  EyeOutlined,
  FilterOutlined,
  FireOutlined,
  LineChartOutlined,
  LogoutOutlined,
  MenuOutlined,
  TagsOutlined,
  TeamOutlined,
  TrophyOutlined,
  UserOutlined,
} from '@ant-design/icons'
import {
  Avatar,
  Button,
  Drawer,
  Dropdown,
  Grid,
  Layout,
  Menu,
  Space,
  Tag,
  Tooltip,
  Typography,
  theme as antdTheme,
} from 'antd'
import { useState } from 'react'
import { Outlet, useLocation, useNavigate } from 'react-router'

import { useAuth } from '../auth/useAuth'
import { RangeControls } from './RangeControls'
import { ThemeSwitcher } from './ThemeSwitcher'

const { Header, Sider, Content } = Layout

const MENU_ITEMS = [
  { key: '/', icon: <DashboardOutlined />, label: 'Overview' },
  { key: '/activity', icon: <LineChartOutlined />, label: 'Activity' },
  { key: '/events', icon: <BarChartOutlined />, label: 'Events' },
  { key: '/topics', icon: <TagsOutlined />, label: 'Post topics' },
  {
    key: '/trending-posts',
    icon: <FireOutlined />,
    label: 'Trending posts',
  },
  { key: '/engagement', icon: <TeamOutlined />, label: 'Engagement' },
  { key: '/peak-hours', icon: <ClockCircleOutlined />, label: 'Peak hours' },
  { key: '/viewing-time', icon: <EyeOutlined />, label: 'Viewing time' },
  { key: '/most-active-users', icon: <TrophyOutlined />, label: 'Most active' },
]

const PAGE_TITLES = Object.fromEntries(
  MENU_ITEMS.map((item) => [item.key, item.label]),
)

function selectedKeyFor(pathname) {
  if (pathname === '/') return '/'
  return (
    MENU_ITEMS.find((item) => item.key !== '/' && pathname.startsWith(item.key))
      ?.key || '/'
  )
}

function SidebarContent({ selectedKey, onNavigate, user, onLogout }) {
  const { token } = antdTheme.useToken()

  return (
    <div className="sidebar-content">
      <div className="sidebar-brand">
        <span className="sidebar-brand-mark">
          <img src="/icons/icon_sarv.svg" alt="" />
        </span>
        <div>
          <Typography.Text strong className="sidebar-brand-title">
            Sarv Analytics
          </Typography.Text>
          <Typography.Text type="secondary" className="sidebar-brand-caption">
            Platform insights
          </Typography.Text>
        </div>
      </div>

      <Menu
        className="sidebar-menu"
        mode="inline"
        selectedKeys={[selectedKey]}
        items={MENU_ITEMS}
        onClick={({ key }) => onNavigate(key)}
        style={{ background: 'transparent', borderInlineEnd: 'none' }}
      />

      <div
        className="sidebar-footer"
        style={{ borderTop: `1px solid ${token.colorBorderSecondary}` }}
      >
        <Space size={8} className="sidebar-user">
          <Avatar size="small" icon={<UserOutlined />} />
          <div className="sidebar-user-copy">
            <Typography.Text strong ellipsis>
              {user?.username || 'Analyst'}
            </Typography.Text>
            <Typography.Text type="secondary" className="sidebar-user-role">
              Dashboard account
            </Typography.Text>
          </div>
        </Space>
        <Button
          aria-label="Sign out"
          icon={<LogoutOutlined />}
          onClick={onLogout}
          size="small"
          type="text"
        />
      </div>
    </div>
  )
}

export function DashboardLayout() {
  const { token } = antdTheme.useToken()
  const screens = Grid.useBreakpoint()
  const location = useLocation()
  const navigate = useNavigate()
  const { user, logout } = useAuth()
  const [drawerOpen, setDrawerOpen] = useState(false)
  const [filtersOpen, setFiltersOpen] = useState(false)
  const isDesktop = screens.lg
  const selectedKey = selectedKeyFor(location.pathname)

  function handleNavigate(key) {
    setDrawerOpen(false)
    navigate(key)
  }

  function handleLogout() {
    logout()
    navigate('/login', { replace: true })
  }

  const userMenu = {
    items: [
      {
        key: 'logout',
        icon: <LogoutOutlined />,
        label: 'Sign out',
      },
    ],
    onClick: ({ key }) => {
      if (key === 'logout') handleLogout()
    },
  }

  return (
    <Layout className="app-layout">
      {isDesktop ? (
        <Sider
          width={240}
          theme="light"
          style={{
            background: token.colorBgContainer,
            borderRight: `1px solid ${token.colorBorderSecondary}`,
            height: '100vh',
            position: 'sticky',
            top: 0,
          }}
        >
          <SidebarContent
            selectedKey={selectedKey}
            user={user}
            onLogout={handleLogout}
            onNavigate={handleNavigate}
          />
        </Sider>
      ) : null}

      <Layout>
        <Header
          className="app-header"
          style={{
            background: token.colorBgContainer,
            borderBottom: `1px solid ${token.colorBorderSecondary}`,
          }}
        >
          <Space size={12}>
            {!isDesktop ? (
              <Button
                aria-label="Open navigation"
                icon={<MenuOutlined />}
                onClick={() => setDrawerOpen(true)}
                type="text"
              />
            ) : null}
            <Typography.Text strong className="app-header-title">
              {PAGE_TITLES[selectedKey] || 'Analytics'}
            </Typography.Text>
          </Space>

          <Space size={12} className="app-header-actions">
            {isDesktop ? (
              <RangeControls />
            ) : (
              <Tooltip title="Report filters">
                <Button
                  aria-label="Open report filters"
                  icon={<FilterOutlined />}
                  onClick={() => setFiltersOpen(true)}
                />
              </Tooltip>
            )}
            <Tag className="utc-tag">UTC</Tag>
            <ThemeSwitcher />
            <Dropdown menu={userMenu} placement="bottomRight" trigger={['click']}>
              <Button className="user-menu-button" type="text">
                <Avatar size="small" icon={<UserOutlined />} />
                {screens.sm ? <span>{user?.username}</span> : null}
              </Button>
            </Dropdown>
          </Space>
        </Header>

        <Content className="app-content">
          <div className="app-content-inner">
            <Outlet />
          </div>
        </Content>
      </Layout>

      {!isDesktop ? (
        <Drawer
          placement="left"
          open={drawerOpen}
          size={260}
          onClose={() => setDrawerOpen(false)}
          styles={{
            body: {
              padding: 0,
              background: token.colorBgContainer,
            },
          }}
        >
          <SidebarContent
            selectedKey={selectedKey}
            user={user}
            onLogout={handleLogout}
            onNavigate={handleNavigate}
          />
        </Drawer>
      ) : null}

      {!isDesktop ? (
        <Drawer
          title="Report filters"
          placement="right"
          open={filtersOpen}
          size={320}
          onClose={() => setFiltersOpen(false)}
        >
          <RangeControls vertical />
        </Drawer>
      ) : null}
    </Layout>
  )
}
