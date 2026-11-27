import { apiRequest, jsonBody } from "./client"
import type {
  Gender,
  UserLoginResponse,
  UserRegisterResponse,
} from "@/types/api"

export interface LoginPayload {
  username: string
  password: string
}

export interface RegisterPayload {
  username: string
  password: string
  confirmPassword: string
  email: string
  displayName: string
  gender: Gender
}

export async function login(payload: LoginPayload): Promise<string> {
  const data = await apiRequest<string | UserLoginResponse>("/auth/login", {
    method: "POST",
    body: jsonBody(payload),
  })
  return typeof data === "string" ? data : data.token
}

export function register(
  payload: RegisterPayload
): Promise<UserRegisterResponse> {
  return apiRequest("/auth/register", {
    method: "POST",
    body: jsonBody(payload),
  })
}
