import * as React from "react"
import { useNavigate, useParams } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import { ArrowLeft01Icon } from "@hugeicons/core-free-icons"

import {
  follow,
  getFollowers,
  getFollowing,
  getFollowStatus,
  unfollow,
} from "@/api/follows"
import { useAuth } from "@/auth/auth-context"
import {
  EmptyState,
  ErrorState,
  InlineError,
  PageHeader,
  PostSkeletons,
} from "@/components/feedback"
import { UserSummaryRow } from "@/components/user-summary-row"
import { errorMessage } from "@/lib/format"
import type { UserSummaryResponse } from "@/types/api"
import { Button } from "@workspace/ui/components/button"

type FollowListPageProps = {
  kind: "followers" | "following"
}

export function FollowListPage({ kind }: FollowListPageProps) {
  const { id } = useParams()
  const { user: currentUser } = useAuth()
  const navigate = useNavigate()
  const targetId = id ? Number(id) : currentUser?.id
  const isOwnList = Boolean(currentUser && targetId === currentUser.id)
  const [users, setUsers] = React.useState<UserSummaryResponse[]>([])
  const [followingIds, setFollowingIds] = React.useState<Set<number>>(new Set())
  const [page, setPage] = React.useState(0)
  const [hasMore, setHasMore] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [busyId, setBusyId] = React.useState<number | null>(null)
  const [error, setError] = React.useState("")
  const [actionError, setActionError] = React.useState("")
  const sequence = React.useRef(0)

  const loadFollowingState = React.useCallback(
    async (people: UserSummaryResponse[]) => {
      if (!currentUser) {
        setFollowingIds(new Set())
        return
      }
      const candidates = people.filter(
        (person) => person.id !== currentUser.id
      )
      const statuses = await Promise.allSettled(
        candidates.map((person) => getFollowStatus(person.id))
      )
      setFollowingIds((current) => {
        const next = new Set(current)
        candidates.forEach((person, index) => {
          const status = statuses[index]
          if (status?.status !== "fulfilled") return
          if (status.value.following) next.add(person.id)
          else next.delete(person.id)
        })
        return next
      })
    },
    [currentUser]
  )

  React.useEffect(() => {
    if (!targetId) {
      setLoading(false)
      setError("This list could not be found.")
      return
    }

    const requestId = ++sequence.current
    setLoading(true)
    setError("")
    setFollowingIds(new Set())
    const request =
      kind === "followers"
        ? getFollowers(targetId, { page: 0, size: 20 })
        : getFollowing(targetId, { page: 0, size: 20 })

    request
      .then(async (result) => {
        if (sequence.current !== requestId) return
        setUsers(result.content)
        await loadFollowingState(result.content)
        if (sequence.current !== requestId) return
        setPage(result.page.number)
        setHasMore(
          result.content.length > 0 &&
            result.page.number + 1 < result.page.totalPages
        )
      })
      .catch((caught) => {
        if (sequence.current !== requestId) return
        setError(errorMessage(caught, "Couldn’t load this list."))
        setUsers([])
      })
      .finally(() => {
        if (sequence.current === requestId) setLoading(false)
      })
  }, [kind, targetId, loadFollowingState])

  async function loadMore() {
    if (!targetId || loading) return
    const requestId = ++sequence.current
    setLoading(true)
    setError("")
    try {
      const result =
        kind === "followers"
          ? await getFollowers(targetId, { page: page + 1, size: 20 })
          : await getFollowing(targetId, { page: page + 1, size: 20 })
      if (sequence.current !== requestId) return
      setUsers((current) => [...current, ...result.content])
      await loadFollowingState(result.content)
      if (sequence.current !== requestId) return
      setPage(result.page.number)
      setHasMore(
        result.content.length > 0 &&
          result.page.number + 1 < result.page.totalPages
      )
    } catch (caught) {
      if (sequence.current === requestId) {
        setError(errorMessage(caught, "Couldn’t load more people."))
      }
    } finally {
      if (sequence.current === requestId) setLoading(false)
    }
  }

  async function toggleFollow(person: UserSummaryResponse) {
    if (busyId !== null || !currentUser) return
    const wasFollowing = followingIds.has(person.id)
    setBusyId(person.id)
    setActionError("")
    try {
      if (wasFollowing) await unfollow(person.id)
      else await follow(person.id)
      setFollowingIds((current) => {
        const next = new Set(current)
        if (wasFollowing) next.delete(person.id)
        else next.add(person.id)
        return next
      })
      if (wasFollowing && isOwnList && kind === "following") {
        setUsers((current) => current.filter((entry) => entry.id !== person.id))
      }
    } catch (caught) {
      setActionError(errorMessage(caught, "Couldn’t update follow status."))
    } finally {
      setBusyId(null)
    }
  }

  const title = kind === "followers" ? "Followers" : "Following"

  return (
    <section aria-label={title}>
      <PageHeader
        title={title}
        subtitle={isOwnList ? "Your network" : undefined}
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

      {actionError && (
        <div className="p-3">
          <InlineError message={actionError} />
        </div>
      )}

      {loading && users.length === 0 ? (
        <PostSkeletons count={5} />
      ) : error && users.length === 0 ? (
        <ErrorState message={error} onRetry={() => navigate(0)} />
      ) : users.length === 0 ? (
        <EmptyState
          title={
            kind === "followers"
              ? "No followers yet"
              : "Not following anyone yet"
          }
          description={
            kind === "followers"
              ? "When people follow this profile, they’ll appear here."
              : "Follow people to see them in this list."
          }
        />
      ) : (
        <>
          {users.map((person) => (
            <UserSummaryRow
              key={person.id}
              user={person}
              isSelf={person.id === currentUser?.id}
              isFollowing={followingIds.has(person.id)}
              busy={busyId === person.id}
              onOpen={() => navigate(`/profile/${person.id}`)}
              onToggleFollow={() => void toggleFollow(person)}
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
