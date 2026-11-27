import { screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { Outlet, Route, Routes } from "react-router"
import { MemoryRouter } from "react-router"
import { render } from "@testing-library/react"
import { beforeEach, describe, expect, it, vi } from "vitest"

import type { Page, PostResponse } from "@/types/api"

const apiMocks = vi.hoisted(() => ({
  recommended: vi.fn(),
  chronological: vi.fn(),
}))

vi.mock("@/api/feed", () => ({
  getRecommendedFeed: apiMocks.recommended,
  getChronologicalFeed: apiMocks.chronological,
}))

vi.mock("@/auth/auth-context", () => ({
  useAuth: () => ({
    user: {
      id: 1,
      username: "feri",
      displayName: "Feri",
      profilePictureId: null,
    },
  }),
}))

vi.mock("@/components/post-card", () => ({
  PostCard: ({ post }: { post: PostResponse }) => (
    <article data-testid={`post-${post.id}`}>{post.content}</article>
  ),
}))

import { FeedPage } from "@/pages/feed-page"

function page(
  content: PostResponse[],
  number = 0,
  totalPages = content.length ? 1 : 0
): Page<PostResponse> {
  return {
    content,
    page: { size: 20, number, totalElements: content.length, totalPages },
  }
}

function post(id: number, content: string): PostResponse {
  return {
    id,
    userId: 2,
    postCategory: "NORMAL",
    content,
    createdAt: "2026-11-27T10:00:00Z",
    updatedAt: null,
    mediaId: null,
    repostOfId: null,
    parentId: null,
    viewCount: 1,
    likeCount: 2,
    dislikeCount: 0,
    commentCount: 0,
  }
}

function FeedHarness() {
  return (
    <Routes>
      <Route
        element={<Outlet context={{ refreshKey: 0, openComposer: vi.fn() }} />}
      >
        <Route index element={<FeedPage />} />
      </Route>
    </Routes>
  )
}

function renderFeed() {
  return render(
    <MemoryRouter>
      <FeedHarness />
    </MemoryRouter>
  )
}

describe("feed page", () => {
  beforeEach(() => {
    apiMocks.recommended.mockReset()
    apiMocks.chronological.mockReset()
  })

  it("falls back to chronological posts when recommendations fail", async () => {
    apiMocks.recommended.mockRejectedValue(new Error("recommendation down"))
    apiMocks.chronological.mockResolvedValue(page([post(1, "Latest update")]))

    renderFeed()

    expect(await screen.findByText("Latest update")).toBeInTheDocument()
    expect(apiMocks.chronological).toHaveBeenCalledWith({ page: 0, size: 20 })
  })

  it("falls back when a first-page recommendation is empty", async () => {
    apiMocks.recommended.mockResolvedValue(page([]))
    apiMocks.chronological.mockResolvedValue(
      page([post(2, "Chronological post")])
    )

    renderFeed()

    expect(await screen.findByText("Chronological post")).toBeInTheDocument()
  })

  it("loads the latest feed when its tab is selected", async () => {
    const user = userEvent.setup()
    apiMocks.recommended.mockResolvedValue(page([post(1, "For you post")]))
    apiMocks.chronological.mockResolvedValue(page([post(2, "Newest post")]))

    renderFeed()
    await screen.findByText("For you post")

    await user.click(screen.getByRole("tab", { name: "Latest" }))

    await waitFor(() => {
      expect(screen.getByText("Newest post")).toBeInTheDocument()
    })
    expect(apiMocks.chronological).toHaveBeenCalled()
  })

  it("shows a retryable error when no feed is available", async () => {
    apiMocks.recommended.mockRejectedValue(new Error("offline"))
    apiMocks.chronological.mockRejectedValue(new Error("offline"))

    renderFeed()

    expect(await screen.findByText("offline")).toBeInTheDocument()
    expect(
      screen.getByRole("button", { name: "Try again" })
    ).toBeInTheDocument()
  })
})
