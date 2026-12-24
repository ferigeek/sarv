import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ApiError } from "@/api/client"
import { LoginPage } from "@/pages/login-page"
import { renderAt } from "@/test/render"

const authMocks = vi.hoisted(() => ({
  login: vi.fn<(username: string, password: string) => Promise<void>>(),
}))

vi.mock("@/auth/auth-context", () => ({
  useAuth: () => ({
    login: authMocks.login,
    user: null,
  }),
}))

describe("login page", () => {
  it("validates before sending credentials", async () => {
    const user = userEvent.setup()
    renderAt("/login", <LoginPage />)

    await user.click(screen.getByRole("button", { name: "Sign in" }))

    expect(
      screen.getByText("Username and password are required.")
    ).toBeInTheDocument()
    expect(authMocks.login).not.toHaveBeenCalled()
  })

  it("shows an invalid credentials message", async () => {
    const user = userEvent.setup()
    authMocks.login.mockRejectedValueOnce(
      new ApiError(401, "Unauthorized", "Bad credentials")
    )
    renderAt("/login", <LoginPage />)

    await user.type(screen.getByLabelText("Username"), "feri")
    await user.type(screen.getByLabelText("Password"), "wrong-password")
    await user.click(screen.getByRole("button", { name: "Sign in" }))

    expect(
      await screen.findByText("Invalid username or password.")
    ).toBeInTheDocument()
  })

  it("navigates home after a successful login", async () => {
    const user = userEvent.setup()
    authMocks.login.mockResolvedValueOnce()
    renderAt("/login", <LoginPage />)

    await user.type(screen.getByLabelText("Username"), "feri")
    await user.type(screen.getByLabelText("Password"), "password1")
    await user.click(screen.getByRole("button", { name: "Sign in" }))

    await waitFor(() => {
      expect(screen.getByTestId("location")).toHaveTextContent("/")
    })
    expect(authMocks.login).toHaveBeenCalledWith("feri", "password1")
  })
})
