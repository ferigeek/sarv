import { apiRequest } from "./client"
import type { HotTopicsResponse } from "@/types/api"

export function getHotTopics(signal?: AbortSignal): Promise<HotTopicsResponse> {
  return apiRequest("/topics/hot", { signal })
}
