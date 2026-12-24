export function chartTheme(resolvedTheme) {
  return {
    type: resolvedTheme === 'dark' ? 'classicDark' : 'classic',
  }
}

export function chartPalette(resolvedTheme) {
  return resolvedTheme === 'dark'
    ? [
        '#2dd4bf',
        '#60a5fa',
        '#fbbf24',
        '#f472b6',
        '#a78bfa',
        '#34d399',
        '#94a3b8',
      ]
    : [
        '#0f766e',
        '#2563eb',
        '#d97706',
        '#db2777',
        '#7c3aed',
        '#059669',
        '#94a3b8',
      ]
}

export const SERIES_COLORS = {
  light: {
    Active: '#0f766e',
    New: '#2563eb',
    Returning: '#d97706',
  },
  dark: {
    Active: '#2dd4bf',
    New: '#60a5fa',
    Returning: '#fbbf24',
  },
}
