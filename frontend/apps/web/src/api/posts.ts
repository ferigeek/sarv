import { apiRequest, jsonBody } from "./client"
import type {
  CommentSort,
  Page,
  Pageable,
  PostCategory,
  PostResponse,
  UserSummaryResponse,
} from "@/types/api"
import { getSessionId } from "@/lib/session"
import { getToken } from "@/lib/token"

export interface PostCreatePayload {
  postCategory: PostCategory
  content?: string | null
  mediaId?: number | null
  parentId?: number | null
  repostOfId?: number | null
}

export function getPost(postId: number): Promise<PostResponse> {
  return apiRequest(`/posts/${postId}`)
}

export function getPostPreview(postId: number): Promise<PostResponse> {
  return apiRequest(`/posts/${postId}/preview`)
}

export function createPost(payload: PostCreatePayload): Promise<PostResponse> {
  return apiRequest("/posts", { method: "POST", body: jsonBody(payload) })
}

export function updatePost(
  postId: number,
  payload: { content?: string | null; mediaId?: number | null }
): Promise<PostResponse> {
  return apiRequest(`/posts/${postId}`, {
    method: "PUT",
    body: jsonBody(payload),
  })
}

export function deletePost(postId: number): Promise<void> {
  return apiRequest(`/posts/${postId}`, { method: "DELETE" })
}

export function repostPost(postId: number): Promise<PostResponse> {
  return createPost({
    postCategory: "REPOST",
    content: null,
    mediaId: null,
    parentId: null,
    repostOfId: postId,
  })
}

export function quotePost(
  postId: number,
  payload: { content?: string | null; mediaId?: number | null }
): Promise<PostResponse> {
  return createPost({
    postCategory: "QUOTE",
    content: payload.content ?? null,
    mediaId: payload.mediaId ?? null,
    parentId: null,
    repostOfId: postId,
  })
}

export function searchPosts(
  query: string,
  pageable: Pageable = {}
): Promise<Page<PostResponse>> {
  return apiRequest("/posts/search", { params: { query, ...pageable } })
}

export function getPostAuthor(postId: number): Promise<UserSummaryResponse> {
  return apiRequest(`/posts/${postId}/author`)
}

export type DwellSource = "DETAIL" | "FEED"

export interface PostDwellPayload {
  durationMs: number
  source?: DwellSource
  sessionId?: string
}

export async function reportPostDwell(
  postId: number,
  payload: PostDwellPayload,
  options: { keepalive?: boolean } = {}
): Promise<void> {
  const body = {
    durationMs: payload.durationMs,
    sessionId: payload.sessionId ?? getSessionId(),
    source: payload.source ?? null,
  }

  try {
    if (options.keepalive) {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
      }
      const token = getToken()
      if (token) headers.Authorization = `Bearer ${token}`
      try {
        headers["X-Session-Id"] = getSessionId()
      } catch {
        // The session is already present in the body.
      }
      await fetch(`/api/posts/${postId}/dwell`, {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        keepalive: true,
      })
      return
    }

    await apiRequest(`/posts/${postId}/dwell`, {
      method: "POST",
      body: jsonBody(body),
    })
  } catch {
    // Telemetry must never affect the reading experience.
  }
}

export function getComments(
  postId: number,
  sortBy: CommentSort = "NEWEST",
  pageable: Pageable = {}
): Promise<Page<PostResponse>> {
  return apiRequest(`/posts/${postId}/comments`, {
    params: { sortBy, ...pageable },
  })
}
