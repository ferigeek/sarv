import { request } from './client'

export function login(credentials) {
  return request('/api/auth/login', {
    method: 'POST',
    body: credentials,
    auth: false,
  })
}

export function getRegistrationStatus() {
  return request('/api/auth/registration-status', { auth: false })
}

export function register(credentials) {
  return request('/api/auth/register', {
    method: 'POST',
    body: credentials,
    auth: false,
  })
}

export function me() {
  return request('/api/auth/me')
}
