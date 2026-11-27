import { apiRequest, jsonBody } from "./client"
import type { ReactionResponse, ReactionType } from "@/types/api"

export function addReaction(
  postId: number,
  reactionType: ReactionType
): Promise<ReactionResponse> {
  return apiRequest(`/posts/${postId}/reactions`, {
    method: "POST",
    body: jsonBody({ reactionType }),
  })
}

export function getReaction(postId: number): Promise<ReactionResponse> {
  return apiRequest(`/posts/${postId}/reactions`)
}

export function removeReaction(postId: number): Promise<void> {
  return apiRequest(`/posts/${postId}/reactions`, { method: "DELETE" })
}
