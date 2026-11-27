import * as React from "react"

type ErrorBoundaryState = {
  error: Error | null
}

export class AppErrorBoundary extends React.Component<
  { children: React.ReactNode },
  ErrorBoundaryState
> {
  state: ErrorBoundaryState = { error: null }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { error }
  }

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("Sarv UI crashed", error, info)
  }

  render() {
    if (!this.state.error) return this.props.children

    return (
      <main className="flex min-h-dvh items-center justify-center bg-background px-6">
        <div className="max-w-md text-center">
          <img
            src="/icons/icon_sarv_128.png"
            alt=""
            className="mx-auto size-14 rounded-[22%]"
          />
          <h1 className="mt-5 text-2xl font-bold">Something went wrong</h1>
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            The page couldn&apos;t be displayed. Reload to try again; your
            session will be restored.
          </p>
          <button
            type="button"
            className="mt-6 h-10 rounded-full bg-primary px-5 text-sm font-bold text-primary-foreground"
            onClick={() => window.location.reload()}
          >
            Reload Sarv
          </button>
        </div>
      </main>
    )
  }
}
