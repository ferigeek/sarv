import * as React from "react"
import { useNavigate } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons"

import { getReactedPosts } from "@/api/users"
import { useAuth } from "@/auth/auth-context"
import {
  EmptyState,
  ErrorState,
  PageHeader,
  PostSkeletons,
} from "@/components/feedback"
import { PostCard } from "@/components/post-card"
import { errorMessage } from "@/lib/format"
import type { PostResponse, ReactionFilter } from "@/types/api"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

type ReactionTab = "liked" | "disliked" | "all"

const tabs: Array<{
  value: ReactionTab
  label: string
  filter: ReactionFilter
}> = [
  { value: "liked", label: "Liked", filter: "LIKE" },
  { value: "disliked", label: "Disliked", filter: "DISLIKE" },
  { value: "all", label: "All", filter: "ALL" },
]

export function ReactedPostsPage() {
  const { user } = useAuth()
  const navigate = useNavigate()
  const [tab, setTab] = React.useState<ReactionTab>("liked")
  const [posts, setPosts] = React.useState<PostResponse[]>([])
  const [page, setPage] = React.useState(0)
  const [hasMore, setHasMore] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState("")
  const [reloadToken, setReloadToken] = React.useState(0)
  const sequence = React.useRef(0)
  const filter = tabs.find((item) => item.value === tab)?.filter ?? "LIKE"

  React.useEffect(() => {
    if (!user) {
      setLoading(false)
      return
    }

    const requestId = ++sequence.current
    setLoading(true)
    setError("")
    getReactedPosts(user.id, filter, { page: 0, size: 20 })
      .then(
        (result) => {
          if (sequence.current !== requestId) return
          setPosts(result.content)
          setPage(result.page.number)
          setHasMore(
            result.content.length > 0 &&
              result.page.number + 1 < result.page.totalPages
          )
        },
        (caught) => {
          if (sequence.current !== requestId) return
          setError(errorMessage(caught, "Couldn’t load your reactions."))
          setPosts([])
        }
      )
      .finally(() => {
        if (sequence.current === requestId) setLoading(false)
      })
  }, [user, filter, reloadToken])

  async function loadMore() {
    if (!user || loading) return
    const requestId = ++sequence.current
    setLoading(true)
    setError("")
    try {
      const result = await getReactedPosts(user.id, filter, {
        page: page + 1,
        size: 20,
      })
      if (sequence.current !== requestId) return
      setPosts((current) => [...current, ...result.content])
      setPage(result.page.number)
      setHasMore(
        result.content.length > 0 &&
          result.page.number + 1 < result.page.totalPages
      )
    } catch (caught) {
      if (sequence.current === requestId) {
        setError(errorMessage(caught, "Couldn’t load more reactions."))
      }
    } finally {
      if (sequence.current === requestId) setLoading(false)
    }
  }

  const emptyMessage =
    tab === "liked"
      ? "Posts you like will show up here."
      : tab === "disliked"
        ? "Posts you dislike will show up here."
        : "Your reactions will show up here."

  return (
    <section aria-label="Your reactions">
      <PageHeader
        title="Reactions"
        subtitle="Posts you've responded to"
        back={
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-full sm:size-9"
            onClick={() => navigate(-1)}
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={21} />
            <span className="sr-only">Back</span>
          </Button>
        }
      />

      <div
        className="grid grid-cols-3 border-b"
        role="tablist"
        aria-label="Reaction type"
      >
        {tabs.map((item) => (
          <button
            key={item.value}
            type="button"
            role="tab"
            aria-selected={tab === item.value}
            onClick={() => setTab(item.value)}
            className={cn(
              "relative h-12 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground",
              tab === item.value && "font-bold text-foreground"
            )}
          >
            {item.label}
            {tab === item.value && (
              <span className="absolute inset-x-0 bottom-0 mx-auto h-1 w-12 rounded-full bg-primary" />
            )}
          </button>
        ))}
      </div>

      {loading && posts.length === 0 ? (
        <PostSkeletons count={3} />
      ) : error && posts.length === 0 ? (
        <ErrorState
          message={error}
          onRetry={() => setReloadToken((value) => value + 1)}
        />
      ) : posts.length === 0 ? (
        <EmptyState title="Nothing here yet" description={emptyMessage} />
      ) : (
        <>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onFeedChanged={() => setReloadToken((value) => value + 1)}
            />
          ))}
          {error && (
            <ErrorState
              message={error}
              onRetry={() => void loadMore()}
              compact
            />
          )}
          {hasMore && (
            <div className="flex justify-center p-5">
              <Button
                variant="outline"
                className="h-11 rounded-full sm:h-9"
                disabled={loading}
                onClick={() => void loadMore()}
              >
                {loading ? "Loading…" : "Load more"}
              </Button>
            </div>
          )}
        </>
      )}
    </section>
  )
}
