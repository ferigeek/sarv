# Sarv Web Client

The user-facing web client for Sarv, built with React, TypeScript, Vite, Tailwind CSS, and shadcn/ui primitives. It provides a familiar social timeline experience with responsive desktop, tablet, and mobile layouts.

## Stack

- React 19 and TypeScript
- Vite 8
- React Router
- Tailwind CSS 4 and shadcn/ui-style components
- Hugeicons
- Vitest and Testing Library
- Playwright

## Structure

```text
apps/web/                 React application
  src/api/                Typed API modules and fetch client
  src/app/                Authenticated application shell
  src/auth/               Session provider and route guards
  src/components/         Domain and shared components
  src/hooks/              Media and dwell-time hooks
  src/lib/                Token, session, and formatting helpers
  src/pages/              Route-level screens
  src/test/               Test setup and helpers
  e2e/                    Browser tests
packages/ui/              Shared shadcn/ui primitives and theme tokens
```

## Development

From this directory:

```bash
npm install
npm run dev
```

The client runs at `http://localhost:5173`. Vite proxies `/api` to the Spring Boot backend at `http://localhost:8080`, so no frontend environment variables are needed.

## Commands

| Command | Purpose |
|---|---|
| `npm run dev` | Start the development server |
| `npm run build` | Type-check and build all production assets |
| `npm run lint` | Lint both workspaces |
| `npm run typecheck` | Type-check both workspaces |
| `npm test` | Run Vitest unit and component tests |
| `npm run test:e2e` | Run mocked Playwright browser tests |
| `npx playwright test -c playwright.live.config.ts` | Run the real-stack API workflow against a running backend |

The live test creates disposable users prefixed `e2e-author` and `e2e-reader`.
Remove them from a development database with:

```sql
DELETE FROM users WHERE username LIKE 'e2e-%';
```

## Routes

| Path | Screen |
|---|---|
| `/login` | Sign in |
| `/register` | Two-step registration |
| `/` | Home feed |
| `/post/:id` | Post and replies |
| `/profile/:id?` | Profile, or the current user when no ID is provided |
| `/liked` | Liked, disliked, and all reactions |
| `/following/:id?` | Following list |
| `/followers/:id?` | Followers list |

Protected routes redirect unauthenticated visitors to `/login` and preserve the intended destination.

## Interaction and reading

- Clicking anywhere on a feed post opens its conversation. Author links, quoted posts, reactions, media controls, repost, quote, and reply remain independent.
- Posts, replies, quotes, search snippets, profiles, and editors use automatic bidirectional text handling. Persian and Arabic content aligns right, English aligns left, and handles/timestamps remain isolated from surrounding text.
- Phone layouts use safe-area padding, 44 px touch targets, and full-screen composer, search, and profile-edit dialogs. Long content wraps without creating horizontal scrolling.

## Theme

Light, dark, and system themes are supported. System is the default, and an explicit choice is stored in `localStorage` under `sarv.theme`. All UI surfaces use semantic CSS variables, so both themes remain consistent.

## API and sessions

The typed client uses native `fetch` against same-origin `/api` and:

- Adds `Authorization: Bearer <jwt>` and `X-Session-Id`.
- Normalizes Spring `ProblemDetail` errors.
- Clears the session on `401` responses.
- Uses `XMLHttpRequest` only for media-upload progress.
- Reports visible post dwell time with keepalive requests during page exit.

The JWT is stored under `sarv.jwt`. The tab-scoped analytics session is stored under `sarv.session_id`.

## Production

The root `docker-compose.yaml` builds this directory using the included multi-stage `Dockerfile`. Nginx serves the Vite output, falls back to `index.html` for client routes, and proxies `/api/` to the Core Backend.

```bash
# From the repository root
docker compose up --build
```

The client is available at `http://localhost:3000`.
