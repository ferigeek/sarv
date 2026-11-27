import { HugeiconsIcon } from "@hugeicons/react"
import { AlertCircleIcon, Loading03Icon } from "@hugeicons/core-free-icons"

import { useMediaUrl } from "@/hooks/use-media-url"
import { cn } from "@workspace/ui/lib/utils"

export function PostMedia({
  mediaId,
  className,
  compact = false,
}: {
  mediaId: number
  className?: string
  compact?: boolean
}) {
  const { url, mimeType, loading, error } = useMediaUrl(mediaId)
  const isVideo = mimeType?.startsWith("video/") ?? false

  if (loading) {
    return (
      <div
        className={cn(
          "flex items-center justify-center rounded-2xl bg-muted text-muted-foreground",
          compact ? "h-36" : "h-64",
          className
        )}
        role="status"
      >
        <HugeiconsIcon
          icon={Loading03Icon}
          size={22}
          className="animate-spin"
        />
      </div>
    )
  }

  if (error || !url) {
    return (
      <div
        className={cn(
          "flex items-center justify-center gap-2 rounded-2xl border bg-muted/50 text-xs text-muted-foreground",
          compact ? "h-28" : "h-40",
          className
        )}
      >
        <HugeiconsIcon icon={AlertCircleIcon} size={16} />
        Media unavailable
      </div>
    )
  }

  return (
    <div
      className={cn("overflow-hidden rounded-2xl border bg-black/5", className)}
    >
      {isVideo ? (
        <video
          src={url}
          controls
          playsInline
          preload="metadata"
          className={cn(
            "w-full bg-black object-contain",
            compact ? "max-h-64" : "max-h-[520px]"
          )}
        />
      ) : (
        <img
          src={url}
          alt="Post attachment"
          loading="lazy"
          className={cn(
            "w-full object-cover",
            compact ? "max-h-64" : "max-h-[520px]"
          )}
        />
      )}
    </div>
  )
}
