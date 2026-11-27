import { afterEach, describe, expect, it, vi } from "vitest"

import { ApiError, apiRequest, setOnSessionExpired } from "@/api/client"
import { getSessionId } from "@/lib/session"
import { clearToken, getToken, setToken } from "@/lib/token"

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json" },
  })
}

afterEach(() => {
  setOnSessionExpired(null)
})

describe("api client", () => {
  it("adds authorization, session, and query parameters", async () => {
    setToken("token-123")
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(jsonResponse({ ok: true }))

    await apiRequest("/feeds", { params: { page: 2, empty: "" } })

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("/api/feeds?page=2")
    const headers = new Headers(init?.headers)
    expect(headers.get("Authorization")).toBe("Bearer token-123")
    expect(headers.get("X-Session-Id")).toBe(getSessionId())
  })

  it("normalizes ProblemDetail responses into ApiError", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      jsonResponse(
        {
          type: "about:blank",
          title: "Bad Request",
          status: 400,
          detail: "content: size must be between 2 and 280",
          instance: "/api/posts",
        },
        400
      )
    )

    await expect(
      apiRequest("/posts", { method: "POST" })
    ).rejects.toMatchObject({
      status: 400,
      detail: "content: size must be between 2 and 280",
    } satisfies Partial<ApiError>)
  })

  it("clears the token and invokes the expiration handler on 401", async () => {
    setToken("expired")
    const onExpired = vi.fn()
    setOnSessionExpired(onExpired)
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 401 })
    )

    await expect(apiRequest("/users/me/summary")).rejects.toMatchObject({
      status: 401,
    })
    expect(getToken()).toBeNull()
    expect(onExpired).toHaveBeenCalledOnce()
  })

  it("supports no-content responses", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response(null, { status: 204 })
    )
    await expect(apiRequest("/reactions")).resolves.toBeUndefined()
  })
})

describe("local persistence", () => {
  it("stores and clears the JWT", () => {
    setToken("abc")
    expect(getToken()).toBe("abc")
    clearToken()
    expect(getToken()).toBeNull()
  })

  it("keeps a stable tab-scoped session id", () => {
    const first = getSessionId()
    const second = getSessionId()
    expect(first).toBe(second)
    expect(sessionStorage.getItem("sarv.session_id")).toBe(first)
  })
})
