import { useNavigate } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import {
  ComputerIcon,
  FavouriteIcon,
  Logout01Icon,
  Moon02Icon,
  Sun03Icon,
  Tick02Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons"

import { useAuth } from "@/auth/auth-context"
import { useTheme, type Theme } from "@/components/theme-provider"
import { UserAvatar } from "@/components/user-avatar"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

const themeOptions: Array<{
  value: Theme
  label: string
  icon: typeof Sun03Icon
}> = [
  { value: "light", label: "Light", icon: Sun03Icon },
  { value: "dark", label: "Dark", icon: Moon02Icon },
  { value: "system", label: "System", icon: ComputerIcon },
]

const menuItemClass = "min-h-11 cursor-pointer rounded-lg sm:min-h-0"

export function AccountMenu({ compact = false }: { compact?: boolean }) {
  const { user, logout } = useAuth()
  const { theme, setTheme } = useTheme()
  const navigate = useNavigate()

  if (!user) return null

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            className={cn(
              "rounded-none",
              compact
                ? "size-11 justify-center p-0"
                : "h-12 w-full justify-start gap-3 px-2 text-start"
            )}
          />
        }
      >
        <UserAvatar
          profilePictureId={user.profilePictureId}
          displayName={user.displayName}
          className="size-9 shrink-0"
        />
        {!compact && (
          <span className="min-w-0 flex-1">
            <span className="block truncate text-sm font-bold">
              <bdi dir="auto">{user.displayName}</bdi>
            </span>
            <span className="block truncate text-xs font-normal text-muted-foreground">
              <bdi>@{user.username}</bdi>
            </span>
          </span>
        )}
      </DropdownMenuTrigger>

      <DropdownMenuContent align="start" side="top" className="w-64">
        <DropdownMenuGroup>
          <DropdownMenuLabel className="px-3 py-2">
            <span className="block font-semibold text-foreground">
              <bdi dir="auto">{user.displayName}</bdi>
            </span>
            <span className="block font-normal">
              <bdi>@{user.username}</bdi>
            </span>
          </DropdownMenuLabel>
          <DropdownMenuItem
            className={menuItemClass}
            onClick={() => navigate("/profile")}
          >
            <HugeiconsIcon icon={UserCircleIcon} size={18} />
            Profile
          </DropdownMenuItem>
          <DropdownMenuItem
            className={menuItemClass}
            onClick={() => navigate("/liked")}
          >
            <HugeiconsIcon icon={FavouriteIcon} size={18} />
            Reactions
          </DropdownMenuItem>
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuGroup>
          <DropdownMenuLabel>Appearance</DropdownMenuLabel>
          {themeOptions.map((option) => (
            <DropdownMenuItem
              key={option.value}
              className={menuItemClass}
              onClick={() => setTheme(option.value)}
            >
              <HugeiconsIcon icon={option.icon} size={17} />
              {option.label}
              {theme === option.value && (
                <HugeiconsIcon
                  icon={Tick02Icon}
                  size={16}
                  className="ml-auto text-primary"
                />
              )}
            </DropdownMenuItem>
          ))}
        </DropdownMenuGroup>
        <DropdownMenuSeparator />
        <DropdownMenuItem
          variant="destructive"
          className={menuItemClass}
          onClick={() => {
            logout()
            navigate("/login", { replace: true })
          }}
        >
          <HugeiconsIcon icon={Logout01Icon} size={18} />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
