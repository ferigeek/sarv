import * as React from "react"

import { reportFeedDwell, type FeedType } from "@/api/feed"

const MAX_DURATION_MS = 1_800_000
const MIN_DURATION_MS = 1000

export function useFeedDwell(feedType: FeedType, enabled = true) {
  const accumulatedRef = React.useRef(0)
  const startedAtRef = React.useRef<number | null>(null)
  const feedTypeRef = React.useRef(feedType)
  const enabledRef = React.useRef(enabled)

  const pause = React.useCallback(() => {
    if (startedAtRef.current !== null) {
      accumulatedRef.current += performance.now() - startedAtRef.current
      startedAtRef.current = null
    }
  }, [])

  const start = React.useCallback(() => {
    if (
      enabledRef.current &&
      !document.hidden &&
      startedAtRef.current === null
    ) {
      startedAtRef.current = performance.now()
    }
  }, [])

  const flush = React.useCallback(
    (keepalive = false) => {
      pause()
      const duration = Math.round(
        Math.min(accumulatedRef.current, MAX_DURATION_MS)
      )
      accumulatedRef.current = 0
      if (!enabledRef.current || duration < MIN_DURATION_MS) return
      void reportFeedDwell(feedTypeRef.current, duration, { keepalive })
    },
    [pause]
  )

  React.useEffect(() => {
    enabledRef.current = enabled
    if (!enabled) pause()
    else start()
  }, [enabled, pause, start])

  React.useEffect(() => {
    if (feedTypeRef.current !== feedType) {
      flush()
      feedTypeRef.current = feedType
    }

    pause()
    accumulatedRef.current = 0
    start()

    const handleVisibility = () => {
      if (document.hidden) pause()
      else start()
    }
    const handlePageHide = () => flush(true)

    document.addEventListener("visibilitychange", handleVisibility)
    window.addEventListener("pagehide", handlePageHide)

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility)
      window.removeEventListener("pagehide", handlePageHide)
      flush()
    }
  }, [feedType, flush, pause, start])
}
