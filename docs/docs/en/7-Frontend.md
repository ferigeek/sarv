# Frontend (Web Client)

This document describes the React web client in `frontend/`. It covers the current implementation: authentication, feeds, posts, profiles, search, themes, testing, and deployment.

## Overview

The Frontend is a single-page application built with React 19 and TypeScript. It uses the Core Backend REST API at same-origin `/api` and does not keep an independent copy of business data.

It supports:

- Login, two-step registration, session restoration, and protected routes
- Recommended, following, and global chronological feeds with pagination
- Normal posts, comments, reposts, quotes, likes, dislikes, and media uploads
- Post conversations with newest/most-liked reply sorting
- Profiles, profile editing, avatars, follower/following lists, and follow controls
- Current-user reaction history
- Whole-card post navigation with independent interactive controls
- People and post search
- API-backed hot topics in the wide-screen right rail
- System, light, and dark themes
- Content-level right-to-left and mixed-direction text support
- Best-effort post and feed-session dwell-time reporting for recommendations and analytics
- Owner-only post editing and deletion

## Technology stack

| Concern | Technology |
|---|---|
| Language | TypeScript (strict) |
| Framework | React 19 |
| Build and development | Vite 8 |
| Routing | React Router |
| Styling | Tailwind CSS 4 with shadcn/ui-style primitives |
| Shared UI package | `packages/ui` |
| Icons | Hugeicons |
| HTTP | Native `fetch`, with `XMLHttpRequest` for upload progress |
| Unit/component tests | Vitest, jsdom, Testing Library |
| Browser tests | Playwright with Chromium |
| Production serving | nginx 1.27 Alpine |

The project is an npm-workspace monorepo orchestrated by Turborepo.

## Project structure

```text
frontend/
├── apps/web/
│   ├── e2e/                  Playwright browser tests
│   ├── public/               Sarv icons and manifest
│   └── src/
│       ├── api/              Typed API client and domain modules
│       ├── app/              Authenticated shell
│       ├── auth/             Auth provider and route guards
│       ├── components/       Shared and feature components
│       ├── hooks/            Media URL and dwell tracking
│       ├── lib/              Token, session, and formatting helpers
│       ├── pages/            Route screens
│       ├── test/             Test environment and helpers
│       ├── types/            Backend API contracts
│       ├── App.tsx           Route table
│       └── main.tsx          Application bootstrap
├── packages/ui/              Shared primitives and design tokens
├── Dockerfile
└── nginx.conf
```

## Routing and layout

| Path | Screen | Access |
|---|---|---|
| `/login` | Sign in | Public; authenticated users are redirected home |
| `/register` | Two-step registration | Public, including the onboarding step after account creation |
| `/` | Home feed | Authenticated |
| `/post/:id` | Post and replies | Authenticated |
| `/profile/:id?` | Profile (current user when omitted) | Authenticated |
| `/liked` | Reaction history | Authenticated |
| `/following/:id?` | Following list | Authenticated |
| `/followers/:id?` | Followers list | Authenticated |
| unmatched | Redirect home | — |

Unauthenticated visitors to a protected route are sent to `/login`; the destination is preserved in router state and restored after sign-in.

The desktop layout has a navigation rail, a central 600 px timeline, and a functional search rail at wide widths. Tablet uses a compact icon rail and the central feed. Mobile has a compact top bar, a fixed bottom navigation bar, and full-width content. Safe-area inset padding protects the top bar, feed, and bottom navigation on notched phones. The composer, search, and profile editor use the full phone viewport while remaining centered dialogs on larger screens.

The right rail contains search, the authenticated user summary, and an API-backed **Hot topics** widget. The widget shows the five most important post terms from the last seven days with their post counts. It renders only at the `xl` breakpoint and does not fetch while the rail is hidden. Loading, empty, retryable error, and RTL topic-text states are handled locally and cannot block the main feed. Static platform-news placeholders are not present.

## Theme and visual language

Light and dark themes share semantic CSS variables in `packages/ui/src/styles/globals.css`. The default preference is **System**; the app follows `prefers-color-scheme` and updates when the operating system preference changes. Explicit Light, Dark, or System choices are stored in `localStorage` under `sarv.theme`.

An inline bootstrap script in `index.html` applies the initial theme before React renders, avoiding a flash of the wrong appearance. The account menu and authentication screens expose the theme selector.

The visual direction is a restrained, modern social timeline: system-style typography, neutral surfaces, a single blue accent, separators instead of stacked cards, accessible focus states, and reduced visual motion.

## Authentication and sessions

The auth flow is:

1. `POST /api/auth/login` returns a JWT, or `POST /api/auth/register` returns the registered user and a JWT.
2. The token is stored in `localStorage` under `sarv.jwt`.
3. The client requests `GET /api/users/me/summary` to populate the current-user summary.
4. The auth provider restores that summary when the app reloads.
5. Logout clears local authentication state immediately; the backend is stateless and provides no logout endpoint.

Login accepts username/password and maps `401` to an invalid-credentials message. Registration validates required fields, username/display-name lengths, password length (8–50), confirmation, and optional profile-field minimums before entering the optional second step. The second step uploads an avatar first when selected, then updates the profile.

The API client removes the token and invokes the session-expiry handler on `401` responses, and also handles the empty-body `403` responses used by Spring Security for invalid JWTs. A transient network failure during initial summary loading does not discard a potentially valid token.

## API layer

All requests are same-origin and receive `X-Session-Id`, a tab-scoped UUID stored in `sessionStorage` under `sarv.session_id`.

| Module | Endpoints |
|---|---|
| `api/auth.ts` | `POST /api/auth/login`, `POST /api/auth/register` |
| `api/users.ts` | `GET/PUT /api/users/me`, `GET /api/users/me/summary`, `GET /api/users/{id}`, search, posts, reactions history, and stats |
| `api/feed.ts` | `GET /api/feed/recommended`, `GET /api/feed/following`, `GET /api/feed/chronological`, `POST /api/feed/dwell` |
| `api/posts.ts` | Post detail/create/update/delete, search, author, comments, repost/quote creation, and dwell reporting |
| `api/reactions.ts` | `GET/POST/DELETE /api/posts/{id}/reactions` |
| `api/follows.ts` | Follower/following lists and follow/unfollow |
| `api/media.ts` | Multipart upload, authenticated blob download, and metadata |
| `api/topics.ts` | `GET /api/topics/hot` |

The client normalizes RFC 9457 `ProblemDetail` payloads to `ApiError`. Network failures produce a stable user-facing error. `Page<T>` mirrors the Spring page shape with zero-based page numbers.

Post owners can edit text and delete their posts from the post action menu. Reposts cannot be edited; deletion requires confirmation and refreshes the current feed or conversation.

## Feeds and post creation

The Home feed defaults to **For You** and includes **Following** and **Latest** tabs:

- **For You** requests the recommended feed.
- If that request fails or the first page is empty, it requests the chronological feed instead.
- Authentication/authorization failures are not silently replaced by a second feed request.
- **Following** requests posts from accounts the user follows.
- **Latest** requests the global chronological feed.
- Page size is 20. The feed automatically loads the next page near the viewport end and also provides a visible “Load more posts” fallback.
- Sequence counters prevent stale responses from replacing newer tab results.

The composer supports:

- Normal posts, replies, and quote posts.
- Text, image/video, or both. Media uploads automatically when selected.
- Upload progress, attachment removal, retry after upload failure, and a 280-character limit.
- Error recovery without closing and losing the draft.
- Disabled closing and submission during upload or publishing.
- Feed refresh after a successful post.

Reposts use an explicit confirmation dialog. All dialogs use accessible shadcn/Base UI primitives with keyboard focus handling.

## Posts, reactions, and media

Post cards request their author summary and current reaction state independently. They display content, author, timestamp, views, comments, and engagement actions. The media component downloads authenticated media as a blob and creates a temporary object URL, which is revoked when replaced or unmounted.

Every feed card provides an accessible, full-surface link to `/post/:id`. Clicking or keyboard-activating the card background, padding, timestamp, metadata, text, or media opens the post and its replies. Author links, quoted posts, reactions, media playback controls, and repost/quote/reply actions remain independent and do not trigger the card link. The detailed post view has no self-link.

Like/dislike actions use server-returned counts when changing a reaction and a local decrement when removing one. Failures restore the previous state.

Comment and quote posts contain an embedded original preview with a fallback when the original is missing. The detailed post screen fetches the post and a paginated reply list with **Newest** and **Most liked** sorting. Publishing a reply refreshes both the post and the conversation.

## Profiles and social graph

`/profile` resolves to the current user; `/profile/:id` loads another user. The page includes:

- Avatar, display name, username, bio, location, follower/following counts
- Follow/unfollow with immediate count adjustment
- Profile editing for the current user, including avatar upload
- Paginated posts by that user
- Links to the user’s followers and following pages

`/liked` is the current user’s reacted-post history with Liked, Disliked, and All tabs. Follower/following pages show paginated user rows and follow controls.

Follow state comes from `GET /api/users/{id}/followers/status`, so profiles and
follow lists remain correct for users following more than 100 accounts.

## Search

Search opens in an accessible modal from the desktop rail, navigation, or mobile controls. It searches people and posts with a 300 ms debounce and provides All, People, and Posts tabs. On phones it fills the viewport and has an explicit close control; on larger screens it is a centered dialog. Selecting a result navigates to the corresponding profile or post and closes the modal.

User avatars in search results still use authenticated blob loading through the shared avatar component.

## Dwell tracking

The frontend supports the recommendation/analytics event pipeline by reporting visible time on posts and on the whole feed:

- Feed cards track only while at least 50% visible and report after at least one second.
- The post detail route reports a single `DETAIL` measurement.
- Measurement pauses while the document is hidden and caps at the backend maximum of 1,800,000 ms.
- Final delivery on `pagehide` uses `fetch` with `keepalive: true`, since `sendBeacon` cannot attach the authorization header.
- Reporting failures never surface to the user.
- Feed tabs track total visible session time, pause while hidden, flush when the
  tab or route changes, and send a final keepalive request on `pagehide`.

## Bidirectional text

The interface chrome remains English and LTR, while user-generated content determines its own reading direction with native `dir="auto"`. This applies to posts, replies, quotes, search snippets, profile text, and free-text editors.

Authors and handles are isolated as bidirectional inline elements so mixed Persian, Arabic, English, mentions, numbers, and punctuation do not reorder surrounding metadata. Timestamps, counters, and application controls stay LTR. Content uses logical start alignment and anywhere-wrapping, so RTL paragraphs align to the right, English paragraphs align to the left, and long URLs cannot create horizontal overflow.

## Error handling and accessibility

- API `ProblemDetail.detail` is shown inline where action is possible.
- Initial, empty, pagination, and retry states are distinct.
- Async views use request sequencing to avoid stale updates.
- Navigation, tabs, menus, and dialogs use semantic elements and keyboard-accessible primitives.
- Post cards expose an accessible post-detail link without nesting interactive controls inside it.
- Phone controls use approximately 44 px touch targets, and dialogs remain dismissible and scrollable at 320 px width.
- Theme colors preserve text and control contrast in both appearances.
- Animations are brief and user-triggered; layout and content remain accessible without them.

## Testing

| Suite | Scope | Command |
|---|---|---|
| Unit/component | API client, token/session persistence, auth provider, theme provider, login, feed tabs and fallback, hot-topics states and responsive gating, whole-card navigation, composer, post reactions/reposts, search, RTL content isolation, dwell reporting | `npm test` |
| End-to-end (mocked) | Authentication redirect, login, feed tabs, whole-card conversation navigation, Persian/English direction, composer, dark theme, sticky feed tabs, 320–390 px layouts, touch targets, full-screen phone dialogs, long RTL content, and phone profile editing | `npm run test:e2e` |
| Live API integration | Register two users, create a post, react, follow, verify the following feed, and record feed dwell against a running stack | `npx playwright test -c playwright.live.config.ts` (`SARV_LIVE_BASE_URL` defaults to `http://localhost:8080`) |
| Type-check | Both workspaces | `npm run typecheck` |
| Lint | Both workspaces | `npm run lint` |
| Production build | Type-check plus Vite build | `npm run build` |

Unit tests run in jsdom. The default Playwright suite uses the Vite development server and intercepts API requests, so it does not require a running backend. A separate live configuration exercises registration, posting, reactions, follow state, the following feed, and feed-dwell telemetry against the real backend and database.

## Configuration and deployment

No frontend environment variables are required:

- **Development:** Vite runs on port 5173 and proxies `/api` to `http://localhost:8080`.
- **Production:** the multi-stage Dockerfile builds the workspace on Node 24 Alpine and copies `apps/web/dist` into nginx 1.27 Alpine.
- **Nginx:** serves SPA routes through `index.html`, proxies `/api/` to `core_backend:8080`, permits uploads up to 50 MB to match the backend, caches hashed static assets immutably, and leaves `index.html` uncached.
- **Compose:** the `frontend` service exposes port 3000 and depends on a healthy Core Backend.

```bash
docker compose up --build
# Web client: http://localhost:3000
```

CI runs lint, type-check, unit tests, production build, and Chromium end-to-end tests.

## Implementation status

**Implemented**

- JWT login, two-step registration, session restoration, protected routes, and expiry handling
- For You, Following, and Latest feeds with fallback, pagination, and stale-response protection
- Post creation and owner-only editing/deletion with media upload progress, replies, reposts, quotes, reactions, and conversations
- Whole-card post navigation with independently acting nested controls
- Profiles, profile editing, avatars, followers/following, and reaction history
- People/post search
- Responsive navigation and layouts with phone-safe dialogs and touch targets
- API-backed, responsive hot topics in the desktop right rail
- Content-level RTL and mixed-direction text
- System/light/dark themes
- Dwell reporting
- Unit, component, and browser tests
- Docker, nginx, Compose, and CI integration

**Deliberately not present**

- Notifications and bookmarks
- Static platform-news placeholders

See [5-Backend.md](./5-Backend.md) for API details and [3-Architecture.md](./3-Architecture.md) for how the client fits into the system.
