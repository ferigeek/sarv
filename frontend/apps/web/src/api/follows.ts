import { apiRequest } from "./client"
import type { Page, Pageable, UserSummaryResponse } from "@/types/api"

export function getFollowers(
  userId: number,
  pageable: Pageable = {}
): Promise<Page<UserSummaryResponse>> {
  return apiRequest(`/users/${userId}/followers`, { params: pageable })
}

export function getFollowing(
  userId: number,
  pageable: Pageable = {}
): Promise<Page<UserSummaryResponse>> {
  return apiRequest(`/users/${userId}/following`, { params: pageable })
}

export function follow(userId: number): Promise<void> {
  return apiRequest(`/users/${userId}/followers`, { method: "POST" })
}

export function unfollow(userId: number): Promise<void> {
  return apiRequest(`/users/${userId}/followers`, { method: "DELETE" })
}

export function getFollowStatus(
  userId: number
): Promise<{ following: boolean }> {
  return apiRequest(`/users/${userId}/followers/status`)
}
