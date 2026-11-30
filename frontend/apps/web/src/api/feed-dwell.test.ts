import { describe, expect, it, vi } from "vitest"

import { reportFeedDwell } from "@/api/feed"
import { setToken } from "@/lib/token"

describe("feed dwell reporting", () => {
  it("uses a keepalive request with the feed variant and session", async () => {
    setToken("jwt-value")
    const fetchMock = vi
      .spyOn(globalThis, "fetch")
      .mockResolvedValue(new Response(null, { status: 204 }))

    await reportFeedDwell("following", 4321, { keepalive: true })

    expect(fetchMock).toHaveBeenCalledOnce()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("/api/feed/dwell")
    expect(init?.keepalive).toBe(true)
    const headers = new Headers(init?.headers)
    expect(headers.get("Authorization")).toBe("Bearer jwt-value")
    expect(headers.get("X-Session-Id")).toBeTruthy()
    expect(JSON.parse(String(init?.body))).toMatchObject({
      durationMs: 4321,
      feedType: "following",
    })
  })

  it("never surfaces telemetry failures", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new Error("offline"))
    await expect(reportFeedDwell("recommended", 500)).resolves.toBeUndefined()
  })
})
