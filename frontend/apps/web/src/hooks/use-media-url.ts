import * as React from "react"

import { getMediaBlob, getMediaMetadata } from "@/api/media"

export function useMediaUrl(mediaId: number | null | undefined) {
  const [url, setUrl] = React.useState<string | null>(null)
  const [mimeType, setMimeType] = React.useState<string | null>(null)
  const [loading, setLoading] = React.useState(Boolean(mediaId))
  const [error, setError] = React.useState(false)

  React.useEffect(() => {
    if (!mediaId) {
      setUrl(null)
      setMimeType(null)
      setLoading(false)
      setError(false)
      return
    }

    let active = true
    let objectUrl: string | null = null
    setLoading(true)
    setError(false)

    Promise.all([
      getMediaBlob(mediaId),
      getMediaMetadata(mediaId).catch(() => null),
    ])
      .then(([blob, metadata]) => {
        if (!active) return
        objectUrl = URL.createObjectURL(blob)
        setUrl(objectUrl)
        setMimeType(metadata?.mimeType || blob.type || null)
      })
      .catch(() => {
        if (active) {
          setError(true)
          setUrl(null)
        }
      })
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
      if (objectUrl) URL.revokeObjectURL(objectUrl)
    }
  }, [mediaId])

  return { url, mimeType, loading, error }
}
