import { act, render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { HotTopicsResponse } from "@/types/api"

const apiMocks = vi.hoisted(() => ({
  getHotTopics: vi.fn(),
}))

vi.mock("@/api/topics", () => ({
  getHotTopics: apiMocks.getHotTopics,
}))

import { HotTopicsWidget } from "@/components/hot-topics-widget"

function setWideViewport(matches: boolean) {
  vi.mocked(window.matchMedia).mockImplementation(
    (query) =>
      ({
        matches,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      }) as MediaQueryList
  )
}

function response(topics: HotTopicsResponse["topics"]): HotTopicsResponse {
  return { topics }
}

describe("hot topics widget", () => {
  beforeEach(() => {
    apiMocks.getHotTopics.mockReset()
    setWideViewport(true)
  })

  it("shows a loading state and then the ranked topics", async () => {
    let resolveResponse: (value: HotTopicsResponse) => void = () => {}
    apiMocks.getHotTopics.mockReturnValue(
      new Promise((resolve) => {
        resolveResponse = resolve
      })
    )

    render(<HotTopicsWidget />)

    expect(screen.getByLabelText("Loading hot topics")).toBeInTheDocument()

    await act(async () => {
      resolveResponse(
        response([
          { term: "redis", documentFrequency: 17 },
          { term: "python", documentFrequency: 1 },
        ])
      )
    })

    expect(await screen.findByText("redis")).toBeInTheDocument()
    expect(screen.getByText("17 posts")).toBeInTheDocument()
    expect(screen.getByText("python")).toBeInTheDocument()
    expect(screen.getByText("1 post")).toBeInTheDocument()
  })

  it("shows an empty state when there are no topics", async () => {
    apiMocks.getHotTopics.mockResolvedValue(response([]))

    render(<HotTopicsWidget />)

    expect(await screen.findByText(/No hot topics yet/)).toBeInTheDocument()
  })

  it("shows an error and retries the request", async () => {
    const user = userEvent.setup()
    apiMocks.getHotTopics
      .mockRejectedValueOnce(new Error("Analytics service unavailable"))
      .mockResolvedValueOnce(
        response([{ term: "redis", documentFrequency: 17 }])
      )

    render(<HotTopicsWidget />)

    expect(
      await screen.findByText("Analytics service unavailable")
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Try again" }))

    expect(await screen.findByText("redis")).toBeInTheDocument()
    expect(apiMocks.getHotTopics).toHaveBeenCalledTimes(2)
  })

  it("preserves the direction of topic text", async () => {
    apiMocks.getHotTopics.mockResolvedValue(
      response([{ term: "فناوری", documentFrequency: 8 }])
    )

    render(<HotTopicsWidget />)

    expect(await screen.findByText("فناوری")).toHaveAttribute("dir", "auto")
  })

  it("does not fetch or render below the wide breakpoint", async () => {
    setWideViewport(false)

    render(<HotTopicsWidget />)

    expect(
      screen.queryByRole("heading", { name: "Hot topics" })
    ).not.toBeInTheDocument()
    expect(apiMocks.getHotTopics).not.toHaveBeenCalled()
  })
})
