import {
  DesktopOutlined,
  MoonOutlined,
  SunOutlined,
} from '@ant-design/icons'
import { Segmented, Tooltip } from 'antd'

import { useTheme } from '../theme/useTheme'

export function ThemeSwitcher() {
  const { mode, setMode } = useTheme()

  const options = [
    {
      value: 'system',
      label: (
        <Tooltip title="Follow system theme">
          <span aria-label="Follow system theme">
            <DesktopOutlined />
          </span>
        </Tooltip>
      ),
    },
    {
      value: 'light',
      label: (
        <Tooltip title="Light theme">
          <span aria-label="Light theme">
            <SunOutlined />
          </span>
        </Tooltip>
      ),
    },
    {
      value: 'dark',
      label: (
        <Tooltip title="Dark theme">
          <span aria-label="Dark theme">
            <MoonOutlined />
          </span>
        </Tooltip>
      ),
    },
  ]

  return (
    <Segmented
      aria-label="Theme"
      options={options}
      size="small"
      value={mode}
      onChange={setMode}
    />
  )
}
