const SESSION_KEY = "sarv.session_id"

let fallbackSessionId: string | null = null

function newSessionId(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID()
  }

  return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, (char) => {
    const random = Math.floor(Math.random() * 16)
    const value = char === "x" ? random : (random & 0x3) | 0x8
    return value.toString(16)
  })
}

export function getSessionId(): string {
  try {
    const stored = sessionStorage.getItem(SESSION_KEY)
    if (stored) return stored

    const id = newSessionId()
    sessionStorage.setItem(SESSION_KEY, id)
    return id
  } catch {
    fallbackSessionId ??= newSessionId()
    return fallbackSessionId
  }
}
