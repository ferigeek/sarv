import { HugeiconsIcon } from "@hugeicons/react"
import {
  ComputerIcon,
  Moon02Icon,
  Sun03Icon,
  Tick02Icon,
} from "@hugeicons/core-free-icons"

import { useTheme, type Theme } from "@/components/theme-provider"
import { Button } from "@workspace/ui/components/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@workspace/ui/components/dropdown-menu"
import { cn } from "@workspace/ui/lib/utils"

const options: Array<{
  value: Theme
  label: string
  icon: typeof Sun03Icon
}> = [
  { value: "light", label: "Light", icon: Sun03Icon },
  { value: "dark", label: "Dark", icon: Moon02Icon },
  { value: "system", label: "System", icon: ComputerIcon },
]

export function ThemeMenu({ compact = false }: { compact?: boolean }) {
  const { theme, setTheme } = useTheme()

  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={
          <Button
            variant="ghost"
            size={compact ? "icon" : "default"}
            className={cn(
              "justify-start rounded-full text-muted-foreground hover:text-foreground",
              compact ? "size-11 sm:size-9" : "h-11 gap-3 px-3"
            )}
          />
        }
      >
        <HugeiconsIcon
          icon={
            theme === "dark"
              ? Moon02Icon
              : theme === "light"
                ? Sun03Icon
                : ComputerIcon
          }
          size={22}
          strokeWidth={1.7}
        />
        {!compact && <span className="font-medium">Theme</span>}
        <span className="sr-only">Change color theme</span>
      </DropdownMenuTrigger>
      <DropdownMenuContent
        align="start"
        side={compact ? "right" : "top"}
        className="w-48"
      >
        {options.map((option) => (
          <DropdownMenuItem
            key={option.value}
            onClick={() => setTheme(option.value)}
            className="min-h-11 cursor-pointer rounded-lg sm:min-h-0"
          >
            <HugeiconsIcon icon={option.icon} size={17} strokeWidth={1.8} />
            <span>{option.label}</span>
            {theme === option.value && (
              <HugeiconsIcon
                icon={Tick02Icon}
                size={16}
                className="ml-auto text-primary"
              />
            )}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
