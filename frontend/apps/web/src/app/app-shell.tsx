import * as React from "react"
import { Outlet } from "react-router"

import { ComposeDialog } from "@/components/compose-dialog"
import { HotTopicsWidget } from "@/components/hot-topics-widget"
import {
  LeftNavigation,
  MobileBottomNavigation,
  MobileTopBar,
  SearchTrigger,
} from "@/components/navigation"
import { SearchDialog } from "@/components/search-dialog"
import { useAuth } from "@/auth/auth-context"
import { UserAvatar } from "@/components/user-avatar"
import type { ShellOutletContext } from "@/app/layout-context"

export function AppShell() {
  const { user } = useAuth()
  const [composeOpen, setComposeOpen] = React.useState(false)
  const [searchOpen, setSearchOpen] = React.useState(false)
  const [refreshKey, setRefreshKey] = React.useState(0)

  const handleCreated = React.useCallback(() => {
    setComposeOpen(false)
    setRefreshKey((value) => value + 1)
  }, [])

  const outletContext: ShellOutletContext = {
    refreshKey,
    openComposer: () => setComposeOpen(true),
  }

  return (
    <div className="min-h-dvh bg-background">
      <MobileTopBar />

      <div className="mx-auto w-full max-w-[1240px] md:grid md:grid-cols-[88px_minmax(0,600px)] md:justify-center xl:grid-cols-[275px_minmax(0,600px)_330px]">
        <div className="hidden md:block">
          <LeftNavigation
            onCompose={() => setComposeOpen(true)}
            onSearch={() => setSearchOpen(true)}
          />
        </div>

        <main className="min-h-[calc(100dvh-3.5rem-env(safe-area-inset-top))] min-w-0 border-x bg-background pb-[calc(5rem+env(safe-area-inset-bottom))] md:min-h-dvh md:pb-0">
          <Outlet context={outletContext} />
        </main>

        <aside className="hidden px-6 xl:block">
          <div className="sticky top-0 py-3">
            <SearchTrigger onSearch={() => setSearchOpen(true)} />
            <HotTopicsWidget />
            {user && (
              <div className="mt-4 flex items-center gap-3 rounded-2xl border bg-muted/25 p-4">
                <UserAvatar
                  profilePictureId={user.profilePictureId}
                  displayName={user.displayName}
                  className="size-10"
                />
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">
                    <bdi dir="auto">{user.displayName}</bdi>
                  </p>
                  <p className="truncate text-xs text-muted-foreground">
                    <bdi>@{user.username}</bdi>
                  </p>
                </div>
              </div>
            )}
            <p className="mt-6 px-2 text-xs leading-relaxed text-muted-foreground">
              Sarv is a place for thoughtful posts, replies, and the people you
              choose to follow.
            </p>
          </div>
        </aside>
      </div>

      <MobileBottomNavigation
        onCompose={() => setComposeOpen(true)}
        onSearch={() => setSearchOpen(true)}
      />

      <ComposeDialog
        open={composeOpen}
        onOpenChange={setComposeOpen}
        onCreated={handleCreated}
      />
      <SearchDialog open={searchOpen} onOpenChange={setSearchOpen} />
    </div>
  )
}
