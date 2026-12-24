import * as React from "react"
import { Link, useLocation, useNavigate } from "react-router"

import { ApiError } from "@/api/client"
import { uploadMedia } from "@/api/media"
import { updateMe } from "@/api/users"
import { useAuth } from "@/auth/auth-context"
import { AuthLayout } from "@/pages/login-page"
import { InlineError } from "@/components/feedback"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"
import { Textarea } from "@workspace/ui/components/textarea"
import { UserAvatar } from "@/components/user-avatar"
import type { Gender } from "@/types/api"

const selectClassName =
  "h-12 w-full rounded-xl border border-input bg-background px-3 text-sm outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"

function registerError(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.detail : fallback
}

export function RegisterPage() {
  const { register, refreshUser } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [step, setStep] = React.useState<1 | 2>(1)
  const [username, setUsername] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [confirmPassword, setConfirmPassword] = React.useState("")
  const [email, setEmail] = React.useState("")
  const [displayName, setDisplayName] = React.useState("")
  const [gender, setGender] = React.useState<Gender>("RATHER_NOT_TO_SAY")
  const [registeredName, setRegisteredName] = React.useState("")
  const [registeredGender, setRegisteredGender] =
    React.useState<Gender>("RATHER_NOT_TO_SAY")
  const [bio, setBio] = React.useState("")
  const [locationValue, setLocationValue] = React.useState("")
  const [file, setFile] = React.useState<File | null>(null)
  const [preview, setPreview] = React.useState<string | null>(null)
  const [error, setError] = React.useState("")
  const [submitting, setSubmitting] = React.useState(false)
  const fileInputRef = React.useRef<HTMLInputElement>(null)

  const redirect = new URLSearchParams(location.search).get("redirect") ?? "/"

  React.useEffect(() => {
    return () => {
      if (preview) URL.revokeObjectURL(preview)
    }
  }, [preview])

  function chooseFile(event: React.ChangeEvent<HTMLInputElement>) {
    const selected = event.target.files?.[0] ?? null
    event.target.value = ""
    if (!selected) return
    if (preview) URL.revokeObjectURL(preview)
    setFile(selected)
    setPreview(URL.createObjectURL(selected))
    setError("")
  }

  async function submitAccount(event: React.FormEvent) {
    event.preventDefault()
    setError("")
    if (
      !username.trim() ||
      !password ||
      !confirmPassword ||
      !email.trim() ||
      !displayName.trim()
    ) {
      setError("All required fields must be filled.")
      return
    }
    if (username.trim().length < 2 || displayName.trim().length < 2) {
      setError("Username and display name must be at least 2 characters.")
      return
    }
    if (password.length < 8 || password.length > 50) {
      setError("Password must be between 8 and 50 characters.")
      return
    }
    if (password !== confirmPassword) {
      setError("Passwords do not match.")
      return
    }

    setSubmitting(true)
    try {
      await register({
        username: username.trim(),
        password,
        confirmPassword,
        email: email.trim(),
        displayName: displayName.trim(),
        gender,
      })
      setRegisteredName(displayName.trim())
      setRegisteredGender(gender)
      setStep(2)
    } catch (caught) {
      setError(registerError(caught, "Registration failed. Please try again."))
    } finally {
      setSubmitting(false)
    }
  }

  async function finishProfile(event: React.FormEvent) {
    event.preventDefault()
    setError("")
    const trimmedBio = bio.trim()
    const trimmedLocation = locationValue.trim()
    if (trimmedBio.length === 1 || trimmedLocation.length === 1) {
      setError("Bio and location must be at least 2 characters when provided.")
      return
    }

    setSubmitting(true)
    try {
      const profilePictureId = file ? (await uploadMedia(file)).id : null
      if (trimmedBio || trimmedLocation || profilePictureId) {
        await updateMe({
          displayName: registeredName,
          gender: registeredGender,
          bio: trimmedBio || null,
          location: trimmedLocation || null,
          profilePictureId,
        })
        await refreshUser()
      }
      navigate(redirect, { replace: true })
    } catch (caught) {
      setError(registerError(caught, "Could not save your profile."))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="mb-8">
        <p className="mb-2 text-sm font-semibold text-primary">
          Step {step} of 2
        </p>
        <h1 className="text-3xl font-bold tracking-tight">
          {step === 1 ? "Create your account" : "Make it yours"}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {step === 1
            ? "Join Sarv in less than a minute."
            : "Add a few details now, or skip and do it later."}
        </p>
      </div>

      {step === 1 ? (
        <form onSubmit={submitAccount} className="space-y-4" noValidate>
          <div className="space-y-2">
            <Label htmlFor="register-username">Username</Label>
            <Input
              id="register-username"
              name="username"
              autoComplete="username"
              value={username}
              onChange={(event) => setUsername(event.target.value)}
              placeholder="At least 2 characters"
              className="h-12 rounded-xl bg-background"
              autoFocus
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-2">
              <Label htmlFor="register-password">Password</Label>
              <Input
                id="register-password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                placeholder="8–50 characters"
                className="h-12 rounded-xl bg-background"
              />
            </div>
            <div className="space-y-2">
              <Label htmlFor="register-confirm">Confirm password</Label>
              <Input
                id="register-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Repeat password"
                className="h-12 rounded-xl bg-background"
              />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="register-email">Email</Label>
            <Input
              id="register-email"
              name="email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              className="h-12 rounded-xl bg-background"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="register-name">Display name</Label>
            <Input
              id="register-name"
              name="displayName"
              dir="auto"
              value={displayName}
              onChange={(event) => setDisplayName(event.target.value)}
              placeholder="How people will see you"
              className="h-12 rounded-xl bg-background text-start"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="register-gender">Gender</Label>
            <select
              id="register-gender"
              value={gender}
              onChange={(event) => setGender(event.target.value as Gender)}
              className={selectClassName}
            >
              <option value="RATHER_NOT_TO_SAY">Rather not say</option>
              <option value="MALE">Male</option>
              <option value="FEMALE">Female</option>
            </select>
          </div>

          {error && <InlineError message={error} />}

          <Button
            type="submit"
            size="lg"
            disabled={submitting}
            className="h-12 w-full rounded-none text-base font-bold"
          >
            {submitting ? "Creating account…" : "Continue"}
          </Button>
        </form>
      ) : (
        <form onSubmit={finishProfile} className="space-y-5" noValidate>
          <div className="flex items-center gap-4">
            {preview ? (
              <img
                src={preview}
                alt="Selected profile"
                className="size-16 rounded-none object-cover"
              />
            ) : (
              <UserAvatar
                profilePictureId={null}
                displayName={registeredName}
                className="size-16"
              />
            )}
            <Button
              type="button"
              variant="outline"
              onClick={() => fileInputRef.current?.click()}
              className="rounded-none"
            >
              {file ? "Choose another photo" : "Choose a photo"}
            </Button>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="sr-only"
              onChange={chooseFile}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="register-bio">Bio</Label>
            <Textarea
              id="register-bio"
              dir="auto"
              value={bio}
              onChange={(event) => setBio(event.target.value)}
              placeholder="Tell people a little about yourself"
              maxLength={255}
              className="min-h-24 rounded-xl bg-background text-start"
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="register-location">Location</Label>
            <Input
              id="register-location"
              dir="auto"
              value={locationValue}
              onChange={(event) => setLocationValue(event.target.value)}
              placeholder="Where are you based?"
              maxLength={30}
              className="h-12 rounded-xl bg-background text-start"
            />
          </div>

          {error && <InlineError message={error} />}

          <div className="flex gap-3">
            <Button
              type="button"
              variant="outline"
              size="lg"
              disabled={submitting}
              onClick={() => navigate(redirect, { replace: true })}
              className="h-12 flex-1 rounded-none"
            >
              Skip for now
            </Button>
            <Button
              type="submit"
              size="lg"
              disabled={submitting}
              className="h-12 flex-1 rounded-none font-bold"
            >
              {submitting ? "Saving…" : "Finish"}
            </Button>
          </div>
        </form>
      )}

      {step === 1 && (
        <p className="mt-8 text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link
            to={{ pathname: "/login", search: location.search }}
            className="font-semibold text-primary hover:underline"
          >
            Sign in
          </Link>
        </p>
      )}
    </AuthLayout>
  )
}
