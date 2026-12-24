import { apiRequest, jsonBody } from "./client"
import type {
  Gender,
  Page,
  Pageable,
  PostResponse,
  ReactionFilter,
  UserResponse,
  UserStatsResponse,
  UserSummaryResponse,
} from "@/types/api"

export interface UserUpdatePayload {
  displayName: string
  bio?: string | null
  location?: string | null
  profilePictureId?: number | null
  gender: Gender
}

export function getMe(): Promise<UserResponse> {
  return apiRequest("/users/me")
}

export function getMeSummary(): Promise<UserSummaryResponse> {
  return apiRequest("/users/me/summary")
}

export function getUser(userId: number): Promise<UserResponse> {
  return apiRequest(`/users/${userId}`)
}

export function updateMe(payload: UserUpdatePayload): Promise<UserResponse> {
  return apiRequest("/users/me", { method: "PUT", body: jsonBody(payload) })
}

export function searchUsers(
  query: string,
  pageable: Pageable = {}
): Promise<Page<UserSummaryResponse>> {
  return apiRequest("/users", { params: { query, ...pageable } })
}

export function getUserPosts(
  userId: number,
  pageable: Pageable = {}
): Promise<Page<PostResponse>> {
  return apiRequest(`/users/${userId}/posts`, { params: pageable })
}

export function getReactedPosts(
  userId: number,
  filter: ReactionFilter = "ALL",
  pageable: Pageable = {}
): Promise<Page<PostResponse>> {
  return apiRequest(`/users/${userId}/reacted-posts`, {
    params: { filter, ...pageable },
  })
}

export function getUserStats(userId: number): Promise<UserStatsResponse> {
  return apiRequest(`/users/${userId}/stats`)
}
