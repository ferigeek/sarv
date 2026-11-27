import * as React from "react"
import { useNavigate } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  Cancel01Icon,
  Loading03Icon,
  Search01Icon,
  UserIcon,
} from "@hugeicons/core-free-icons"

import { searchPosts } from "@/api/posts"
import { searchUsers } from "@/api/users"
import { PostMedia } from "@/components/post-media"
import { UserAvatar } from "@/components/user-avatar"
import { formatPostDate } from "@/lib/format"
import type { PostResponse, UserSummaryResponse } from "@/types/api"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { cn } from "@workspace/ui/lib/utils"

type SearchTab = "all" | "people" | "posts"

const tabs: Array<{ value: SearchTab; label: string }> = [
  { value: "all", label: "All" },
  { value: "people", label: "People" },
  { value: "posts", label: "Posts" },
]

export function SearchDialog({
  open,
  onOpenChange,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
}) {
  const navigate = useNavigate()
  const [query, setQuery] = React.useState("")
  const [tab, setTab] = React.useState<SearchTab>("all")
  const [users, setUsers] = React.useState<UserSummaryResponse[]>([])
  const [posts, setPosts] = React.useState<PostResponse[]>([])
  const [loading, setLoading] = React.useState(false)
  const [error, setError] = React.useState("")
  const sequence = React.useRef(0)

  React.useEffect(() => {
    if (!open) {
      setQuery("")
      setTab("all")
      setUsers([])
      setPosts([])
      setError("")
      setLoading(false)
      sequence.current += 1
      return
    }
  }, [open])

  React.useEffect(() => {
    if (!open) return
    const trimmed = query.trim()
    if (!trimmed) {
      sequence.current += 1
      setUsers([])
      setPosts([])
      setLoading(false)
      setError("")
      return
    }

    const requestId = ++sequence.current
    setLoading(true)
    setError("")
    const timer = window.setTimeout(() => {
      const size = tab === "all" ? 5 : 12
      const usersPromise =
        tab === "posts"
          ? Promise.resolve({ content: [] as UserSummaryResponse[] })
          : searchUsers(trimmed, { size })
      const postsPromise =
        tab === "people"
          ? Promise.resolve({ content: [] as PostResponse[] })
          : searchPosts(trimmed, { page: 0, size })

      Promise.allSettled([usersPromise, postsPromise])
        .then(([userResult, postResult]) => {
          if (sequence.current !== requestId) return
          if (userResult.status === "fulfilled")
            setUsers(userResult.value.content)
          if (postResult.status === "fulfilled")
            setPosts(postResult.value.content)

          if (
            userResult.status === "rejected" &&
            postResult.status === "rejected"
          ) {
            setError("Search is unavailable right now. Try again.")
          } else {
            setError("")
          }
        })
        .finally(() => {
          if (sequence.current === requestId) setLoading(false)
        })
    }, 300)

    return () => window.clearTimeout(timer)
  }, [query, tab, open])

  function select(path: string) {
    onOpenChange(false)
    navigate(path)
  }

  const trimmed = query.trim()
  const showUsers = tab !== "posts"
  const showPosts = tab !== "people"

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        showCloseButton={false}
        className="top-[12%] max-h-[80dvh] translate-y-0 gap-0 overflow-hidden rounded-2xl p-0 max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:flex max-sm:h-dvh max-sm:max-h-dvh max-sm:w-full max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:flex-col max-sm:rounded-none max-sm:pt-[env(safe-area-inset-top)] max-sm:ring-0 sm:max-w-[600px]"
      >
        <DialogTitle className="sr-only">Search Sarv</DialogTitle>
        <DialogDescription className="sr-only">
          Search for people and posts.
        </DialogDescription>

        <div className="shrink-0 border-b p-3">
          <div className="flex items-center gap-2">
            <div className="flex h-11 min-w-0 flex-1 items-center gap-2 rounded-full bg-muted px-4 focus-within:ring-2 focus-within:ring-primary/60">
              <HugeiconsIcon
                icon={Search01Icon}
                size={19}
                className="shrink-0 text-muted-foreground"
              />
              <Input
                dir="auto"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder="Search Sarv"
                autoFocus
                className="h-10 min-w-0 rounded-none border-0 bg-transparent px-0 text-start shadow-none focus-visible:ring-0"
              />
              {loading && (
                <HugeiconsIcon
                  icon={Loading03Icon}
                  size={17}
                  className="shrink-0 animate-spin text-muted-foreground"
                />
              )}
            </div>
            <Button
              type="button"
              variant="ghost"
              size="icon"
              className="size-11 shrink-0 rounded-full"
              aria-label="Close search"
              onClick={() => onOpenChange(false)}
            >
              <HugeiconsIcon icon={Cancel01Icon} size={20} />
            </Button>
          </div>

          <div
            className="mt-3 flex gap-1"
            role="tablist"
            aria-label="Search type"
          >
            {tabs.map((item) => (
              <button
                key={item.value}
                type="button"
                role="tab"
                aria-selected={tab === item.value}
                onClick={() => setTab(item.value)}
                className={cn(
                  "min-h-11 rounded-full px-4 text-sm text-muted-foreground transition-colors hover:bg-muted hover:text-foreground sm:min-h-9 sm:px-3.5",
                  tab === item.value && "bg-muted font-semibold text-foreground"
                )}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        <div className="max-h-[58dvh] overflow-y-auto max-sm:max-h-none max-sm:min-h-0 max-sm:flex-1">
          {!trimmed ? (
            <div className="flex flex-col items-center gap-2 px-6 py-14 text-center">
              <HugeiconsIcon
                icon={Search01Icon}
                size={28}
                className="text-muted-foreground"
              />
              <p className="font-semibold">Find what you&apos;re looking for</p>
              <p className="text-sm text-muted-foreground">
                Search for people or posts across Sarv.
              </p>
            </div>
          ) : error ? (
            <p
              role="alert"
              className="px-6 py-10 text-center text-sm text-destructive"
            >
              {error}
            </p>
          ) : loading && !users.length && !posts.length ? (
            <p className="px-6 py-10 text-center text-sm text-muted-foreground">
              Searching…
            </p>
          ) : (
            <>
              {showUsers && (
                <section aria-label="People">
                  {tab === "all" && (
                    <div className="flex items-center justify-between px-4 py-2">
                      <h2 className="text-sm font-bold">People</h2>
                      {users.length > 0 && (
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-xs"
                          onClick={() => setTab("people")}
                        >
                          See all
                        </Button>
                      )}
                    </div>
                  )}
                  {users.length === 0 ? (
                    <p className="px-6 py-6 text-center text-sm text-muted-foreground">
                      No people found.
                    </p>
                  ) : (
                    users.map((person) => (
                      <button
                        key={person.id}
                        type="button"
                        onClick={() => select(`/profile/${person.id}`)}
                        className="flex w-full items-center gap-3 px-4 py-3 text-start transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                      >
                        <UserAvatar
                          profilePictureId={person.profilePictureId}
                          displayName={person.displayName}
                          className="size-10 shrink-0"
                        />
                        <span className="min-w-0">
                          <span className="block truncate text-sm font-bold">
                            <bdi dir="auto">{person.displayName}</bdi>
                          </span>
                          <span className="block truncate text-sm text-muted-foreground">
                            <bdi>@{person.username}</bdi>
                          </span>
                        </span>
                      </button>
                    ))
                  )}
                </section>
              )}

              {showPosts && (
                <section aria-label="Posts" className="border-t">
                  {tab === "all" && (
                    <div className="flex items-center justify-between px-4 py-2">
                      <h2 className="text-sm font-bold">Posts</h2>
                      {posts.length > 0 && (
                        <Button
                          variant="link"
                          size="sm"
                          className="h-auto p-0 text-xs"
                          onClick={() => setTab("posts")}
                        >
                          See all
                        </Button>
                      )}
                    </div>
                  )}
                  {posts.length === 0 ? (
                    <p className="px-6 py-6 text-center text-sm text-muted-foreground">
                      No posts found.
                    </p>
                  ) : (
                    posts.map((post) => (
                      <button
                        key={post.id}
                        type="button"
                        onClick={() => select(`/post/${post.id}`)}
                        className="block w-full px-4 py-3 text-start transition-colors hover:bg-muted/60 focus-visible:bg-muted focus-visible:outline-none"
                      >
                        <div
                          dir="ltr"
                          className="flex items-center gap-1.5 text-xs text-muted-foreground"
                        >
                          <HugeiconsIcon icon={UserIcon} size={13} />
                          User {post.userId}
                          <span>·</span>
                          <span>{formatPostDate(post.createdAt)}</span>
                        </div>
                        <p
                          dir="auto"
                          className="mt-1 line-clamp-2 text-start text-sm [overflow-wrap:anywhere] whitespace-pre-wrap"
                        >
                          {post.content ||
                            (post.postCategory === "REPOST"
                              ? "Repost"
                              : "(no text)")}
                        </p>
                        {post.mediaId && (
                          <PostMedia
                            mediaId={post.mediaId}
                            compact
                            className="mt-2 max-h-40"
                          />
                        )}
                      </button>
                    ))
                  )}
                </section>
              )}
            </>
          )}
        </div>
      </DialogContent>
    </Dialog>
  )
}
