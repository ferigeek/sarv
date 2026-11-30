import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, describe, expect, it, vi } from "vitest"

import { AuthProvider, useAuth } from "@/auth/auth-context"
import { clearToken, setToken } from "@/lib/token"

function AuthHarness() {
  const { user, ready, login, logout } = useAuth()
  return (
    <div>
      <p>ready:{String(ready)}</p>
      <p>user:{user?.displayName ?? "none"}</p>
      <button onClick={() => void login("feri", "password1")}>login</button>
      <button onClick={logout}>logout</button>
    </div>
  )
}

function response(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

describe("auth provider", () => {
  afterEach(() => {
    vi.restoreAllMocks()
    clearToken()
  })

  it("restores a saved session before reporting ready", async () => {
    setToken("saved-token")
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      response({
        id: 2,
        username: "feri",
        displayName: "Feri",
        profilePictureId: null,
      })
    )

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    )

    await waitFor(() => screen.getByText("ready:true"))
    expect(screen.getByText("user:Feri")).toBeInTheDocument()
  })

  it("retries a transient session-summary failure", async () => {
    setToken("saved-token")
    vi.spyOn(globalThis, "fetch")
      .mockRejectedValueOnce(new TypeError("network unavailable"))
      .mockResolvedValue(
        response({
          id: 2,
          username: "feri",
          displayName: "Feri",
          profilePictureId: null,
        })
      )

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    )

    await waitFor(() => screen.getByText("ready:true"))
    await waitFor(() => screen.getByText("user:Feri"), { timeout: 2_500 })
  })

  it("establishes and clears a session on login and logout", async () => {
    const user = userEvent.setup()
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValueOnce(response({ token: "fresh-token" }))
      .mockResolvedValueOnce(
        response({
          id: 2,
          username: "feri",
          displayName: "Feri",
          profilePictureId: null,
        })
      )

    render(
      <AuthProvider>
        <AuthHarness />
      </AuthProvider>
    )
    await waitFor(() => screen.getByText("ready:true"))

    await user.click(screen.getByRole("button", { name: "login" }))

    await waitFor(() => screen.getByText("user:Feri"))
    expect(fetchMock).toHaveBeenCalledTimes(2)
    expect(localStorage.getItem("sarv.jwt")).toBe("fresh-token")

    await user.click(screen.getByRole("button", { name: "logout" }))
    expect(screen.getByText("user:none")).toBeInTheDocument()
    expect(localStorage.getItem("sarv.jwt")).toBeNull()
  })
})
