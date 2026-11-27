import * as React from "react"
import { useNavigate, useParams } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon, Comment01Icon } from "@hugeicons/core-free-icons"

import { getComments, getPost } from "@/api/posts"
import { ComposeDialog } from "@/components/compose-dialog"
import {
  EmptyState,
  ErrorState,
  LoadingState,
  PageHeader,
} from "@/components/feedback"
import { PostCard } from "@/components/post-card"
import { usePostDwell } from "@/hooks/use-post-dwell"
import { errorMessage } from "@/lib/format"
import type { CommentSort, PostResponse } from "@/types/api"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

const COMMENTS_PAGE_SIZE = 10

export function PostDetailPage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const postId = Number(id)
  const validId = Number.isInteger(postId) && postId > 0
  const [post, setPost] = React.useState<PostResponse | null>(null)
  const [loading, setLoading] = React.useState(true)
  const [error, setError] = React.useState("")
  const [comments, setComments] = React.useState<PostResponse[]>([])
  const [commentsLoading, setCommentsLoading] = React.useState(true)
  const [commentsError, setCommentsError] = React.useState("")
  const [commentsPage, setCommentsPage] = React.useState(0)
  const [commentsHasMore, setCommentsHasMore] = React.useState(false)
  const [sort, setSort] = React.useState<CommentSort>("NEWEST")
  const [composeOpen, setComposeOpen] = React.useState(false)
  const [reloadToken, setReloadToken] = React.useState(0)
  const commentsSequence = React.useRef(0)
  const { ref: dwellRef } = usePostDwell(validId ? postId : 0, {
    source: "DETAIL",
    enabled: validId,
  })

  React.useEffect(() => {
    if (!validId) {
      setLoading(false)
      setError("This post link is invalid.")
      return
    }

    let active = true
    setLoading(true)
    setError("")
    setPost(null)
    getPost(postId)
      .then(
        (result) => {
          if (active) setPost(result)
        },
        (caught) => {
          if (active) setError(errorMessage(caught, "Couldn’t load this post."))
        }
      )
      .finally(() => {
        if (active) setLoading(false)
      })

    return () => {
      active = false
    }
  }, [postId, validId, reloadToken])

  const loadComments = React.useCallback(
    async (pageNumber: number, append: boolean) => {
      if (!validId) return
      const sequence = ++commentsSequence.current
      setCommentsLoading(true)
      setCommentsError("")
      try {
        const result = await getComments(postId, sort, {
          page: pageNumber,
          size: COMMENTS_PAGE_SIZE,
        })
        if (commentsSequence.current !== sequence) return
        setComments((current) =>
          append ? [...current, ...result.content] : result.content
        )
        setCommentsPage(result.page.number)
        setCommentsHasMore(
          result.content.length > 0 &&
            result.page.number + 1 < result.page.totalPages
        )
      } catch (caught) {
        if (commentsSequence.current !== sequence) return
        setCommentsError(errorMessage(caught, "Couldn’t load replies."))
        if (!append) setComments([])
      } finally {
        if (commentsSequence.current === sequence) setCommentsLoading(false)
      }
    },
    [postId, sort, validId]
  )

  React.useEffect(() => {
    void loadComments(0, false)
  }, [loadComments, reloadToken])

  function goBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate("/")
  }

  function afterChange() {
    setReloadToken((value) => value + 1)
  }

  if (loading) {
    return (
      <section>
        <PageHeader
          title="Post"
          back={
            <Button
              variant="ghost"
              size="icon"
              className="size-11 rounded-full sm:size-9"
              onClick={goBack}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={21} />
            </Button>
          }
        />
        <LoadingState label="Loading post" />
      </section>
    )
  }

  if (!post || error) {
    return (
      <section>
        <PageHeader
          title="Post"
          back={
            <Button
              variant="ghost"
              size="icon"
              className="size-11 rounded-full sm:size-9"
              onClick={goBack}
            >
              <HugeiconsIcon icon={ArrowLeft01Icon} size={21} />
            </Button>
          }
        />
        <ErrorState
          message={error || "This post could not be found."}
          onRetry={validId ? afterChange : undefined}
        />
      </section>
    )
  }

  return (
    <section ref={dwellRef} aria-label="Post conversation">
      <PageHeader
        title="Post"
        back={
          <Button
            variant="ghost"
            size="icon"
            className="size-11 rounded-full sm:size-9"
            onClick={goBack}
          >
            <HugeiconsIcon icon={ArrowLeft01Icon} size={21} />
            <span className="sr-only">Back</span>
          </Button>
        }
      />

      <PostCard post={post} detailed onFeedChanged={afterChange} />

      <div className="flex items-center justify-between border-b px-4 py-3">
        <h2 className="font-bold">
          {post.commentCount} {post.commentCount === 1 ? "reply" : "replies"}
        </h2>
        <Button
          className="h-11 rounded-full font-bold sm:h-9"
          onClick={() => setComposeOpen(true)}
        >
          <HugeiconsIcon icon={Comment01Icon} size={17} />
          Reply
        </Button>
      </div>

      <div
        className="grid grid-cols-2 border-b"
        role="tablist"
        aria-label="Sort replies"
      >
        {(
          [
            ["NEWEST", "Newest"],
            ["MOST_LIKED", "Most liked"],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            type="button"
            role="tab"
            aria-selected={sort === value}
            onClick={() => setSort(value)}
            className={cn(
              "relative h-11 text-sm text-muted-foreground transition-colors hover:bg-muted/50 hover:text-foreground",
              sort === value && "font-semibold text-foreground"
            )}
          >
            {label}
            {sort === value && (
              <span className="absolute inset-x-0 bottom-0 mx-auto h-1 w-12 rounded-full bg-primary" />
            )}
          </button>
        ))}
      </div>

      {commentsLoading && comments.length === 0 ? (
        <LoadingState label="Loading replies" />
      ) : commentsError && comments.length === 0 ? (
        <ErrorState
          message={commentsError}
          onRetry={() => void loadComments(0, false)}
        />
      ) : comments.length === 0 ? (
        <EmptyState
          title="No replies yet"
          description="Be the first to join this conversation."
          action={
            <Button
              className="mt-2 rounded-full font-bold"
              onClick={() => setComposeOpen(true)}
            >
              Write a reply
            </Button>
          }
        />
      ) : (
        <>
          {comments.map((comment) => (
            <PostCard key={comment.id} post={comment} />
          ))}
          {commentsError && (
            <ErrorState
              message={commentsError}
              onRetry={() => void loadComments(commentsPage + 1, true)}
              compact
            />
          )}
          {commentsHasMore && (
            <div className="flex justify-center p-5">
              <Button
                variant="outline"
                className="h-11 rounded-full sm:h-9"
                disabled={commentsLoading}
                onClick={() => void loadComments(commentsPage + 1, true)}
              >
                {commentsLoading ? "Loading…" : "Load more replies"}
              </Button>
            </div>
          )}
        </>
      )}

      <ComposeDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        mode="comment"
        parentId={post.id}
        onCreated={() => {
          setComposeOpen(false)
          setReloadToken((value) => value + 1)
        }}
      />
    </section>
  )
}
