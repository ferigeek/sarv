import { theme } from 'antd'

export const THEME_STORAGE_KEY = 'sarv_analytics_theme'

const sharedToken = {
  borderRadius: 12,
  borderRadiusLG: 16,
  fontSize: 14,
  fontFamily:
    "'Inter', system-ui, -apple-system, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif",
}

export function getAntdTheme(resolvedTheme) {
  const dark = resolvedTheme === 'dark'

  return {
    algorithm: dark ? theme.darkAlgorithm : theme.defaultAlgorithm,
    token: {
      ...sharedToken,
      colorPrimary: dark ? '#2dd4bf' : '#0f766e',
      colorInfo: dark ? '#2dd4bf' : '#0f766e',
      colorBgLayout: dark ? '#0b1211' : '#f4f7f6',
      colorBgContainer: dark ? '#121a19' : '#ffffff',
      colorBgElevated: dark ? '#182220' : '#ffffff',
      colorText: dark ? '#e6f4f1' : '#1f2933',
      colorTextSecondary: dark ? '#9fb3ae' : '#5c6b73',
      colorBorderSecondary: dark ? '#24302e' : '#e3e8e6',
    },
    components: {
      Layout: {
        bodyBg: dark ? '#0b1211' : '#f4f7f6',
        headerBg: dark ? '#0f1716' : '#ffffff',
        siderBg: dark ? '#0f1716' : '#ffffff',
      },
      Menu: {
        itemBorderRadius: 8,
        itemMarginInline: 8,
      },
      Card: {
        headerBg: 'transparent',
      },
      Table: {
        headerBg: dark ? '#182220' : '#f7faf9',
      },
    },
  }
}
