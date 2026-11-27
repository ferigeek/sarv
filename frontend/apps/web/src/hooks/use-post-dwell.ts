import * as React from "react"

import { reportPostDwell, type DwellSource } from "@/api/posts"

type DwellOptions = {
  source?: DwellSource
  enabled?: boolean
  minDurationMs?: number
}

const MAX_DURATION_MS = 1_800_000

export function usePostDwell(
  postId: number,
  { source = "FEED", enabled = true, minDurationMs = 1000 }: DwellOptions = {}
) {
  const [target, setTarget] = React.useState<HTMLElement | null>(null)
  const accumulatedRef = React.useRef(0)
  const startedAtRef = React.useRef<number | null>(null)
  const visibleRef = React.useRef(false)
  const enabledRef = React.useRef(enabled)
  const postIdRef = React.useRef(postId)

  React.useEffect(() => {
    enabledRef.current = enabled
  }, [enabled])

  const pause = React.useCallback(() => {
    if (startedAtRef.current !== null) {
      accumulatedRef.current += performance.now() - startedAtRef.current
      startedAtRef.current = null
    }
  }, [])

  const start = React.useCallback(() => {
    if (
      enabledRef.current &&
      visibleRef.current &&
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
      if (!enabledRef.current || duration < minDurationMs) return
      void reportPostDwell(
        postIdRef.current,
        { durationMs: duration, source },
        { keepalive }
      )
    },
    [minDurationMs, pause, source]
  )

  React.useEffect(() => {
    if (!enabled || !target) return

    const handleVisibility = () => {
      if (document.hidden) pause()
      else start()
    }

    const handlePageHide = () => flush(true)

    document.addEventListener("visibilitychange", handleVisibility)
    window.addEventListener("pagehide", handlePageHide)

    if (typeof IntersectionObserver === "undefined") {
      visibleRef.current = true
      start()
    } else {
      const observer = new IntersectionObserver(
        ([entry]) => {
          visibleRef.current = Boolean(
            entry?.isIntersecting && entry.intersectionRatio >= 0.5
          )
          if (visibleRef.current) start()
          else pause()
        },
        { threshold: [0, 0.25, 0.5, 0.75, 1] }
      )
      observer.observe(target)

      return () => {
        observer.disconnect()
        document.removeEventListener("visibilitychange", handleVisibility)
        window.removeEventListener("pagehide", handlePageHide)
        flush()
      }
    }

    return () => {
      document.removeEventListener("visibilitychange", handleVisibility)
      window.removeEventListener("pagehide", handlePageHide)
      flush()
    }
  }, [enabled, target, pause, start, flush])

  React.useEffect(() => {
    return () => {
      flush()
    }
  }, [flush])

  React.useEffect(() => {
    if (postIdRef.current !== postId) {
      flush()
      postIdRef.current = postId
    }

    pause()
    accumulatedRef.current = 0
    visibleRef.current = false

    const frame = requestAnimationFrame(() => {
      if (target) {
        const rect = target.getBoundingClientRect()
        if (rect.top < window.innerHeight * 0.5 && rect.bottom > 0) {
          visibleRef.current = true
          start()
        }
      }
    })
    return () => cancelAnimationFrame(frame)
  }, [postId, target, pause, start, flush])

  return {
    ref: (node: HTMLElement | null) => setTarget(node),
  }
}
