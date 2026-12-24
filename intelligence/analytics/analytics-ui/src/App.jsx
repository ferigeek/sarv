import { App as AntApp, ConfigProvider } from 'antd'
import { useMemo } from 'react'
import { RouterProvider } from 'react-router'

import { AuthProvider } from './auth/AuthProvider'
import { router } from './router'
import { ThemeProvider } from './theme/ThemeProvider'
import { getAntdTheme } from './theme/themeTokens'
import { useTheme } from './theme/useTheme'

function ThemedApplication() {
  const { resolvedTheme } = useTheme()
  const themeConfig = useMemo(
    () => getAntdTheme(resolvedTheme),
    [resolvedTheme],
  )

  return (
    <ConfigProvider theme={themeConfig}>
      <AntApp>
        <AuthProvider>
          <RouterProvider router={router} />
        </AuthProvider>
      </AntApp>
    </ConfigProvider>
  )
}

export default function App() {
  return (
    <ThemeProvider>
      <ThemedApplication />
    </ThemeProvider>
  )
}
