import * as React from "react"
import { HugeiconsIcon } from "@hugeicons/react"
import { AlertCircleIcon, Loading03Icon } from "@hugeicons/core-free-icons"

import { Button } from "@workspace/ui/components/button"
import { Skeleton } from "@workspace/ui/components/skeleton"
import { cn } from "@workspace/ui/lib/utils"

export function PageHeader({
  title,
  subtitle,
  back,
  action,
  className,
}: {
  title: string
  subtitle?: string
  back?: React.ReactNode
  action?: React.ReactNode
  className?: string
}) {
  return (
    <header
      className={cn(
        "sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 flex min-h-14 items-center gap-3 border-b bg-background/85 px-4 backdrop-blur-xl md:top-0",
        className
      )}
    >
      {back}
      <div className="min-w-0 flex-1">
        <h1
          dir="auto"
          className="truncate text-start text-xl font-bold tracking-tight"
        >
          {title}
        </h1>
        {subtitle && (
          <p dir="auto" className="truncate text-xs text-muted-foreground">
            {subtitle}
          </p>
        )}
      </div>
      {action}
    </header>
  )
}

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div
      className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-muted-foreground"
      role="status"
    >
      <HugeiconsIcon icon={Loading03Icon} size={18} className="animate-spin" />
      {label}
    </div>
  )
}

export function ErrorState({
  message,
  onRetry,
  compact = false,
}: {
  message: string
  onRetry?: () => void
  compact?: boolean
}) {
  return (
    <div
      role="alert"
      className={cn(
        "flex flex-col items-center justify-center gap-3 px-6 text-center",
        compact ? "py-6" : "py-16"
      )}
    >
      <HugeiconsIcon
        icon={AlertCircleIcon}
        size={26}
        className="text-destructive"
      />
      <p
        dir="auto"
        className="max-w-sm text-start text-sm [overflow-wrap:anywhere] text-muted-foreground"
      >
        {message}
      </p>
      {onRetry && (
        <Button variant="outline" size="sm" onClick={onRetry}>
          Try again
        </Button>
      )}
    </div>
  )
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string
  description?: string
  action?: React.ReactNode
}) {
  return (
    <div className="flex flex-col items-center gap-2 px-6 py-16 text-center">
      <p dir="auto" className="text-start text-lg font-semibold">
        {title}
      </p>
      {description && (
        <p
          dir="auto"
          className="max-w-sm text-start text-sm leading-relaxed [overflow-wrap:anywhere] text-muted-foreground"
        >
          {description}
        </p>
      )}
      {action}
    </div>
  )
}

export function PostSkeletons({ count = 4 }: { count?: number }) {
  return (
    <div aria-label="Loading posts" role="status">
      {Array.from({ length: count }, (_, index) => (
        <div key={index} className="flex gap-3 border-b p-4">
          <Skeleton className="size-10 shrink-0 rounded-none" />
          <div className="flex-1 space-y-3 pt-1">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-3.5 w-full" />
            <Skeleton className="h-3.5 w-4/5" />
            <Skeleton className="h-3 w-48" />
          </div>
        </div>
      ))}
    </div>
  )
}

export function InlineError({ message }: { message: string }) {
  return (
    <p
      role="alert"
      dir="auto"
      className="rounded-xl border border-destructive/30 bg-destructive/10 px-3 py-2 text-start text-sm [overflow-wrap:anywhere] text-destructive"
    >
      {message}
    </p>
  )
}
