import { HugeiconsIcon } from "@hugeicons/react"
import { AlertCircleIcon, Loading03Icon } from "@hugeicons/core-free-icons"

import { useMediaUrl } from "@/hooks/use-media-url"
import { cn } from "@workspace/ui/lib/utils"

export function PostMedia({
  mediaId,
  className,
  compact = false,
  onOpen,
}: {
  mediaId: number
  className?: string
  compact?: boolean
  onOpen?: () => void
}) {
  const { url, mimeType, loading, error } = useMediaUrl(mediaId)
  const isVideo = mimeType?.startsWith("video/") ?? false

  if (loading) {
    return (
      <div
        className={cn(
          "relative z-10 flex items-center justify-center rounded-2xl bg-muted text-muted-foreground",
          compact ? "h-36" : "h-64",
          onOpen && "cursor-pointer",
          className
        )}
        onClick={onOpen}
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
          "relative z-10 flex items-center justify-center gap-2 rounded-2xl border bg-muted/50 text-xs text-muted-foreground",
          compact ? "h-28" : "h-40",
          onOpen && "cursor-pointer",
          className
        )}
        onClick={onOpen}
      >
        <HugeiconsIcon icon={AlertCircleIcon} size={16} />
        Media unavailable
      </div>
    )
  }

  return (
    <div
      className={cn(
        "relative z-10 overflow-hidden rounded-2xl border bg-black/5",
        className
      )}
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
          onClick={onOpen}
          className={cn(
            "w-full object-cover",
            onOpen && "cursor-pointer",
            compact ? "max-h-64" : "max-h-[520px]"
          )}
        />
      )}
    </div>
  )
}
