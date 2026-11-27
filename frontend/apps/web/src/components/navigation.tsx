import { NavLink, useLocation } from "react-router"
import { HugeiconsIcon } from "@hugeicons/react"
import type { IconSvgElement } from "@hugeicons/react"
import {
  Add01Icon,
  FavouriteIcon,
  Home01Icon,
  Search01Icon,
  UserCircleIcon,
} from "@hugeicons/core-free-icons"

import { AccountMenu } from "@/components/account-menu"
import { Brand } from "@/components/brand"
import { Button } from "@workspace/ui/components/button"
import { cn } from "@workspace/ui/lib/utils"

function navClass({ isActive }: { isActive: boolean }) {
  return cn(
    "group flex h-12 items-center gap-4 rounded-full px-3 text-lg text-foreground transition-colors hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none",
    isActive && "font-bold"
  )
}

function NavItem({
  to,
  icon,
  label,
  end,
}: {
  to: string
  icon: IconSvgElement
  label: string
  end?: boolean
}) {
  return (
    <NavLink to={to} end={end} className={navClass} title={label}>
      {({ isActive }) => (
        <>
          <HugeiconsIcon
            icon={icon}
            size={26}
            strokeWidth={isActive ? 2.3 : 1.7}
            className="shrink-0"
          />
          <span className="hidden xl:inline">{label}</span>
        </>
      )}
    </NavLink>
  )
}

export function LeftNavigation({
  onCompose,
  onSearch,
}: {
  onCompose: () => void
  onSearch: () => void
}) {
  const location = useLocation()
  const profileActive =
    location.pathname === "/profile" ||
    location.pathname.startsWith("/profile/") ||
    location.pathname.startsWith("/followers") ||
    location.pathname.startsWith("/following")

  return (
    <aside className="sticky top-0 flex h-dvh flex-col px-2 pt-3 pb-4 xl:px-3">
      <div className="mb-4 flex h-12 items-center px-2">
        <span className="xl:hidden">
          <NavLink
            to="/"
            aria-label="Sarv home"
            className="rounded-xl focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
          >
            <img
              src="/icons/icon_sarv_32.png"
              alt=""
              width={30}
              height={30}
              className="rounded-[22%]"
            />
          </NavLink>
        </span>
        <span className="hidden xl:block">
          <Brand size={32} />
        </span>
      </div>

      <nav className="flex flex-col items-start gap-1" aria-label="Primary">
        <NavItem to="/" icon={Home01Icon} label="Home" end />
        <button
          type="button"
          onClick={onSearch}
          className={cn(navClass({ isActive: false }), "w-auto")}
          title="Search"
        >
          <HugeiconsIcon icon={Search01Icon} size={26} strokeWidth={1.7} />
          <span className="hidden xl:inline">Search</span>
        </button>
        <NavItem to="/liked" icon={FavouriteIcon} label="Reactions" />
        <NavLink
          to="/profile"
          className={navClass}
          title="Profile"
          aria-current={profileActive ? "page" : undefined}
        >
          <HugeiconsIcon
            icon={UserCircleIcon}
            size={26}
            strokeWidth={profileActive ? 2.3 : 1.7}
            className="shrink-0"
          />
          <span
            className={cn("hidden xl:inline", profileActive && "font-bold")}
          >
            Profile
          </span>
        </NavLink>
      </nav>

      <Button
        onClick={onCompose}
        className="mt-5 h-12 w-12 rounded-full p-0 text-base font-bold shadow-sm xl:w-full"
        aria-label="Create post"
      >
        <HugeiconsIcon icon={Add01Icon} size={23} className="xl:hidden" />
        <span className="hidden xl:inline">Post</span>
      </Button>

      <div className="mt-auto pt-4">
        <AccountMenu />
      </div>
    </aside>
  )
}

export function MobileTopBar() {
  return (
    <header className="sticky top-0 z-30 flex h-[calc(3.5rem+env(safe-area-inset-top))] items-center justify-between border-b bg-background/90 px-4 pt-[env(safe-area-inset-top)] backdrop-blur-xl md:hidden">
      <Brand size={30} />
      <AccountMenu compact />
    </header>
  )
}

export function MobileBottomNavigation({
  onCompose,
  onSearch,
}: {
  onCompose: () => void
  onSearch: () => void
}) {
  const location = useLocation()
  const profileActive =
    location.pathname === "/profile" ||
    location.pathname.startsWith("/profile/") ||
    location.pathname.startsWith("/liked")

  return (
    <nav
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl md:hidden"
      aria-label="Primary"
    >
      <div className="grid h-14 grid-cols-4">
        <NavLink
          to="/"
          end
          aria-label="Home"
          className={({ isActive }) =>
            cn(
              "flex items-center justify-center text-muted-foreground transition-colors hover:text-foreground",
              isActive && "text-primary"
            )
          }
        >
          {({ isActive }) => (
            <HugeiconsIcon
              icon={Home01Icon}
              size={25}
              strokeWidth={isActive ? 2.4 : 1.8}
            />
          )}
        </NavLink>
        <button
          type="button"
          onClick={onSearch}
          aria-label="Search"
          className="flex items-center justify-center text-muted-foreground transition-colors hover:text-foreground"
        >
          <HugeiconsIcon icon={Search01Icon} size={25} strokeWidth={1.8} />
        </button>
        <button
          type="button"
          onClick={onCompose}
          aria-label="Create post"
          className="flex items-center justify-center"
        >
          <span className="flex size-11 items-center justify-center rounded-full bg-primary text-primary-foreground shadow-sm">
            <HugeiconsIcon icon={Add01Icon} size={24} strokeWidth={2.2} />
          </span>
        </button>
        <NavLink
          to="/profile"
          aria-label="Profile"
          className={cn(
            "flex items-center justify-center text-muted-foreground transition-colors hover:text-foreground",
            profileActive && "text-primary"
          )}
        >
          <HugeiconsIcon
            icon={UserCircleIcon}
            size={25}
            strokeWidth={profileActive ? 2.4 : 1.8}
          />
        </NavLink>
      </div>
    </nav>
  )
}

export function SearchTrigger({ onSearch }: { onSearch: () => void }) {
  return (
    <button
      type="button"
      onClick={onSearch}
      className="flex h-11 w-full items-center gap-3 rounded-full bg-muted px-4 text-start text-sm text-muted-foreground transition-colors hover:bg-muted/75 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
    >
      <HugeiconsIcon icon={Search01Icon} size={19} />
      Search Sarv
    </button>
  )
}
