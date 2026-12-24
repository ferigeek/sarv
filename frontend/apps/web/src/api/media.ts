import { apiRequest, expireSession } from "./client"
import type { MediaMetadataResponse, MediaResponse } from "@/types/api"
import { getSessionId } from "@/lib/session"
import { getToken } from "@/lib/token"

export type UploadProgressHandler = (progress: number) => void

export function uploadMedia(
  file: File,
  onProgress?: UploadProgressHandler
): Promise<MediaResponse> {
  return new Promise((resolve, reject) => {
    const request = new XMLHttpRequest()
    const form = new FormData()
    form.append("file", file)

    request.open("POST", "/api/media")
    const token = getToken()
    if (token) request.setRequestHeader("Authorization", `Bearer ${token}`)
    try {
      request.setRequestHeader("X-Session-Id", getSessionId())
    } catch {
      // Best effort.
    }

    request.upload.onprogress = (event) => {
      if (event.lengthComputable && onProgress) {
        onProgress(Math.min(event.loaded / event.total, 1))
      }
    }

    request.onerror = () => reject(new Error("Media upload failed."))
    request.onabort = () =>
      reject(new DOMException("Upload cancelled", "AbortError"))
    request.onload = () => {
      if (request.status >= 200 && request.status < 300) {
        try {
          resolve(JSON.parse(request.responseText) as MediaResponse)
        } catch {
          reject(new Error("The upload response was invalid."))
        }
        return
      }

      if (
        request.status === 401 ||
        (request.status === 403 && !request.responseText.trim())
      ) {
        expireSession()
      }
      try {
        const problem = JSON.parse(request.responseText) as { detail?: string }
        reject(new Error(problem.detail || "Media upload failed."))
      } catch {
        reject(new Error("Media upload failed."))
      }
    }

    request.send(form)
  })
}

export async function getMediaBlob(mediaId: number): Promise<Blob> {
  const response = await fetch(`/api/media/${mediaId}`, {
    headers: buildMediaHeaders(),
  })
  if (!response.ok) throw new Error("Media could not be loaded.")
  return response.blob()
}

export function getMediaMetadata(
  mediaId: number
): Promise<MediaMetadataResponse> {
  return apiRequest(`/media/${mediaId}/metadata`)
}

export function mediaUrl(mediaId: number): string {
  return `/api/media/${mediaId}`
}

function buildMediaHeaders(): HeadersInit {
  const headers: Record<string, string> = {}
  const token = getToken()
  if (token) headers.Authorization = `Bearer ${token}`
  try {
    headers["X-Session-Id"] = getSessionId()
  } catch {
    // Best effort.
  }
  return headers
}
