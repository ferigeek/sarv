import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it } from "vitest"

import { ThemeProvider, useTheme } from "@/components/theme-provider"

function ThemeControl() {
  const { theme, resolvedTheme, setTheme } = useTheme()
  return (
    <div>
      <p>preference:{theme}</p>
      <p>resolved:{resolvedTheme}</p>
      <button onClick={() => setTheme("dark")}>dark</button>
      <button onClick={() => setTheme("system")}>system</button>
    </div>
  )
}

describe("theme provider", () => {
  it("defaults to the system theme and follows it", () => {
    render(
      <ThemeProvider>
        <ThemeControl />
      </ThemeProvider>
    )

    expect(screen.getByText("preference:system")).toBeInTheDocument()
    expect(screen.getByText("resolved:light")).toBeInTheDocument()
    expect(document.documentElement).toHaveClass("light")
  })

  it("persists and applies an explicit theme", async () => {
    const user = userEvent.setup()
    render(
      <ThemeProvider>
        <ThemeControl />
      </ThemeProvider>
    )

    await user.click(screen.getByRole("button", { name: "dark" }))

    expect(screen.getByText("resolved:dark")).toBeInTheDocument()
    expect(document.documentElement).toHaveClass("dark")
    expect(localStorage.getItem("sarv.theme")).toBe("dark")
  })
})
