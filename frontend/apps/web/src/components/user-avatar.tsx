import { useMediaUrl } from "@/hooks/use-media-url"
import {
  Avatar,
  AvatarFallback,
  AvatarImage,
} from "@workspace/ui/components/avatar"
import { cn } from "@workspace/ui/lib/utils"
import { HugeiconsIcon } from "@hugeicons/react"
import { UserIcon } from "@hugeicons/core-free-icons"

type UserAvatarProps = {
  profilePictureId: number | null | undefined
  displayName?: string
  className?: string
  size?: "sm" | "default" | "lg"
}

export function UserAvatar({
  profilePictureId,
  displayName = "",
  className,
  size = "default",
}: UserAvatarProps) {
  const { url } = useMediaUrl(profilePictureId)
  const initial = displayName.trim().charAt(0).toUpperCase()

  return (
    <Avatar size={size} className={cn("shrink-0 bg-muted", className)}>
      {url ? <AvatarImage src={url} alt="" /> : null}
      <AvatarFallback
        aria-hidden="true"
        className="bg-muted text-muted-foreground"
      >
        {initial || <HugeiconsIcon icon={UserIcon} size={18} />}
      </AvatarFallback>
    </Avatar>
  )
}
