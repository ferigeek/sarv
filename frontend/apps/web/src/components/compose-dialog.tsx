import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cancel01Icon,
  Image01Icon,
  Loading03Icon,
} from "@hugeicons/core-free-icons"

import { uploadMedia } from "@/api/media"
import { createPost, getPostAuthor, quotePost } from "@/api/posts"
import type { ApiError } from "@/api/client"
import { useAuth } from "@/auth/auth-context"
import { InlineError } from "@/components/feedback"
import { UserAvatar } from "@/components/user-avatar"
import type { PostResponse, UserSummaryResponse } from "@/types/api"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Textarea } from "@workspace/ui/components/textarea"

const MAX_POST_LENGTH = 280

type ComposeMode = "post" | "comment" | "quote"

type ComposeDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  mode?: ComposeMode
  parentId?: number | null
  quotedPost?: PostResponse | null
  onCreated?: (post: PostResponse) => void
}

export function ComposeDialog({
  open,
  onOpenChange,
  mode = "post",
  parentId = null,
  quotedPost = null,
  onCreated,
}: ComposeDialogProps) {
  const { user } = useAuth()
  const [content, setContent] = React.useState("")
  const [file, setFile] = React.useState<File | null>(null)
  const [preview, setPreview] = React.useState<string | null>(null)
  const [mediaId, setMediaId] = React.useState<number | null>(null)
  const [uploading, setUploading] = React.useState(false)
  const [progress, setProgress] = React.useState(0)
  const [publishing, setPublishing] = React.useState(false)
  const [error, setError] = React.useState("")
  const [original, setOriginal] = React.useState<PostResponse | null>(
    quotedPost
  )
  const [originalAuthor, setOriginalAuthor] =
    React.useState<UserSummaryResponse | null>(null)
  const [originalMissing, setOriginalMissing] = React.useState(false)
  const fileRef = React.useRef<HTMLInputElement>(null)
  const uploadSequence = React.useRef(0)
  const busy = uploading || publishing

  const title =
    mode === "comment"
      ? "Write a reply"
      : mode === "quote"
        ? "Quote post"
        : "Create post"
  const placeholder =
    mode === "comment"
      ? "Post your reply"
      : mode === "quote"
        ? "Add your thoughts"
        : "What's happening?"

  React.useEffect(() => {
    if (open) {
      setOriginal(quotedPost)
      setOriginalMissing(false)
      return
    }

    setContent("")
    setFile(null)
    setMediaId(null)
    setPreview(null)
    setUploading(false)
    setProgress(0)
    setPublishing(false)
    setError("")
    setOriginal(quotedPost)
    setOriginalAuthor(null)
    setOriginalMissing(false)
    uploadSequence.current += 1
  }, [open, quotedPost])

  React.useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  React.useEffect(() => {
    if (!open || mode !== "quote" || !quotedPost?.id) return
    let active = true
    setOriginalMissing(false)

    getPostAuthor(quotedPost.id).then(
      (author) => {
        if (active) setOriginalAuthor(author)
      },
      () => {
        if (active) setOriginalAuthor(null)
      }
    )

    return () => {
      active = false
    }
  }, [open, mode, quotedPost])

  function requestClose(nextOpen: boolean) {
    if (!nextOpen && !busy) onOpenChange(false)
  }

  function clearFile() {
    uploadSequence.current += 1
    if (preview) URL.revokeObjectURL(preview)
    setPreview(null)
    setFile(null)
    setMediaId(null)
    setProgress(0)
    setUploading(false)
    setError("")
  }

  async function startUpload(selected: File) {
    const sequence = ++uploadSequence.current
    setUploading(true)
    setProgress(0)
    setError("")
    try {
      const media = await uploadMedia(selected, (nextProgress) => {
        if (uploadSequence.current === sequence) setProgress(nextProgress)
      })
      if (uploadSequence.current === sequence) {
        setMediaId(media.id)
        setProgress(1)
      }
    } catch (caught) {
      if (uploadSequence.current === sequence) {
        setError(
          caught instanceof Error ? caught.message : "Media upload failed."
        )
      }
    } finally {
      if (uploadSequence.current === sequence) setUploading(false)
    }
  }

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0]
    event.target.value = ""
    if (!selected) return
    if (preview) URL.revokeObjectURL(preview)
    setFile(selected)
    setMediaId(null)
    setPreview(URL.createObjectURL(selected))
    void startUpload(selected)
  }

  async function publish() {
    if (publishing || uploading) return
    const trimmed = content.trim()
    if (!trimmed && mediaId === null) {
      setError("Add some text or media before posting.")
      return
    }
    if (file && mediaId === null) {
      setError("Wait for the attachment to finish uploading, or remove it.")
      return
    }

    setPublishing(true)
    setError("")
    try {
      let created: PostResponse
      if (mode === "quote" && quotedPost) {
        created = await quotePost(quotedPost.id, {
          content: trimmed || null,
          mediaId,
        })
      } else {
        created = await createPost({
          postCategory: mode === "comment" ? "COMMENT" : "NORMAL",
          content: trimmed || null,
          mediaId,
          parentId: mode === "comment" ? parentId : null,
          repostOfId: null,
        })
      }
      onCreated?.(created)
      onOpenChange(false)
    } catch (caught) {
      const apiError = caught as ApiError
      setError(apiError.detail ?? "Could not publish your post.")
    } finally {
      setPublishing(false)
    }
  }

  const remaining = MAX_POST_LENGTH - content.length

  return (
    <Dialog open={open} onOpenChange={requestClose}>
      <DialogContent
        showCloseButton={false}
        className="gap-0 overflow-hidden rounded-2xl p-0 max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:size-full max-sm:max-h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:grid-rows-[auto_minmax(0,1fr)_auto] max-sm:rounded-none max-sm:ring-0 sm:max-w-[600px]"
      >
        <div className="flex h-14 items-center gap-3 border-b px-3 max-sm:h-[calc(3.5rem+env(safe-area-inset-top))] max-sm:pt-[env(safe-area-inset-top)]">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="size-11 rounded-none sm:size-9"
            disabled={busy}
            onClick={() => onOpenChange(false)}
            aria-label="Close composer"
          >
            <HugeiconsIcon icon={Cancel01Icon} size={20} />
          </Button>
          <DialogTitle className="text-base font-bold">{title}</DialogTitle>
        </div>

        <DialogDescription className="sr-only">
          Write and publish a post on Sarv.
        </DialogDescription>

        <div className="max-h-[70dvh] overflow-y-auto p-4 max-sm:max-h-none max-sm:min-h-0">
          <div className="flex gap-3">
            {user && (
              <UserAvatar
                profilePictureId={user.profilePictureId}
                displayName={user.displayName}
                className="size-10 shrink-0"
              />
            )}
            <Textarea
              value={content}
              onChange={(event) => {
                setContent(event.target.value)
                setError("")
              }}
              dir="auto"
              placeholder={placeholder}
              maxLength={MAX_POST_LENGTH}
              autoFocus
              className="min-h-28 resize-none border-0 bg-transparent px-0 py-1 text-start text-lg shadow-none focus-visible:ring-0"
            />
          </div>

          {mode === "quote" && quotedPost && (
            <div className="mt-3 rounded-xl border p-3">
              {originalMissing ? (
                <p className="text-sm text-muted-foreground">
                  The quoted post is unavailable.
                </p>
              ) : original ? (
                <>
                  <p className="text-sm font-semibold">
                    <bdi>
                      {originalAuthor?.displayName ?? `User ${original.userId}`}
                    </bdi>{" "}
                    <bdi className="font-normal text-muted-foreground">
                      @{originalAuthor?.username ?? `user${original.userId}`}
                    </bdi>
                  </p>
                  <p
                    dir="auto"
                    className="mt-1 line-clamp-4 text-start text-sm [overflow-wrap:anywhere] whitespace-pre-wrap text-muted-foreground"
                  >
                    {original.content || "(no text)"}
                  </p>
                </>
              ) : (
                <p className="text-sm text-muted-foreground">
                  Loading quoted post…
                </p>
              )}
            </div>
          )}

          {preview && (
            <div className="relative mt-4 overflow-hidden rounded-2xl border bg-muted">
              {file?.type.startsWith("video/") ? (
                <video
                  src={preview}
                  controls
                  className="max-h-72 w-full bg-black object-contain"
                />
              ) : (
                <img
                  src={preview}
                  alt="Attachment preview"
                  className="max-h-72 w-full object-cover"
                />
              )}
              <Button
                type="button"
                variant="secondary"
                size="icon"
                className="absolute top-2 right-2 size-9 rounded-none bg-background/90 shadow-sm backdrop-blur"
                onClick={clearFile}
                disabled={publishing}
                aria-label="Remove attachment"
              >
                <HugeiconsIcon icon={Cancel01Icon} size={17} />
              </Button>
              {uploading && (
                <div className="absolute inset-x-0 bottom-0">
                  <div className="h-1 bg-black/20">
                    <div
                      className="h-full bg-primary transition-[width]"
                      style={{ width: `${Math.round(progress * 100)}%` }}
                    />
                  </div>
                </div>
              )}
            </div>
          )}

          {error && (
            <div className="mt-3">
              <InlineError message={error} />
            </div>
          )}

          {file && !uploading && mediaId === null && (
            <Button
              type="button"
              variant="outline"
              size="sm"
              className="mt-3 rounded-none"
              onClick={() => void startUpload(file)}
            >
              Retry upload
            </Button>
          )}
        </div>

        <div className="flex items-center justify-between gap-3 border-t px-4 py-3 max-sm:pb-[max(0.75rem,env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-1">
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 rounded-none text-primary sm:size-9"
              onClick={() => fileRef.current?.click()}
              disabled={busy || Boolean(file)}
              aria-label="Add media"
            >
              {uploading ? (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={20}
                  className="animate-spin"
                />
              ) : (
                <HugeiconsIcon icon={Image01Icon} size={20} />
              )}
            </Button>
            <input
              ref={fileRef}
              type="file"
              accept="image/*,video/*"
              className="sr-only"
              onChange={chooseFile}
            />
            {uploading && (
              <span className="text-xs text-muted-foreground">
                Uploading {Math.round(progress * 100)}%
              </span>
            )}
          </div>

          <div className="flex items-center gap-3">
            <span
              className={
                remaining < 0
                  ? "text-xs font-medium text-destructive"
                  : remaining <= 20
                    ? "text-xs font-medium text-amber-500"
                    : "text-xs text-muted-foreground"
              }
              aria-live="polite"
            >
              {remaining}
            </span>
            <Button
              type="button"
              className="h-11 rounded-none px-5 font-bold sm:h-9"
              disabled={
                busy ||
                (!content.trim() && mediaId === null) ||
                (Boolean(file) && mediaId === null)
              }
              onClick={() => void publish()}
            >
              {publishing
                ? "Posting…"
                : mode === "comment"
                  ? "Reply"
                  : mode === "quote"
                    ? "Quote"
                    : "Post"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
