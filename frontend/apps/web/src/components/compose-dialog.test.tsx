import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { describe, expect, it, vi } from "vitest"

import { ComposeDialog } from "@/components/compose-dialog"

const apiMocks = vi.hoisted(() => ({
  createPost: vi.fn(),
  quotePost: vi.fn(),
  getPostAuthor: vi.fn(),
  uploadMedia: vi.fn(),
}))

vi.mock("@/api/posts", () => ({
  createPost: apiMocks.createPost,
  quotePost: apiMocks.quotePost,
  getPostAuthor: apiMocks.getPostAuthor,
}))

vi.mock("@/api/media", () => ({
  uploadMedia: apiMocks.uploadMedia,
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

describe("compose dialog", () => {
  it("publishes trimmed text as a normal post", async () => {
    const user = userEvent.setup()
    const onCreated = vi.fn()
    const onOpenChange = vi.fn()
    apiMocks.createPost.mockResolvedValue({ id: 5 })

    render(
      <ComposeDialog open onOpenChange={onOpenChange} onCreated={onCreated} />
    )

    await user.type(
      screen.getByPlaceholderText("What's happening?"),
      "  Hello Sarv  "
    )
    await user.click(screen.getByRole("button", { name: "Post" }))

    await waitFor(() =>
      expect(apiMocks.createPost).toHaveBeenCalledWith({
        postCategory: "NORMAL",
        content: "Hello Sarv",
        mediaId: null,
        parentId: null,
        repostOfId: null,
      })
    )
    expect(onCreated).toHaveBeenCalledWith({ id: 5 })
    expect(onOpenChange).toHaveBeenCalledWith(false)
  })

  it("keeps an empty post disabled and counts the remaining characters", async () => {
    const user = userEvent.setup()
    render(<ComposeDialog open onOpenChange={vi.fn()} />)

    const submit = screen.getByRole("button", { name: "Post" })
    expect(submit).toBeDisabled()
    expect(screen.getByText("280")).toBeInTheDocument()

    await user.type(screen.getByPlaceholderText("What's happening?"), "Hi")
    expect(screen.getByText("278")).toBeInTheDocument()
    expect(submit).toBeEnabled()
  })

  it("requires a reply parent through the comment payload", async () => {
    const user = userEvent.setup()
    apiMocks.createPost.mockResolvedValue({ id: 6 })
    render(
      <ComposeDialog open onOpenChange={vi.fn()} mode="comment" parentId={10} />
    )

    await user.type(screen.getByPlaceholderText("Post your reply"), "Reply")
    await user.click(screen.getByRole("button", { name: "Reply" }))

    await waitFor(() =>
      expect(apiMocks.createPost).toHaveBeenCalledWith(
        expect.objectContaining({ postCategory: "COMMENT", parentId: 10 })
      )
    )
  })
})
