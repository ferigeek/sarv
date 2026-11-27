# analytics-ui

The Sarv analytics dashboard, a React single-page application that visualizes
the reports served by the `analytics-api` service.

## Stack

- React 19 + Vite
- Ant Design 6
- `@ant-design/plots` for charts
- `react-router` for routing
- `dayjs` for date handling

## Getting started

The API must be running on `http://localhost:8001`.

```bash
npm ci
npm run dev
```

The Vite dev server proxies `/api` and `/health` to `http://localhost:8001`.
Open `http://localhost:5173`.

## Features

- Light, dark, and system themes. The default follows the operating system,
  and an explicit choice is stored in `localStorage`.
- Shared report filters (presets, custom range, interval, refresh) stored in
  the URL.
- JWT login and registration, with automatic sign-out on token expiry.
- Pages for overview, activity, events, engagement, peak hours, viewing time,
  and most-active users, each with loading, empty, and error states.

## Commands

```bash
npm run dev      # start the Vite dev server
npm run lint     # ESLint
node --test      # unit tests for formatting and chart helpers
npm run build    # production build into dist/
npm run preview  # preview the production build
```

## Configuration

- `VITE_API_BASE_URL` — optional base URL for the API. Leave unset to use
  same-origin `/api` (recommended with the Vite proxy or nginx).
- The Vite proxy targets `http://localhost:8001`, so run the API on port 8001
  during development (`uv run uvicorn app.main:app --reload --port 8001`).

## Notes

- The default report range is the last seven days; data outside the selected
  window is excluded, so an empty range shows zero KPIs.
- All timestamps and hour-of-day reports are UTC.
- `vite preview` and opening `dist/index.html` directly do not proxy `/api` —
  use `npm run dev` for local development.

## Production

The `Dockerfile` builds the app and serves it with nginx, proxying `/api` and
`/health` to the `analytics_api` Compose service. Start everything with:

```bash
docker compose up --build analytics_api analytics_ui
```

The dashboard is then available at `http://localhost:3002`.

## Structure

```text
src/
  api/           # API client and endpoint functions
  auth/          # auth context, protected/guest routes, token store
  theme/         # theme context and Ant Design tokens
  filters/       # report range/interval state and presets
  hooks/         # useReport data-loading hook
  charts/        # Ant Design Plots wrappers
  components/    # layout, cards, tables, filters
  pages/         # one route per dashboard section
  utils/         # formatting and chart data helpers
```
