import { render } from "@testing-library/react"
import { MemoryRouter, Route, Routes, useLocation } from "react-router"
import type { ReactNode } from "react"

import { ThemeProvider } from "@/components/theme-provider"

export function LocationDisplay() {
  const location = useLocation()
  return <p data-testid="location">{location.pathname}</p>
}

export function renderAt(path: string, ui: ReactNode) {
  return render(
    <ThemeProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="*" element={ui} />
        </Routes>
        <LocationDisplay />
      </MemoryRouter>
    </ThemeProvider>
  )
}
