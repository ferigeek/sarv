import { UserAvatar } from "@/components/user-avatar"
import type { UserSummaryResponse } from "@/types/api"
import { Button } from "@workspace/ui/components/button"

export function UserSummaryRow({
  user,
  isSelf,
  isFollowing,
  busy,
  onOpen,
  onToggleFollow,
}: {
  user: UserSummaryResponse
  isSelf: boolean
  isFollowing: boolean
  busy: boolean
  onOpen: () => void
  onToggleFollow: () => void
}) {
  return (
    <div className="flex items-center gap-3 border-b px-4 py-3 transition-colors hover:bg-muted/25">
      <button
        type="button"
        onClick={onOpen}
        className="flex min-w-0 flex-1 items-center gap-3 rounded-lg text-start focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <UserAvatar
          profilePictureId={user.profilePictureId}
          displayName={user.displayName}
          className="size-10 shrink-0"
        />
        <span className="min-w-0">
          <span className="block truncate text-sm font-bold">
            <bdi dir="auto">{user.displayName}</bdi>
          </span>
          <span className="block truncate text-sm text-muted-foreground">
            <bdi>@{user.username}</bdi>
          </span>
        </span>
      </button>

      {!isSelf && (
        <Button
          variant={isFollowing ? "outline" : "default"}
          size="sm"
          className="h-11 min-w-20 rounded-full font-semibold sm:h-8"
          disabled={busy}
          onClick={(event) => {
            event.stopPropagation()
            onToggleFollow()
          }}
        >
          {busy ? "…" : isFollowing ? "Following" : "Follow"}
        </Button>
      )}
    </div>
  )
}
