import * as React from "react"
import { Link, useNavigate } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Comment01Icon,
  Delete02Icon,
  Loading03Icon,
  MoreVerticalIcon,
  PencilEdit02Icon,
  RepeatIcon,
  Share01Icon,
  ThumbsDownIcon,
  ThumbsUpIcon,
  ViewIcon,
} from "@hugeicons/core-free-icons"

import {
  deletePost,
  getPostAuthor,
  getPostPreview,
  repostPost,
  updatePost,
} from "@/api/posts"
import { addReaction, getReaction, removeReaction } from "@/api/reactions"
import { useAuth } from "@/auth/auth-context"
import { ComposeDialog } from "@/components/compose-dialog"
import { InlineError } from "@/components/feedback"
import { PostMedia } from "@/components/post-media"
import { UserAvatar } from "@/components/user-avatar"
import { usePostDwell } from "@/hooks/use-post-dwell"
import { formatCount, formatFullDate, formatPostDate } from "@/lib/format"
import type { DwellSource } from "@/api/posts"
import type {
  PostResponse as Post,
  UserReaction,
  UserSummaryResponse,
} from "@/types/api"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { Textarea } from "@workspace/ui/components/textarea"
import { cn } from "@workspace/ui/lib/utils"

type PostCardProps = {
  post: Post
  detailed?: boolean
  dwellSource?: DwellSource
  onFeedChanged?: () => void
}

function QuotePreview({ postId }: { postId: number }) {
  const [post, setPost] = React.useState<Post | null>(null)
  const [author, setAuthor] = React.useState<UserSummaryResponse | null>(null)
  const [missing, setMissing] = React.useState(false)

  React.useEffect(() => {
    let active = true
    setPost(null)
    setMissing(false)

    getPostPreview(postId).then(
      (result) => {
        if (active) setPost(result)
      },
      () => {
        if (active) setMissing(true)
      }
    )
    getPostAuthor(postId).then(
      (result) => {
        if (active) setAuthor(result)
      },
      () => {
        if (active) setAuthor(null)
      }
    )

    return () => {
      active = false
    }
  }, [postId])

  if (missing) {
    return (
      <Link
        to={`/post/${postId}`}
        className="relative z-10 mt-3 block rounded-xl border p-3 text-sm text-muted-foreground hover:bg-muted/50"
      >
        The original post is unavailable.
      </Link>
    )
  }

  if (!post) {
    return (
      <div className="mt-3 flex items-center gap-2 rounded-xl border p-4 text-sm text-muted-foreground">
        <HugeiconsIcon
          icon={Loading03Icon}
          size={16}
          className="animate-spin"
        />
        Loading original post…
      </div>
    )
  }

  return (
    <Link
      to={`/post/${post.id}`}
      className="relative z-10 mt-3 block rounded-xl border p-3 transition-colors hover:bg-muted/40"
    >
      <div className="flex min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-sm">
        <UserAvatar
          profilePictureId={author?.profilePictureId}
          displayName={author?.displayName}
          size="sm"
        />
        <bdi className="min-w-0 truncate font-semibold">
          {author?.displayName ?? `User ${post.userId}`}
        </bdi>
        <bdi className="min-w-0 truncate text-muted-foreground">
          @{author?.username ?? `user${post.userId}`}
        </bdi>
        <span className="text-muted-foreground">·</span>
        <time
          dir="ltr"
          className="text-muted-foreground"
          dateTime={post.createdAt}
        >
          {formatPostDate(post.createdAt)}
        </time>
      </div>
      {post.content && (
        <p
          dir="auto"
          className="mt-2 line-clamp-5 text-start text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"
        >
          {post.content}
        </p>
      )}
      {post.mediaId && (
        <PostMedia mediaId={post.mediaId} compact className="mt-3" />
      )}
    </Link>
  )
}

function CategoryLabel({
  post,
  originalAuthor,
}: {
  post: Post
  originalAuthor: UserSummaryResponse | null
}) {
  if (post.postCategory === "REPOST") {
    return (
      <p className="mb-2 flex items-center gap-1.5 pl-[52px] text-xs font-semibold text-muted-foreground">
        <HugeiconsIcon icon={RepeatIcon} size={15} />
        Reposted
      </p>
    )
  }
  if (post.postCategory === "QUOTE") {
    return (
      <p className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-muted-foreground">
        <HugeiconsIcon icon={Share01Icon} size={15} />
        Quoted{" "}
        {originalAuthor ? <bdi>@{originalAuthor.username}</bdi> : "a post"}
      </p>
    )
  }
  return null
}

function ActionButton({
  icon,
  label,
  ariaLabel,
  active,
  disabled,
  onClick,
  className,
}: {
  icon: React.ComponentProps<typeof HugeiconsIcon>["icon"]
  label?: string
  ariaLabel: string
  active?: boolean
  disabled?: boolean
  onClick: () => void
  className?: string
}) {
  return (
    <button
      type="button"
      aria-label={ariaLabel}
      aria-pressed={active}
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "relative z-10 inline-flex h-11 min-w-11 touch-manipulation items-center justify-center gap-1.5 rounded-full px-2 text-xs text-muted-foreground transition-colors hover:bg-primary/10 hover:text-primary focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none disabled:opacity-50 sm:h-8 sm:min-w-8 sm:justify-start",
        active && "text-primary",
        className
      )}
    >
      <HugeiconsIcon icon={icon} size={17} strokeWidth={active ? 2.4 : 1.8} />
      {label && <span>{label}</span>}
    </button>
  )
}

export function PostCard({
  post,
  detailed = false,
  dwellSource,
  onFeedChanged,
}: PostCardProps) {
  const navigate = useNavigate()
  const { user: currentUser } = useAuth()
  const [author, setAuthor] = React.useState<UserSummaryResponse | null>(null)
  const [originalAuthor, setOriginalAuthor] =
    React.useState<UserSummaryResponse | null>(null)
  const [likeCount, setLikeCount] = React.useState(post.likeCount)
  const [dislikeCount, setDislikeCount] = React.useState(post.dislikeCount)
  const [reaction, setReaction] = React.useState<UserReaction>(0)
  const [reacting, setReacting] = React.useState(false)
  const [reactionError, setReactionError] = React.useState("")
  const [showRepost, setShowRepost] = React.useState(false)
  const [reposting, setReposting] = React.useState(false)
  const [repostError, setRepostError] = React.useState("")
  const [showQuote, setShowQuote] = React.useState(false)
  const [editOpen, setEditOpen] = React.useState(false)
  const [editContent, setEditContent] = React.useState(post.content ?? "")
  const [savingEdit, setSavingEdit] = React.useState(false)
  const [editError, setEditError] = React.useState("")
  const [deleteOpen, setDeleteOpen] = React.useState(false)
  const [deleting, setDeleting] = React.useState(false)
  const [deleteError, setDeleteError] = React.useState("")
  const { ref: dwellRef } = usePostDwell(post.id, {
    source: dwellSource,
    enabled: Boolean(dwellSource),
  })

  React.useEffect(() => {
    let active = true
    setLikeCount(post.likeCount)
    setDislikeCount(post.dislikeCount)
    setReaction(0)

    getPostAuthor(post.id).then(
      (result) => {
        if (active) setAuthor(result)
      },
      () => {
        if (active) setAuthor(null)
      }
    )
    getReaction(post.id).then(
      (result) => {
        if (!active) return
        setLikeCount(result.likeCount)
        setDislikeCount(result.dislikeCount)
        setReaction(result.userReaction)
      },
      () => {
        // Counts from the post are still useful when reaction status fails.
      }
    )

    if (post.repostOfId) {
      getPostAuthor(post.repostOfId).then(
        (result) => {
          if (active) setOriginalAuthor(result)
        },
        () => {
          if (active) setOriginalAuthor(null)
        }
      )
    }

    return () => {
      active = false
    }
  }, [post.id, post.likeCount, post.dislikeCount, post.repostOfId])

  async function react(next: 1 | -1) {
    if (reacting) return
    const previousReaction = reaction
    const previousLikes = likeCount
    const previousDislikes = dislikeCount
    setReacting(true)
    setReactionError("")

    try {
      if (reaction === next) {
        await removeReaction(post.id)
        if (next === 1) {
          setLikeCount((count: number) => Math.max(0, count - 1))
        } else {
          setDislikeCount((count: number) => Math.max(0, count - 1))
        }
        setReaction(0)
      } else {
        const result = await addReaction(post.id, next)
        setLikeCount(result.likeCount)
        setDislikeCount(result.dislikeCount)
        setReaction(result.userReaction)
      }
    } catch (caught) {
      setReaction(previousReaction)
      setLikeCount(previousLikes)
      setDislikeCount(previousDislikes)
      setReactionError(
        caught instanceof Error
          ? caught.message
          : "Could not update your reaction."
      )
    } finally {
      setReacting(false)
    }
  }

  async function confirmRepost() {
    setReposting(true)
    setRepostError("")
    try {
      const created = await repostPost(post.id)
      setShowRepost(false)
      onFeedChanged?.()
      navigate(`/post/${created.id}`)
    } catch (caught) {
      setRepostError(
        caught instanceof Error ? caught.message : "Could not repost."
      )
    } finally {
      setReposting(false)
    }
  }

  async function saveEdit(event: React.FormEvent) {
    event.preventDefault()
    if (savingEdit) return
    const trimmed = editContent.trim()
    if (!trimmed && !post.mediaId) {
      setEditError("Add some text before saving.")
      return
    }

    setSavingEdit(true)
    setEditError("")
    try {
      await updatePost(post.id, {
        content: trimmed || null,
        mediaId: post.mediaId,
      })
      setEditOpen(false)
      onFeedChanged?.()
    } catch (caught) {
      setEditError(
        caught instanceof Error ? caught.message : "Could not update this post."
      )
    } finally {
      setSavingEdit(false)
    }
  }

  async function confirmDelete() {
    if (deleting) return
    setDeleting(true)
    setDeleteError("")
    try {
      await deletePost(post.id)
      setDeleteOpen(false)
      if (detailed) navigate("/")
      else onFeedChanged?.()
    } catch (caught) {
      setDeleteError(
        caught instanceof Error ? caught.message : "Could not delete this post."
      )
    } finally {
      setDeleting(false)
    }
  }

  const authorName = author?.displayName ?? `User ${post.userId}`
  const username = author?.username ?? `user${post.userId}`
  const isRepost = post.postCategory === "REPOST"
  const showContent = Boolean(post.content) && !isRepost
  const canInteract = Boolean(currentUser)
  const isOwner = Boolean(currentUser && currentUser.id === post.userId)

  return (
    <article
      ref={dwellRef}
      className={cn(
        "relative border-b bg-background px-4 py-3 transition-colors",
        !detailed && "hover:bg-muted/25"
      )}
      aria-label={`Post by ${authorName}`}
    >
      {!detailed && (
        <Link
          to={`/post/${post.id}`}
          aria-label={`View post by ${authorName}`}
          className="absolute inset-0 z-0 rounded-sm focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none focus-visible:ring-inset"
        />
      )}

      <CategoryLabel post={post} originalAuthor={originalAuthor} />

      <div className="flex gap-3">
        <Link
          to={`/profile/${post.userId}`}
          className="relative z-10 h-fit rounded-full focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          aria-label={`View ${authorName}'s profile`}
        >
          <UserAvatar
            profilePictureId={author?.profilePictureId}
            displayName={authorName}
            className="size-10"
          />
        </Link>

        <div className="min-w-0 flex-1">
          <div className="flex min-w-0 items-center gap-1.5 text-sm">
            <Link
              to={`/profile/${post.userId}`}
              className="relative z-10 min-w-0 truncate font-bold hover:underline"
            >
              <bdi dir="auto">{authorName}</bdi>
            </Link>
            <span className="min-w-0 truncate text-muted-foreground">
              <bdi>@{username}</bdi>
            </span>
            <span className="text-muted-foreground">·</span>
            <time
              dir="ltr"
              className="shrink-0 text-muted-foreground hover:underline"
              dateTime={post.createdAt}
              title={formatFullDate(post.createdAt)}
            >
              {formatPostDate(post.createdAt)}
            </time>
            <span
              dir="ltr"
              className="ms-auto inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground"
              title={`${formatCount(post.viewCount)} views`}
            >
              <HugeiconsIcon
                icon={ViewIcon}
                size={14}
                strokeWidth={1.8}
                aria-hidden="true"
              />
              {formatCount(post.viewCount)}
              <span className="sr-only">views</span>
            </span>
            {isOwner && (
              <DropdownMenu>
                <DropdownMenuTrigger
                  render={
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      className="relative z-10 size-11 shrink-0 rounded-full sm:size-8"
                      aria-label="Post actions"
                    />
                  }
                >
                  <HugeiconsIcon icon={MoreVerticalIcon} size={17} />
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  {!isRepost && (
                    <DropdownMenuItem
                      onClick={() => {
                        setEditContent(post.content ?? "")
                        setEditError("")
                        setEditOpen(true)
                      }}
                    >
                      <HugeiconsIcon icon={PencilEdit02Icon} size={16} />
                      Edit post
                    </DropdownMenuItem>
                  )}
                  <DropdownMenuItem
                    variant="destructive"
                    onClick={() => {
                      setDeleteError("")
                      setDeleteOpen(true)
                    }}
                  >
                    <HugeiconsIcon icon={Delete02Icon} size={16} />
                    Delete post
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            )}
          </div>

          {post.postCategory === "COMMENT" && post.parentId && (
            <Link
              to={`/post/${post.parentId}`}
              className="relative z-10 text-xs text-muted-foreground hover:text-primary hover:underline"
            >
              Replying to a post
            </Link>
          )}

          {showContent &&
            (detailed ? (
              <p
                dir="auto"
                className="mt-1 text-start text-[15px] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"
              >
                {post.content}
              </p>
            ) : (
              <Link
                to={`/post/${post.id}`}
                dir="auto"
                className="relative z-10 mt-1 block text-start text-[15px] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap outline-none focus-visible:underline"
              >
                {post.content}
              </Link>
            ))}

          {post.repostOfId && <QuotePreview postId={post.repostOfId} />}

          {post.mediaId && (
            <div className="mt-3">
              <PostMedia
                mediaId={post.mediaId}
                onOpen={
                  detailed ? undefined : () => navigate(`/post/${post.id}`)
                }
              />
            </div>
          )}

          <div className="mt-3 flex w-full max-w-md flex-nowrap items-center justify-between gap-0.5 sm:gap-1">
            {!detailed && (
              <ActionButton
                icon={Comment01Icon}
                label={formatCount(post.commentCount)}
                ariaLabel="Reply"
                disabled={!canInteract}
                onClick={() => navigate(`/post/${post.id}`)}
                className="hover:bg-pink-500/10 hover:text-pink-500"
              />
            )}
            <ActionButton
              icon={RepeatIcon}
              ariaLabel="Repost"
              disabled={!canInteract}
              onClick={() => setShowRepost(true)}
              className="hover:bg-emerald-500/10 hover:text-emerald-500"
            />
            <ActionButton
              icon={ThumbsUpIcon}
              label={formatCount(likeCount)}
              ariaLabel="Like"
              active={reaction === 1}
              disabled={!canInteract || reacting}
              onClick={() => void react(1)}
              className="hover:bg-emerald-500/10 hover:text-emerald-500"
            />
            <ActionButton
              icon={ThumbsDownIcon}
              label={formatCount(dislikeCount)}
              ariaLabel="Dislike"
              active={reaction === -1}
              disabled={!canInteract || reacting}
              onClick={() => void react(-1)}
            />
            <ActionButton
              icon={Share01Icon}
              ariaLabel="Quote post"
              disabled={!canInteract}
              onClick={() => setShowQuote(true)}
            />
          </div>
          {reactionError && <InlineError message={reactionError} />}
        </div>
      </div>

      <Dialog
        open={showRepost}
        onOpenChange={(open) => !reposting && setShowRepost(open)}
      >
        <DialogContent
          showCloseButton={false}
          className="rounded-2xl sm:max-w-md"
        >
          <DialogTitle>Repost this post?</DialogTitle>
          <DialogDescription>
            It will appear in your followers&apos; feeds as a repost.
          </DialogDescription>
          <blockquote
            dir="auto"
            className="line-clamp-4 rounded-xl border bg-muted/40 p-3 text-start text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-muted-foreground"
          >
            {post.content || "Media post"}
          </blockquote>
          {repostError && <InlineError message={repostError} />}
          <DialogFooter>
            <Button
              variant="outline"
              className="h-11 rounded-full sm:h-9"
              disabled={reposting}
              onClick={() => setShowRepost(false)}
            >
              Cancel
            </Button>
            <Button
              className="h-11 rounded-full font-bold sm:h-9"
              disabled={reposting}
              onClick={() => void confirmRepost()}
            >
              {reposting ? "Reposting…" : "Repost"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog
        open={editOpen}
        onOpenChange={(open) => !savingEdit && setEditOpen(open)}
      >
        <DialogContent className="rounded-2xl sm:max-w-lg">
          <DialogTitle>Edit post</DialogTitle>
          <DialogDescription>
            Update your post text. The existing media remains attached.
          </DialogDescription>
          <form onSubmit={saveEdit} className="space-y-3" noValidate>
            <Textarea
              autoFocus
              dir="auto"
              maxLength={280}
              value={editContent}
              onChange={(event) => {
                setEditContent(event.target.value)
                setEditError("")
              }}
              className="min-h-32 rounded-xl text-start"
            />
            <div className="text-end text-xs text-muted-foreground">
              {280 - editContent.length}
            </div>
            {editError && <InlineError message={editError} />}
            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full sm:h-9"
                disabled={savingEdit}
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-11 rounded-full font-bold sm:h-9"
                disabled={savingEdit}
              >
                {savingEdit ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog
        open={deleteOpen}
        onOpenChange={(open) => !deleting && setDeleteOpen(open)}
      >
        <DialogContent showCloseButton={false} className="rounded-2xl sm:max-w-md">
          <DialogTitle>Delete this post?</DialogTitle>
          <DialogDescription>
            This removes the post from feeds and conversations. This action
            cannot be undone from the app.
          </DialogDescription>
          {deleteError && <InlineError message={deleteError} />}
          <DialogFooter>
            <Button
              variant="outline"
              className="h-11 rounded-full sm:h-9"
              disabled={deleting}
              onClick={() => setDeleteOpen(false)}
            >
              Cancel
            </Button>
            <Button
              variant="destructive"
              className="h-11 rounded-full font-bold sm:h-9"
              disabled={deleting}
              onClick={() => void confirmDelete()}
            >
              {deleting ? "Deleting…" : "Delete post"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <ComposeDialog
        open={showQuote}
        onOpenChange={setShowQuote}
        mode="quote"
        quotedPost={post}
        onCreated={() => {
          setShowQuote(false)
          onFeedChanged?.()
        }}
      />
    </article>
  )
}
