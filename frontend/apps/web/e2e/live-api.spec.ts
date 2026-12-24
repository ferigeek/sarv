import { expect, test, type APIRequestContext } from "@playwright/test"

const PASSWORD = "LiveTest123!"

function uniqueName(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(16).slice(2, 8)}`
}

async function register(request: APIRequestContext, username: string) {
  const response = await request.post("/api/auth/register", {
    data: {
      username,
      password: PASSWORD,
      confirmPassword: PASSWORD,
      email: `${username}@example.com`,
      displayName: `Live ${username}`,
      gender: "RATHER_NOT_TO_SAY",
    },
  })
  expect(response.ok()).toBeTruthy()
  const body = await response.json()
  return {
    id: body.id as number,
    token: body.token as string,
    headers: { Authorization: `Bearer ${body.token}` },
  }
}

test("register, post, react, follow, media, edit/delete, and feed dwell use the real stack", async ({
  request,
}) => {
  const authorName = uniqueName("e2e-author")
  const readerName = uniqueName("e2e-reader")
  const author = await register(request, authorName)
  const reader = await register(request, readerName)

  const created = await request.post("/api/posts", {
    headers: author.headers,
    data: {
      postCategory: "NORMAL",
      content: `Live stack post ${Date.now()}`,
    },
  })
  expect(created.status()).toBe(201)
  const post = await created.json()

  const reaction = await request.post(`/api/posts/${post.id}/reactions`, {
    headers: reader.headers,
    data: { reactionType: 1 },
  })
  expect(reaction.status()).toBe(200)
  expect((await reaction.json()).userReaction).toBe(1)

  const follow = await request.post(`/api/users/${author.id}/followers`, {
    headers: reader.headers,
  })
  expect(follow.status()).toBe(201)

  const followingFeed = await request.get("/api/feed/following", {
    headers: reader.headers,
    params: { page: 0, size: 20 },
  })
  expect(followingFeed.status()).toBe(200)
  const feed = await followingFeed.json()
  expect(feed.content.map((entry: { id: number }) => entry.id)).toContain(post.id)

  const dwell = await request.post("/api/feed/dwell", {
    headers: {
      ...reader.headers,
      "X-Session-Id": crypto.randomUUID(),
    },
    data: { durationMs: 1500, feedType: "following" },
  })
  expect(dwell.status()).toBe(204)

  const updated = await request.put(`/api/posts/${post.id}`, {
    headers: author.headers,
    data: { content: "Edited live stack post", mediaId: null },
  })
  expect(updated.status()).toBe(200)
  expect((await updated.json()).content).toBe("Edited live stack post")

  const removed = await request.delete(`/api/posts/${post.id}`, {
    headers: author.headers,
  })
  expect(removed.status()).toBe(204)

  const gone = await request.get(`/api/posts/${post.id}`, {
    headers: author.headers,
  })
  expect(gone.status()).toBe(404)

  const png = Buffer.from(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=",
    "base64"
  )
  const upload = await request.post("/api/media", {
    headers: author.headers,
    multipart: {
      file: { name: "pixel.png", mimeType: "image/png", buffer: png },
    },
  })
  expect(upload.status()).toBe(201)
  const media = await upload.json()

  const metadata = await request.get(`/api/media/${media.id}/metadata`, {
    headers: author.headers,
  })
  expect(metadata.status()).toBe(200)
  expect((await metadata.json()).mimeType).toBe("image/png")

  const foreignMediaPost = await request.post("/api/posts", {
    headers: reader.headers,
    data: {
      postCategory: "NORMAL",
      content: null,
      mediaId: media.id,
    },
  })
  expect(foreignMediaPost.status()).toBe(404)

  const mediaPost = await request.post("/api/posts", {
    headers: author.headers,
    data: {
      postCategory: "NORMAL",
      content: null,
      mediaId: media.id,
    },
  })
  expect(mediaPost.status()).toBe(201)
  const mediaPostBody = await mediaPost.json()
  expect(mediaPostBody.mediaId).toBe(media.id)

  const removeMediaPost = await request.delete(`/api/posts/${mediaPostBody.id}`, {
    headers: author.headers,
  })
  expect(removeMediaPost.status()).toBe(204)
})
