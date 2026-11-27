import { apiRequest } from "./client"
import type { Page, Pageable, PostResponse } from "@/types/api"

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
