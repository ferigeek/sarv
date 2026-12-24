import { describe, expect, it, vi } from "vitest"

import { reportPostDwell } from "@/api/posts"
import { setToken } from "@/lib/token"

describe("post dwell reporting", () => {
  it("uses a keepalive request with authentication and telemetry metadata", async () => {
    setToken("jwt-value")
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }))

    await reportPostDwell(
      42,
      { durationMs: 1234, source: "FEED" },
      { keepalive: true }
    )

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("/api/posts/42/dwell")
    expect(init?.keepalive).toBe(true)
    const headers = new Headers(init?.headers)
    expect(headers.get("Authorization")).toBe("Bearer jwt-value")
    expect(headers.get("X-Session-Id")).toBeTruthy()
    expect(JSON.parse(String(init?.body))).toMatchObject({
      durationMs: 1234,
      source: "FEED",
    })
  })

  it("never surfaces telemetry failures", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"))
    await expect(
      reportPostDwell(42, { durationMs: 500, source: "DETAIL" })
    ).resolves.toBeUndefined()
  })
})
