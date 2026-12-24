import * as React from "react"

import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"

import { getHotTopics } from "@/api/topics"
import { errorMessage, formatCount } from "@/lib/format"
import type { HotTopic } from "@/types/api"

const WIDE_VIEWPORT = "(min-width: 1280px)"

function useWideViewport(): boolean {
  const [isWide, setIsWide] = React.useState(
    () => window.matchMedia(WIDE_VIEWPORT).matches
  )

  React.useEffect(() => {
    const query = window.matchMedia(WIDE_VIEWPORT)
    const update = () => setIsWide(query.matches)
    update()
    query.addEventListener("change", update)
    return () => query.removeEventListener("change", update)
  }, [])

  return isWide
}

function TopicSkeletons() {
  return (
    <div role="status" aria-label="Loading hot topics" className="space-y-3">
      {Array.from({ length: 3 }, (_, index) => (
        <div key={index} className="space-y-1.5">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-16" />
        </div>
      ))}
    </div>
  )
}

export function HotTopicsWidget() {
  const isWide = useWideViewport()
  const [topics, setTopics] = React.useState<HotTopic[] | null>(null)
  const [error, setError] = React.useState<string | null>(null)
  const [reloadKey, setReloadKey] = React.useState(0)

  React.useEffect(() => {
    if (!isWide) return

    const controller = new AbortController()
    setTopics(null)
    setError(null)

    getHotTopics(controller.signal)
      .then((response) => setTopics(response.topics.slice(0, 5)))
      .catch((requestError: unknown) => {
        if (controller.signal.aborted) return
        setError(
          errorMessage(requestError, "Could not load hot topics right now.")
        )
      })

    return () => controller.abort()
  }, [isWide, reloadKey])

  if (!isWide) return null

  return (
    <section
      aria-labelledby="hot-topics-heading"
      className="mt-4 rounded-2xl border bg-muted/25 p-4"
    >
      <div className="flex items-baseline justify-between gap-3">
        <h2 id="hot-topics-heading" className="text-sm font-bold">
          Hot topics
        </h2>
        <span className="text-[11px] text-muted-foreground">Last 7 days</span>
      </div>

      <div className="mt-3">
        {error ? (
          <div role="alert" className="space-y-3">
            <p
              dir="auto"
              className="text-start text-xs leading-relaxed [overflow-wrap:anywhere] text-muted-foreground"
            >
              {error}
            </p>
            <Button
              variant="outline"
              size="sm"
              onClick={() => setReloadKey((value) => value + 1)}
            >
              Try again
            </Button>
          </div>
        ) : topics === null ? (
          <TopicSkeletons />
        ) : topics.length === 0 ? (
          <p className="py-1 text-xs leading-relaxed text-muted-foreground">
            No hot topics yet. Check back after more posts are shared.
          </p>
        ) : (
          <ol className="divide-y">
            {topics.map((topic, index) => (
              <li
                key={topic.term}
                className="flex min-w-0 items-start gap-2.5 py-2 first:pt-0 last:pb-0"
              >
                <span
                  aria-hidden="true"
                  className="w-4 shrink-0 pt-0.5 text-xs text-muted-foreground"
                >
                  {index + 1}
                </span>
                <div className="min-w-0">
                  <p
                    dir="auto"
                    className="text-start text-sm font-semibold [overflow-wrap:anywhere]"
                  >
                    {topic.term}
                  </p>
                  <p className="text-xs text-muted-foreground">
                    {formatCount(topic.documentFrequency)}{" "}
                    {topic.documentFrequency === 1 ? "post" : "posts"}
                  </p>
                </div>
              </li>
            ))}
          </ol>
        )}
      </div>
    </section>
  )
}
