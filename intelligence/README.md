# Intelligence

- `recommendation/` — Feed ranking service (FastAPI). See `docs/docs/en/6-Recommendation.md` (and `fa`).
- `analytics/analytics-api/` — Analytics dashboard API (FastAPI). Reads `sarv` read-only for reports and stores dashboard accounts in `sarv_analytics`. See `docs/docs/en/8-Analytics.md` (and `fa`).
- `analytics/analytics-ui/` — React analytics dashboard (light/dark/system themes). Served at `http://localhost:3002` in Compose.
