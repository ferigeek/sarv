import * as React from "react"
import { Link, useLocation, useNavigate } from "react-router"

import { ApiError } from "@/api/client"
import { useAuth } from "@/auth/auth-context"
import { Brand } from "@/components/brand"
import { InlineError } from "@/components/feedback"
import { ThemeMenu } from "@/components/theme-menu"
import { Button } from "@workspace/ui/components/button"
import { Input } from "@workspace/ui/components/input"
import { Label } from "@workspace/ui/components/label"

export function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh bg-background lg:grid-cols-[minmax(0,1.05fr)_minmax(480px,0.95fr)]">
      <section className="relative hidden overflow-hidden border-r bg-sidebar p-12 lg:flex lg:flex-col lg:justify-between">
        <Brand size={38} />
        <div className="max-w-lg">
          <p className="text-5xl leading-[1.05] font-bold tracking-[-0.045em] text-balance">
            A place for ideas worth sharing.
          </p>
          <p className="mt-6 max-w-md text-lg leading-relaxed text-muted-foreground">
            Follow the people you care about, join conversations, and find
            something new in your feed.
          </p>
        </div>
        <p className="text-xs text-muted-foreground">
          Thoughtful conversations, one post at a time.
        </p>
        <div
          aria-hidden="true"
          className="absolute top-1/4 -right-40 size-[34rem] rounded-none bg-primary/10 blur-3xl"
        />
      </section>

      <section className="relative flex min-h-dvh flex-col px-5 pt-[max(1.5rem,env(safe-area-inset-top))] pb-6 sm:px-10 lg:px-16">
        <div className="flex items-center justify-between lg:justify-end">
          <div className="lg:hidden">
            <Brand size={30} />
          </div>
          <ThemeMenu compact />
        </div>
        <div className="flex flex-1 items-center justify-center py-10">
          <div className="w-full max-w-md">{children}</div>
        </div>
      </section>
    </main>
  )
}

function loginErrorMessage(error: unknown): string {
  if (error instanceof ApiError) {
    if (error.status === 401) return "Invalid username or password."
    return error.detail
  }
  return "Login failed. Please try again."
}

export function LoginPage() {
  const { login } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const [username, setUsername] = React.useState("")
  const [password, setPassword] = React.useState("")
  const [error, setError] = React.useState("")
  const [submitting, setSubmitting] = React.useState(false)

  const redirect =
    (location.state as { from?: string } | null)?.from ??
    new URLSearchParams(location.search).get("redirect") ??
    "/"

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault()
    setError("")
    if (!username.trim() || !password) {
      setError("Username and password are required.")
      return
    }

    setSubmitting(true)
    try {
      await login(username.trim(), password)
      navigate(redirect, { replace: true })
    } catch (caught) {
      setError(loginErrorMessage(caught))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <AuthLayout>
      <div className="mb-8">
        <h1 className="text-3xl font-bold tracking-tight">Sign in to Sarv</h1>
        <p className="mt-2 text-muted-foreground">
          Welcome back. Pick up where you left off.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5" noValidate>
        <div className="space-y-2">
          <Label htmlFor="login-username">Username</Label>
          <Input
            id="login-username"
            name="username"
            autoComplete="username"
            placeholder="Your username"
            value={username}
            onChange={(event) => setUsername(event.target.value)}
            className="h-12 rounded-xl bg-background"
            autoFocus
          />
        </div>

        <div className="space-y-2">
          <Label htmlFor="login-password">Password</Label>
          <Input
            id="login-password"
            name="password"
            type="password"
            autoComplete="current-password"
            placeholder="Your password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="h-12 rounded-xl bg-background"
          />
        </div>

        {error && <InlineError message={error} />}

        <Button
          type="submit"
          size="lg"
          disabled={submitting}
          className="h-12 w-full rounded-none text-base font-bold"
        >
          {submitting ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-8 text-sm text-muted-foreground">
        New to Sarv?{" "}
        <Link
          to={{ pathname: "/register", search: location.search }}
          className="font-semibold text-primary hover:underline"
        >
          Create an account
        </Link>
      </p>
    </AuthLayout>
  )
}
