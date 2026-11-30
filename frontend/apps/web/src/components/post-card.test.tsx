import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { beforeEach, describe, expect, it, vi } from "vitest"

import { PostCard } from "@/components/post-card"
import { LocationDisplay } from "@/test/render"
import type { PostResponse } from "@/types/api"

const apiMocks = vi.hoisted(() => ({
  getAuthor: vi.fn(),
  getPost: vi.fn(),
  getReaction: vi.fn(),
  addReaction: vi.fn(),
  removeReaction: vi.fn(),
  repost: vi.fn(),
  createPost: vi.fn(),
  quotePost: vi.fn(),
  updatePost: vi.fn(),
  deletePost: vi.fn(),
}))

vi.mock("@/api/posts", () => ({
  getPostPreview: apiMocks.getPost,
  getPostAuthor: apiMocks.getAuthor,
  repostPost: apiMocks.repost,
  createPost: apiMocks.createPost,
  quotePost: apiMocks.quotePost,
  updatePost: apiMocks.updatePost,
  deletePost: apiMocks.deletePost,
}))

vi.mock("@/api/reactions", () => ({
  getReaction: apiMocks.getReaction,
  addReaction: apiMocks.addReaction,
  removeReaction: apiMocks.removeReaction,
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

const post: PostResponse = {
  id: 7,
  userId: 2,
  postCategory: "NORMAL",
  content: "A thoughtful post about building reliable software.",
  createdAt: "2026-11-27T10:00:00Z",
  updatedAt: null,
  mediaId: null,
  repostOfId: null,
  parentId: null,
  viewCount: 12,
  likeCount: 4,
  dislikeCount: 1,
  commentCount: 3,
}

function renderCard({
  card = post,
  detailed = false,
}: {
  card?: PostResponse
  detailed?: boolean
} = {}) {
  return render(
    <MemoryRouter>
      <PostCard post={card} detailed={detailed} />
      <LocationDisplay />
    </MemoryRouter>
  )
}

describe("post card", () => {
  beforeEach(() => {
    apiMocks.getAuthor.mockResolvedValue({
      id: 2,
      username: "writer",
      displayName: "Sara Writer",
      profilePictureId: null,
    })
    apiMocks.getReaction.mockResolvedValue({
      likeCount: 4,
      dislikeCount: 1,
      userReaction: 0,
    })
  })

  it("shows the author, content, and engagement counts", async () => {
    renderCard()

    expect(
      screen.getByText("A thoughtful post about building reliable software.")
    ).toBeInTheDocument()
    expect(await screen.findByText("Sara Writer")).toBeInTheDocument()
    expect(screen.getByText("@writer")).toBeInTheDocument()
    expect(screen.getByText("12")).toBeInTheDocument()
    expect(screen.getByText("3")).toBeInTheDocument()
  })

  it("shows post management only to the post owner", async () => {
    const user = userEvent.setup()
    const { unmount } = renderCard()
    expect(
      screen.queryByRole("button", { name: "Post actions" })
    ).not.toBeInTheDocument()
    unmount()

    renderCard({ card: { ...post, userId: 1 } })
    await user.click(
      await screen.findByRole("button", { name: "Post actions" })
    )
    expect(
      screen.getByRole("menuitem", { name: "Edit post" })
    ).toBeInTheDocument()
    expect(
      screen.getByRole("menuitem", { name: "Delete post" })
    ).toBeInTheDocument()
  })

  it("opens the post from its full-card link without hijacking reactions", async () => {
    const user = userEvent.setup()
    apiMocks.addReaction.mockResolvedValue({
      likeCount: 5,
      dislikeCount: 1,
      userReaction: 1,
    })
    renderCard()

    const postLink = await screen.findByRole("link", {
      name: "View post by Sara Writer",
    })
    expect(screen.getByTestId("location")).toHaveTextContent("/")

    await user.click(screen.getByRole("button", { name: "Like" }))
    expect(screen.getByTestId("location")).toHaveTextContent("/")

    await user.click(postLink)
    expect(screen.getByTestId("location")).toHaveTextContent("/post/7")
  })

  it("keeps the author link independent from the post link", async () => {
    const user = userEvent.setup()
    renderCard()

    await user.click(
      await screen.findByRole("link", {
        name: "View Sara Writer's profile",
      })
    )

    expect(screen.getByTestId("location")).toHaveTextContent("/profile/2")
  })

  it("does not add a self-link on the detailed post view", async () => {
    renderCard({ detailed: true })
    await screen.findByText("Sara Writer")

    expect(
      screen.queryByRole("link", { name: /^View post by/ })
    ).not.toBeInTheDocument()
  })

  it("marks user-written content as automatically bidirectional", async () => {
    const rtlPost: PostResponse = {
      ...post,
      id: 8,
      content: "این یک پست فارسی است.\nThis line remains readable.",
    }
    renderCard({ card: rtlPost })

    const content = await screen.findByText(/این یک پست فارسی است/)
    expect(content).toHaveAttribute("dir", "auto")
    expect(content).toHaveClass("text-start")
    expect(content).toHaveClass("[overflow-wrap:anywhere]")
  })

  it("adds and removes a like using server counts", async () => {
    const user = userEvent.setup()
    apiMocks.addReaction.mockResolvedValue({
      likeCount: 5,
      dislikeCount: 1,
      userReaction: 1,
    })
    apiMocks.removeReaction.mockResolvedValue(undefined)

    renderCard()
    await waitFor(() => expect(apiMocks.getReaction).toHaveBeenCalled())

    const likeButton = screen.getByRole("button", { name: "Like" })
    await user.click(likeButton)

    await waitFor(() =>
      expect(likeButton).toHaveAttribute("aria-pressed", "true")
    )
    expect(apiMocks.addReaction).toHaveBeenCalledWith(7, 1)
    expect(within(likeButton).getByText("5")).toBeInTheDocument()

    await user.click(likeButton)
    expect(apiMocks.removeReaction).toHaveBeenCalledWith(7)
    await waitFor(() =>
      expect(within(likeButton).getByText("4")).toBeInTheDocument()
    )
  })

  it("shows an error when a reaction cannot be saved", async () => {
    const user = userEvent.setup()
    apiMocks.addReaction.mockRejectedValue(
      new Error("Could not update your reaction.")
    )
    renderCard()
    await waitFor(() => expect(apiMocks.getReaction).toHaveBeenCalled())

    await user.click(screen.getByRole("button", { name: "Like" }))

    expect(
      await screen.findByText("Could not update your reaction.")
    ).toBeInTheDocument()
    expect(screen.getByRole("button", { name: "Like" })).toHaveAttribute(
      "aria-pressed",
      "false"
    )
  })

  it("confirms before creating a repost", async () => {
    const user = userEvent.setup()
    apiMocks.repost.mockResolvedValue({
      ...post,
      id: 99,
      postCategory: "REPOST",
    })
    renderCard()

    await user.click(screen.getByRole("button", { name: "Repost" }))
    const dialog = screen.getByRole("dialog")
    expect(within(dialog).getByText("Repost this post?")).toBeInTheDocument()

    await user.click(within(dialog).getByRole("button", { name: "Repost" }))
    await waitFor(() => expect(apiMocks.repost).toHaveBeenCalledWith(7))
  })
})
