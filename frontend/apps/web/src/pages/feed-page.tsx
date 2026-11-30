import * as React from "react"
import { useOutletContext } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { SentIcon } from "@hugeicons/core-free-icons"

import {
  getChronologicalFeed,
  getFollowingFeed,
  getRecommendedFeed,
} from "@/api/feed"
import { ApiError } from "@/api/client"
import type { ShellOutletContext } from "@/app/layout-context"
import { EmptyState, ErrorState, PostSkeletons } from "@/components/feedback"
import { PostCard } from "@/components/post-card"
import { UserAvatar } from "@/components/user-avatar"
import { useAuth } from "@/auth/auth-context"
import { useFeedDwell } from "@/hooks/use-feed-dwell"
import { errorMessage } from "@/lib/format"
import type { Page, PostResponse } from "@/types/api"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

type FeedTab = "forYou" | "following" | "latest"

const PAGE_SIZE = 20

const FEED_DWELL_TYPE = {
  forYou: "recommended",
  following: "following",
  latest: "chronological",
} as const

const EMPTY_FEED_COPY = {
  forYou: "Your feed is quiet",
  following: "No posts from people you follow",
  latest: "Your feed is quiet",
}

const EMPTY_FEED_DESCRIPTION = {
  forYou: "Follow people or publish the first post to get the conversation started.",
  following: "Follow people to see their latest posts here.",
  latest: "Publish the first post to get the conversation started.",
}

function mergeUnique(current: PostResponse[], incoming: PostResponse[]) {
  const seen = new Set(current.map((post) => post.id))
  return [...current, ...incoming.filter((post) => !seen.has(post.id))]
}

export function FeedPage() {
  const { refreshKey, openComposer } = useOutletContext<ShellOutletContext>()
  const { user } = useAuth()
  const [tab, setTab] = React.useState<FeedTab>("forYou")
  const [posts, setPosts] = React.useState<PostResponse[]>([])
  const [page, setPage] = React.useState(0)
  const [hasMore, setHasMore] = React.useState(true)
  const [loading, setLoading] = React.useState(true)
  const [loadingMore, setLoadingMore] = React.useState(false)
  const [error, setError] = React.useState("")
  const [reloadToken, setReloadToken] = React.useState(0)
  const requestSequence = React.useRef(0)
  const sentinelRef = React.useRef<HTMLDivElement>(null)

  useFeedDwell(FEED_DWELL_TYPE[tab])

  const loadPage = React.useCallback(
    async (pageNumber: number, append: boolean) => {
      if (append && (loading || loadingMore)) return
      const sequence = ++requestSequence.current
      if (append) setLoadingMore(true)
      else setLoading(true)
      setError("")

      try {
        let result: Page<PostResponse>
        if (tab === "latest") {
          result = await getChronologicalFeed({
            page: pageNumber,
            size: PAGE_SIZE,
          })
        } else if (tab === "following") {
          result = await getFollowingFeed({
            page: pageNumber,
            size: PAGE_SIZE,
          })
        } else {
          try {
            result = await getRecommendedFeed({
              page: pageNumber,
              size: PAGE_SIZE,
            })
            if (pageNumber === 0 && result.content.length === 0) {
              const chronological = await getChronologicalFeed({
                page: 0,
                size: PAGE_SIZE,
              })
              if (chronological.content.length > 0) result = chronological
            }
          } catch (caught) {
            if (
              caught instanceof ApiError &&
              (caught.status === 401 || caught.status === 403)
            ) {
              throw caught
            }
            result = await getChronologicalFeed({
              page: pageNumber,
              size: PAGE_SIZE,
            })
          }
        }

        if (requestSequence.current !== sequence) return
        setPosts((current) =>
          append ? mergeUnique(current, result.content) : result.content
        )
        setPage(result.page.number)
        setHasMore(
          result.content.length > 0 &&
            result.page.number + 1 < result.page.totalPages
        )
      } catch (caught) {
        if (requestSequence.current !== sequence) return
        setError(errorMessage(caught, "Couldn’t load your feed."))
        if (!append) setPosts([])
      } finally {
        if (requestSequence.current === sequence) {
          setLoading(false)
          setLoadingMore(false)
        }
      }
    },
    [loading, loadingMore, tab]
  )

  React.useEffect(() => {
    void loadPage(0, false)
  }, [tab, refreshKey, reloadToken]) // eslint-disable-line react-hooks/exhaustive-deps

  React.useEffect(() => {
    const node = sentinelRef.current
    if (!node || !hasMore || loading || loadingMore || error) return

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) void loadPage(page + 1, true)
      },
      { rootMargin: "400px 0px" }
    )
    observer.observe(node)
    return () => observer.disconnect()
  }, [hasMore, loading, loadingMore, error, page, loadPage])

  function retry() {
    setReloadToken((value) => value + 1)
  }

  return (
    <section aria-label="Home feed">
      <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 border-b bg-background/88 backdrop-blur-xl md:top-0">
        <div className="hidden h-14 items-center px-4 md:flex">
          <h1 className="text-xl font-bold tracking-tight">Home</h1>
        </div>
        <div className="grid grid-cols-3" role="tablist" aria-label="Feed">
          {(
            [
              ["forYou", "For you"],
              ["following", "Following"],
              ["latest", "Latest"],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={tab === value}
              onClick={() => setTab(value)}
              className={cn(
                "relative h-12 text-sm font-medium text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground",
                tab === value && "font-bold text-foreground"
              )}
            >
              {label}
              {tab === value && (
                <span className="absolute inset-x-0 bottom-0 mx-auto h-1 w-14 rounded-full bg-primary" />
              )}
            </button>
          ))}
        </div>
      </div>

      <button
        type="button"
        onClick={openComposer}
        className="flex w-full items-center gap-3 border-b px-4 py-3 text-start transition-colors hover:bg-muted/25"
      >
        {user && (
          <UserAvatar
            profilePictureId={user.profilePictureId}
            displayName={user.displayName}
            className="size-10 shrink-0"
          />
        )}
        <span className="min-w-0 flex-1 truncate text-base text-muted-foreground sm:text-lg">
          What&apos;s happening?
        </span>
        <span className="inline-flex h-9 items-center gap-2 rounded-full bg-primary px-4 text-sm font-bold text-primary-foreground">
          <HugeiconsIcon icon={SentIcon} size={16} />
          Post
        </span>
      </button>

      {loading && posts.length === 0 ? (
        <PostSkeletons />
      ) : error && posts.length === 0 ? (
        <ErrorState message={error} onRetry={retry} />
      ) : posts.length === 0 ? (
        <EmptyState
          title={EMPTY_FEED_COPY[tab]}
          description={EMPTY_FEED_DESCRIPTION[tab]}
          action={
            <Button
              className="mt-2 rounded-full font-bold"
              onClick={openComposer}
            >
              Create a post
            </Button>
          }
        />
      ) : (
        <>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              dwellSource="FEED"
              onFeedChanged={retry}
            />
          ))}

          <div ref={sentinelRef} aria-hidden="true" className="h-px" />

          {loadingMore && <PostSkeletons count={2} />}
          {error && (
            <ErrorState
              message={error}
              onRetry={() => void loadPage(page + 1, true)}
              compact
            />
          )}
          {hasMore ? (
            <div className="flex justify-center p-5">
              <Button
                variant="outline"
                className="rounded-full"
                disabled={loadingMore}
                onClick={() => void loadPage(page + 1, true)}
              >
                {loadingMore ? "Loading…" : "Load more posts"}
              </Button>
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted-foreground">
              You&apos;re all caught up.
            </p>
          )}
        </>
      )}
    </section>
  )
}
