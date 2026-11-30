import type { Page, Route } from "@playwright/test"

const user = {
  id: 1,
  username: "feri",
  displayName: "Feri",
  profilePictureId: null,
}

export function post(id: number, content: string) {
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
    viewCount: 12,
    likeCount: 4,
    dislikeCount: 1,
    commentCount: 3,
  }
}

function pageOf(content: ReturnType<typeof post>[]) {
  return {
    content,
    page: {
      size: 20,
      number: 0,
      totalElements: content.length,
      totalPages: content.length ? 1 : 0,
    },
  }
}

export async function mockApi(
  page: Page,
  posts = [post(1, "A calm corner of the internet.")]
) {
  await page.route(
    (url) => url.pathname.startsWith("/api/"),
    async (route: Route) => {
      const request = route.request()
      const url = new URL(request.url())
      const path = url.pathname
      const method = request.method()

      if (path === "/api/auth/login" && method === "POST") {
        return route.fulfill({ json: { token: "test-token" } })
      }
      if (path === "/api/users/me/summary") {
        return route.fulfill({ json: user })
      }
      if (path === "/api/topics/hot") {
        return route.fulfill({
          json: {
            topics: [
              { term: "redis", documentFrequency: 17 },
              { term: "python", documentFrequency: 9 },
            ],
          },
        })
      }
      if (
        path === "/api/feed/recommended" ||
        path === "/api/feed/chronological"
      ) {
        return route.fulfill({ json: pageOf(posts) })
      }
      if (/^\/api\/posts\/\d+(?:\/preview)?$/.test(path) && method === "GET") {
        const postId = Number(path.match(/\/posts\/(\d+)/)?.[1])
        return route.fulfill({
          json:
            posts.find((entry) => entry.id === postId) ??
            post(postId, `Post ${postId}`),
        })
      }
      if (/^\/api\/posts\/\d+\/comments$/.test(path)) {
        return route.fulfill({ json: pageOf([]) })
      }
      if (/^\/api\/posts\/\d+\/author$/.test(path)) {
        return route.fulfill({
          json: {
            id: 2,
            username: "sara",
            displayName: "Sara Writer",
            profilePictureId: null,
          },
        })
      }
      if (/^\/api\/posts\/\d+\/reactions$/.test(path)) {
        if (method === "GET") {
          return route.fulfill({
            json: { likeCount: 4, dislikeCount: 1, userReaction: 0 },
          })
        }
        if (method === "DELETE") {
          return route.fulfill({ status: 204 })
        }
        return route.fulfill({
          json: { likeCount: 5, dislikeCount: 1, userReaction: 1 },
        })
      }
      if (/^\/api\/posts\/\d+\/dwell$/.test(path)) {
        return route.fulfill({ status: 204 })
      }
      if (path === "/api/posts" && method === "POST") {
        return route.fulfill({
          status: 201,
          json: post(99, "Hello from the test"),
        })
      }
      if (path === "/api/users/me") {
        return route.fulfill({
          json: {
            ...user,
            bio: "Building Sarv.",
            gender: "MALE",
            location: "Tehran",
            status: "ACTIVE",
          },
        })
      }
      if (path === "/api/users/1/stats") {
        return route.fulfill({
          json: { userId: 1, followerCount: 7, followingCount: 3 },
        })
      }
      if (path === "/api/users/1/posts" || path === "/api/users/2/posts") {
        return route.fulfill({ json: pageOf(posts) })
      }
      if (path === "/api/users/1/following") {
        return route.fulfill({ json: pageOf([]) })
      }

      return route.fulfill({
        status: 404,
        json: { title: "Not Found", status: 404, detail: "Not mocked" },
      })
    }
  )
}

export async function authenticate(page: Page) {
  await page.addInitScript(() => {
    localStorage.setItem("sarv.jwt", "test-token")
    localStorage.setItem("sarv.theme", "light")
  })
}
