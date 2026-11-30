import { apiRequest, jsonBody } from "./client"
import { getSessionId } from "@/lib/session"
import { getToken } from "@/lib/token"
import type { Page, Pageable, PostResponse } from "@/types/api"

export type FeedType = "chronological" | "recommended" | "following"

export function getChronologicalFeed(
  pageable: Pageable = {}
): Promise<Page<PostResponse>> {
  return apiRequest("/feed/chronological", { params: pageable })
}

export function getRecommendedFeed(
  pageable: Pageable = {}
): Promise<Page<PostResponse>> {
  return apiRequest("/feed/recommended", { params: pageable })
}

export function getFollowingFeed(
  pageable: Pageable = {}
): Promise<Page<PostResponse>> {
  return apiRequest("/feed/following", { params: pageable })
}

export async function reportFeedDwell(
  feedType: FeedType,
  durationMs: number,
  options: { keepalive?: boolean } = {}
): Promise<void> {
  const body = {
    durationMs,
    feedType,
    sessionId: getSessionId(),
  }

  try {
    if (options.keepalive) {
      const headers: Record<string, string> = {
        "Content-Type": "application/json",
        "X-Session-Id": getSessionId(),
      }
      const token = getToken()
      if (token) headers.Authorization = `Bearer ${token}`
      await fetch("/api/feed/dwell", {
        method: "POST",
        headers,
        body: JSON.stringify(body),
        keepalive: true,
      })
      return
    }

    await apiRequest("/feed/dwell", {
      method: "POST",
      body: jsonBody(body),
    })
  } catch {
    // Telemetry must never affect the feed.
  }
}
