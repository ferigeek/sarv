import * as React from "react"
import { useNavigate, useParams } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ArrowLeft01Icon,
  Location01Icon,
  PencilEdit01Icon,
} from "@hugeicons/core-free-icons"

import { follow, getFollowing, unfollow } from "@/api/follows"
import { uploadMedia } from "@/api/media"
import {
  getMe,
  getUser,
  getUserPosts,
  getUserStats,
  updateMe,
} from "@/api/users"
import { useAuth } from "@/auth/auth-context"
import {
  EmptyState,
  ErrorState,
  InlineError,
  LoadingState,
  PageHeader,
  PostSkeletons,
} from "@/components/feedback"
import { PostCard } from "@/components/post-card"
import { UserAvatar } from "@/components/user-avatar"
import { errorMessage, formatCount } from "@/lib/format"
import type {
  Gender,
  PostResponse,
  UserResponse,
  UserStatsResponse,
} from "@/types/api"
import { Button } from "@workspace/ui/components/button"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogTitle,
} from "@workspace/ui/components/dialog"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Textarea } from "@workspace/ui/components/textarea"

const POSTS_PAGE_SIZE = 10

export function ProfilePage() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user: currentUser, refreshUser } = useAuth()
  const profileId = id ? Number(id) : currentUser?.id
  const [profile, setProfile] = React.useState<UserResponse | null>(null)
  const [stats, setStats] = React.useState<UserStatsResponse | null>(null)
  const [posts, setPosts] = React.useState<PostResponse[]>([])
  const [page, setPage] = React.useState(0)
  const [hasMore, setHasMore] = React.useState(false)
  const [loading, setLoading] = React.useState(true)
  const [loadingPosts, setLoadingPosts] = React.useState(false)
  const [error, setError] = React.useState("")
  const [postsError, setPostsError] = React.useState("")
  const [following, setFollowing] = React.useState(false)
  const [followBusy, setFollowBusy] = React.useState(false)
  const [followError, setFollowError] = React.useState("")
  const [editOpen, setEditOpen] = React.useState(false)
  const [displayName, setDisplayName] = React.useState("")
  const [bio, setBio] = React.useState("")
  const [location, setLocation] = React.useState("")
  const [gender, setGender] = React.useState<Gender>("RATHER_NOT_TO_SAY")
  const [avatarFile, setAvatarFile] = React.useState<File | null>(null)
  const [avatarPreview, setAvatarPreview] = React.useState<string | null>(null)
  const [saving, setSaving] = React.useState(false)
  const [saveError, setSaveError] = React.useState("")
  const [saved, setSaved] = React.useState(false)
  const avatarInput = React.useRef<HTMLInputElement>(null)
  const requestSequence = React.useRef(0)

  const isSelf = Boolean(
    currentUser && profile && currentUser.id === profile.id
  )

  React.useEffect(() => {
    return () => {
      if (avatarPreview) URL.revokeObjectURL(avatarPreview)
    }
  }, [avatarPreview])

  const loadPosts = React.useCallback(
    async (targetId: number, pageNumber: number, append: boolean) => {
      setLoadingPosts(true)
      setPostsError("")
      try {
        const result = await getUserPosts(targetId, {
          page: pageNumber,
          size: POSTS_PAGE_SIZE,
        })
        setPosts((current) =>
          append ? [...current, ...result.content] : result.content
        )
        setPage(result.page.number)
        setHasMore(
          result.content.length > 0 &&
            result.page.number + 1 < result.page.totalPages
        )
      } catch (caught) {
        setPostsError(errorMessage(caught, "Couldn’t load these posts."))
        if (!append) setPosts([])
      } finally {
        setLoadingPosts(false)
      }
    },
    []
  )

  React.useEffect(() => {
    if (!profileId) {
      setLoading(false)
      setError("We couldn’t find that profile.")
      return
    }

    const sequence = ++requestSequence.current
    setLoading(true)
    setError("")
    setProfile(null)
    setStats(null)
    setPosts([])
    setHasMore(false)
    setFollowing(false)
    setSaved(false)
    setEditOpen(false)

    const load = async () => {
      try {
        const isOwn = currentUser?.id === profileId
        const loadedProfile = isOwn ? await getMe() : await getUser(profileId)
        if (requestSequence.current !== sequence) return
        setProfile(loadedProfile)
        setDisplayName(loadedProfile.displayName)
        setBio(loadedProfile.bio ?? "")
        setLocation(loadedProfile.location ?? "")
        setGender(loadedProfile.gender)

        const [loadedStats, followedPage] = await Promise.allSettled([
          getUserStats(profileId),
          !isOwn && currentUser
            ? getFollowing(currentUser.id, { page: 0, size: 100 })
            : Promise.resolve(null),
        ])
        if (requestSequence.current !== sequence) return
        if (loadedStats.status === "fulfilled") setStats(loadedStats.value)
        if (
          followedPage.status === "fulfilled" &&
          followedPage.value &&
          !isOwn
        ) {
          setFollowing(
            followedPage.value.content.some((person) => person.id === profileId)
          )
        }

        await loadPosts(profileId, 0, false)
      } catch (caught) {
        if (requestSequence.current !== sequence) return
        setError(errorMessage(caught, "Couldn’t load this profile."))
      } finally {
        if (requestSequence.current === sequence) setLoading(false)
      }
    }

    void load()
  }, [profileId, currentUser, loadPosts])

  async function toggleFollow() {
    if (!profile || followBusy) return
    setFollowBusy(true)
    setFollowError("")
    try {
      if (following) await unfollow(profile.id)
      else await follow(profile.id)
      setFollowing((value) => !value)
      setStats((current) =>
        current
          ? {
              ...current,
              followerCount: Math.max(
                0,
                current.followerCount + (following ? -1 : 1)
              ),
            }
          : current
      )
    } catch (caught) {
      setFollowError(errorMessage(caught, "Couldn’t update follow status."))
    } finally {
      setFollowBusy(false)
    }
  }

  function chooseAvatar(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ""
    if (!file) return
    if (avatarPreview) URL.revokeObjectURL(avatarPreview)
    setAvatarFile(file)
    setAvatarPreview(URL.createObjectURL(file))
    setSaveError("")
  }

  async function saveProfile(event: React.FormEvent) {
    event.preventDefault()
    if (!profile || saving) return
    const trimmedName = displayName.trim()
    const trimmedBio = bio.trim()
    const trimmedLocation = location.trim()
    if (trimmedName.length < 2) {
      setSaveError("Display name must be at least 2 characters.")
      return
    }
    if (trimmedBio.length === 1 || trimmedLocation.length === 1) {
      setSaveError(
        "Bio and location must be at least 2 characters when provided."
      )
      return
    }

    setSaving(true)
    setSaveError("")
    try {
      const profilePictureId = avatarFile
        ? (await uploadMedia(avatarFile)).id
        : profile.profilePictureId
      const updated = await updateMe({
        displayName: trimmedName,
        bio: trimmedBio || null,
        location: trimmedLocation || null,
        profilePictureId,
        gender,
      })
      setProfile(updated)
      setAvatarFile(null)
      if (avatarPreview) URL.revokeObjectURL(avatarPreview)
      setAvatarPreview(null)
      setEditOpen(false)
      setSaved(true)
      await refreshUser()
    } catch (caught) {
      setSaveError(errorMessage(caught, "Couldn’t save your profile."))
    } finally {
      setSaving(false)
    }
  }

  function goBack() {
    if (window.history.length > 1) navigate(-1)
    else navigate("/")
  }

  if (loading) {
    return (
      <section>
        <PageHeader
          title="Profile"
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
        <LoadingState label="Loading profile" />
      </section>
    )
  }

  if (error || !profile) {
    return (
      <section>
        <PageHeader
          title="Profile"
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
          message={error || "Profile not found."}
          onRetry={() => navigate(0)}
        />
      </section>
    )
  }

  return (
    <section aria-label={`${profile.displayName}'s profile`}>
      <PageHeader
        title={profile.displayName}
        subtitle={`${formatCount(posts.length)} posts`}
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

      <div className="h-32 bg-gradient-to-br from-primary/30 via-primary/10 to-sky-400/20 sm:h-40" />

      <div className="px-4 pb-4">
        <div className="-mt-12 flex items-end justify-between gap-3 sm:-mt-14">
          <div className="rounded-full bg-background p-1">
            {avatarPreview ? (
              <img
                src={avatarPreview}
                alt=""
                className="size-24 rounded-full object-cover sm:size-28"
              />
            ) : (
              <UserAvatar
                profilePictureId={profile.profilePictureId}
                displayName={profile.displayName}
                className="size-24 sm:size-28"
              />
            )}
          </div>

          <div className="pb-1">
            {isSelf ? (
              <Button
                variant="outline"
                className="h-11 rounded-full font-semibold sm:h-9"
                onClick={() => setEditOpen(true)}
              >
                <HugeiconsIcon icon={PencilEdit01Icon} size={16} />
                Edit profile
              </Button>
            ) : (
              <Button
                variant={following ? "outline" : "default"}
                className="h-11 min-w-24 rounded-full font-bold sm:h-9"
                disabled={followBusy}
                onClick={() => void toggleFollow()}
              >
                {followBusy ? "Updating…" : following ? "Following" : "Follow"}
              </Button>
            )}
          </div>
        </div>

        <div className="mt-3 min-w-0">
          <h2
            dir="auto"
            className="text-start text-2xl leading-tight font-bold [overflow-wrap:anywhere]"
          >
            {profile.displayName}
          </h2>
          <p className="text-sm text-muted-foreground">
            <bdi>@{profile.username}</bdi>
          </p>
        </div>

        {profile.bio && (
          <p
            dir="auto"
            className="mt-3 text-start text-[15px] leading-relaxed [overflow-wrap:anywhere] whitespace-pre-wrap"
          >
            {profile.bio}
          </p>
        )}

        <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {profile.location && (
            <span
              dir="auto"
              className="inline-flex min-h-11 min-w-0 items-center gap-1.5 sm:min-h-0"
            >
              <HugeiconsIcon icon={Location01Icon} size={16} />
              <bdi dir="auto" className="[overflow-wrap:anywhere]">
                {profile.location}
              </bdi>
            </span>
          )}
        </div>

        <div className="mt-1 flex gap-4 text-sm sm:mt-3 sm:gap-5">
          <button
            type="button"
            onClick={() => navigate(`/following/${profile.id}`)}
            className="min-h-11 px-1 hover:underline sm:min-h-0 sm:px-0"
          >
            <strong>{formatCount(stats?.followingCount ?? 0)}</strong>{" "}
            <span className="text-muted-foreground">Following</span>
          </button>
          <button
            type="button"
            onClick={() => navigate(`/followers/${profile.id}`)}
            className="min-h-11 px-1 hover:underline sm:min-h-0 sm:px-0"
          >
            <strong>{formatCount(stats?.followerCount ?? 0)}</strong>{" "}
            <span className="text-muted-foreground">Followers</span>
          </button>
        </div>

        {followError && (
          <div className="mt-3">
            <InlineError message={followError} />
          </div>
        )}
        {saved && (
          <p className="mt-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-sm text-emerald-600 dark:text-emerald-400">
            Profile updated.
          </p>
        )}
      </div>

      <div className="border-y px-4 py-3">
        <h3 className="font-bold">Posts</h3>
      </div>

      {loadingPosts && posts.length === 0 ? (
        <PostSkeletons count={3} />
      ) : postsError && posts.length === 0 ? (
        <ErrorState
          message={postsError}
          onRetry={() => void loadPosts(profile.id, 0, false)}
        />
      ) : posts.length === 0 ? (
        <EmptyState
          title="No posts yet"
          description={
            isSelf
              ? "When you post, it will show up here."
              : `${profile.displayName} hasn’t posted yet.`
          }
        />
      ) : (
        <>
          {posts.map((post) => (
            <PostCard
              key={post.id}
              post={post}
              onFeedChanged={() => void loadPosts(profile.id, 0, false)}
            />
          ))}
          {postsError && (
            <ErrorState
              message={postsError}
              onRetry={() => void loadPosts(profile.id, page + 1, true)}
              compact
            />
          )}
          {hasMore && (
            <div className="flex justify-center p-5">
              <Button
                variant="outline"
                className="rounded-full"
                disabled={loadingPosts}
                onClick={() => void loadPosts(profile.id, page + 1, true)}
              >
                {loadingPosts ? "Loading…" : "Load more posts"}
              </Button>
            </div>
          )}
        </>
      )}

      <Dialog
        open={editOpen}
        onOpenChange={(open) => !saving && setEditOpen(open)}
      >
        <DialogContent className="max-h-[90dvh] overflow-y-auto rounded-2xl max-sm:inset-0 max-sm:top-0 max-sm:left-0 max-sm:h-dvh max-sm:max-h-dvh max-sm:max-w-none max-sm:translate-x-0 max-sm:translate-y-0 max-sm:rounded-none max-sm:pt-[calc(1.5rem+env(safe-area-inset-top))] max-sm:pb-[max(1.5rem,env(safe-area-inset-bottom))] max-sm:ring-0 sm:max-w-lg">
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>
            Keep your public profile up to date.
          </DialogDescription>
          <form onSubmit={saveProfile} className="space-y-4" noValidate>
            <div className="flex flex-wrap items-center gap-4">
              {avatarPreview ? (
                <img
                  src={avatarPreview}
                  alt="Selected profile"
                  className="size-16 rounded-full object-cover"
                />
              ) : (
                <UserAvatar
                  profilePictureId={profile.profilePictureId}
                  displayName={profile.displayName}
                  className="size-16"
                />
              )}
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full sm:h-9"
                disabled={saving}
                onClick={() => avatarInput.current?.click()}
              >
                Change photo
              </Button>
              <input
                ref={avatarInput}
                type="file"
                accept="image/*"
                className="sr-only"
                onChange={chooseAvatar}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-name">Display name</Label>
              <Input
                id="profile-name"
                dir="auto"
                value={displayName}
                onChange={(event) => setDisplayName(event.target.value)}
                className="h-11 rounded-xl text-start"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-bio">Bio</Label>
              <Textarea
                id="profile-bio"
                dir="auto"
                value={bio}
                onChange={(event) => setBio(event.target.value)}
                maxLength={255}
                className="min-h-24 rounded-xl text-start"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-location">Location</Label>
              <Input
                id="profile-location"
                dir="auto"
                value={location}
                onChange={(event) => setLocation(event.target.value)}
                maxLength={30}
                className="h-11 rounded-xl text-start"
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="profile-gender">Gender</Label>
              <select
                id="profile-gender"
                value={gender}
                onChange={(event) => setGender(event.target.value as Gender)}
                className="h-11 w-full rounded-xl border bg-background px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
              >
                <option value="RATHER_NOT_TO_SAY">Rather not say</option>
                <option value="MALE">Male</option>
                <option value="FEMALE">Female</option>
              </select>
            </div>

            {saveError && <InlineError message={saveError} />}

            <DialogFooter>
              <Button
                type="button"
                variant="outline"
                className="h-11 rounded-full sm:h-9"
                disabled={saving}
                onClick={() => setEditOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                className="h-11 rounded-full font-bold sm:h-9"
                disabled={saving}
              >
                {saving ? "Saving…" : "Save changes"}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </section>
  )
}
