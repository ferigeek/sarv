import type { ProblemDetail } from "@/types/api"
import { getSessionId } from "@/lib/session"
import { clearToken, getToken } from "@/lib/token"

export class ApiError extends Error {
  status: number
  title: string
  detail: string
  instance?: string

  constructor(
    status: number,
    title: string,
    detail: string,
    instance?: string
  ) {
    super(detail)
    this.name = "ApiError"
    this.status = status
    this.title = title
    this.detail = detail
    this.instance = instance
  }
}

let onSessionExpired: (() => void) | null = null

export function setOnSessionExpired(handler: (() => void) | null): void {
  onSessionExpired = handler
}

function isProblemBody(value: unknown): value is ProblemDetail {
  return Boolean(value && typeof value === "object" && "status" in value)
}

function buildQuery(params?: Record<string, unknown>): string {
  if (!params) return ""
  const query = new URLSearchParams()
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== null && value !== "") {
      query.set(key, String(value))
    }
  }
  const result = query.toString()
  return result ? `?${result}` : ""
}

export function expireSession(): void {
  clearToken()
  onSessionExpired?.()
}

export async function apiRequest<T>(
  path: string,
  init: RequestInit & {
    params?: Record<string, unknown>
    body?: BodyInit | null
  } = {}
): Promise<T> {
  const { params, body, headers: initHeaders, ...requestInit } = init
  const headers = new Headers(initHeaders)
  const token = getToken()

  if (token) headers.set("Authorization", `Bearer ${token}`)
  try {
    headers.set("X-Session-Id", getSessionId())
  } catch {
    // Telemetry metadata is best effort.
  }
  if (body && !(body instanceof FormData) && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json")
  }

  let response: Response
  try {
    response = await fetch(`/api${path}${buildQuery(params)}`, {
      ...requestInit,
      headers,
      body,
    })
  } catch (error) {
    if (error instanceof DOMException && error.name === "AbortError")
      throw error
    throw new ApiError(0, "Network error", "Could not reach Sarv.")
  }

  if (!response.ok) {
    let payload: unknown = null
    try {
      payload = await response.json()
    } catch {
      // Spring Security authentication failures can have an empty body.
    }

    if (
      response.status === 401 ||
      (response.status === 403 && !isProblemBody(payload))
    ) {
      expireSession()
    }

    if (isProblemBody(payload)) {
      throw new ApiError(
        payload.status ?? response.status,
        payload.title || response.statusText,
        payload.detail || payload.title || response.statusText,
        payload.instance
      )
    }

    throw new ApiError(
      response.status,
      response.statusText || "Request failed",
      response.statusText || "The request could not be completed."
    )
  }

  if (response.status === 204) return undefined as T
  const contentType = response.headers.get("content-type") ?? ""
  return (
    contentType.includes("application/json")
      ? await response.json()
      : await response.text()
  ) as T
}

export function jsonBody(value: unknown): string {
  return JSON.stringify(value)
}
