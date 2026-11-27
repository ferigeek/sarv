import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { MemoryRouter } from "react-router"
import { describe, expect, it, vi } from "vitest"

import { LocationDisplay } from "@/test/render"
import type { Page, UserSummaryResponse } from "@/types/api"

const apiMocks = vi.hoisted(() => ({
  searchUsers: vi.fn(),
  searchPosts: vi.fn(),
}))

vi.mock("@/api/users", () => ({ searchUsers: apiMocks.searchUsers }))
vi.mock("@/api/posts", () => ({ searchPosts: apiMocks.searchPosts }))

import { SearchDialog } from "@/components/search-dialog"

describe("search dialog", () => {
  it("searches people after the debounce and opens their profile", async () => {
    const user = userEvent.setup()
    apiMocks.searchUsers.mockResolvedValue({
      content: [
        {
          id: 4,
          username: "sara",
          displayName: "Sara Writer",
          profilePictureId: null,
        },
      ],
      page: { size: 5, number: 0, totalElements: 1, totalPages: 1 },
    } satisfies Page<UserSummaryResponse>)
    apiMocks.searchPosts.mockResolvedValue({
      content: [],
      page: { size: 5, number: 0, totalElements: 0, totalPages: 0 },
    })

    render(
      <MemoryRouter>
        <SearchDialog open onOpenChange={vi.fn()} />
        <LocationDisplay />
      </MemoryRouter>
    )

    await user.type(screen.getByPlaceholderText("Search Sarv"), "sara")
    const result = await screen.findByText("Sara Writer")
    await user.click(result)

    expect(screen.getByTestId("location")).toHaveTextContent("/profile/4")
  })

  it("shows an empty prompt before a query is entered", () => {
    render(
      <MemoryRouter>
        <SearchDialog open onOpenChange={vi.fn()} />
      </MemoryRouter>
    )
    expect(screen.getByText(/Find what you.re looking for/)).toBeInTheDocument()
  })
})
