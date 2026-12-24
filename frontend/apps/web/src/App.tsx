import { Navigate, Route, Routes } from "react-router"

import { AppShell } from "@/app/app-shell"
import { GuestOnly, RequireAuth } from "@/auth/route-guards"
import { FeedPage } from "@/pages/feed-page"
import { FollowListPage } from "@/pages/follow-list-page"
import { LoginPage } from "@/pages/login-page"
import { PostDetailPage } from "@/pages/post-detail-page"
import { ProfilePage } from "@/pages/profile-page"
import { ReactedPostsPage } from "@/pages/reacted-posts-page"
import { RegisterPage } from "@/pages/register-page"

export function App() {
  return (
    <Routes>
      <Route element={<GuestOnly />}>
        <Route path="/login" element={<LoginPage />} />
      </Route>
      <Route path="/register" element={<RegisterPage />} />

      <Route element={<RequireAuth />}>
        <Route path="/" element={<AppShell />}>
          <Route index element={<FeedPage />} />
          <Route path="post/:id" element={<PostDetailPage />} />
          <Route path="profile/:id?" element={<ProfilePage />} />
          <Route path="liked" element={<ReactedPostsPage />} />
          <Route
            path="following/:id?"
            element={<FollowListPage kind="following" />}
          />
          <Route
            path="followers/:id?"
            element={<FollowListPage kind="followers" />}
          />
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  )
}
