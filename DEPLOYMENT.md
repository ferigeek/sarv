# Production Deployment

This guide describes how to deploy Sarv on a single Linux host with Docker
Compose and Caddy. Caddy terminates TLS automatically and is the only service
exposed to the internet.

## Services and domains

| Public hostname | Env variable | Upstream |
|---|---|---|
| Web client | `FRONTEND_DOMAIN` | `frontend:80` and `/api/*` to `core_backend:8080` |
| Direct API | `API_DOMAIN` | `/api/*` and `/actuator/health` to `core_backend:8080` |
| Analytics dashboard | `ANALYTICS_DOMAIN` | `analytics_ui:80` |

Everything else (PostgreSQL, Redis, recommendation, analytics API, Prometheus,
Grafana, exporters) stays on the private Compose network. Swagger UI, OpenAPI
docs, and Actuator metrics are not reachable through Caddy.

## Prerequisites

- Docker Engine with the Compose plugin
- Ports `80/tcp`, `443/tcp`, and `443/udp` reachable from the internet
- DNS `A`/`AAAA` records for all three domains pointing to the host
- At least 4 GB of available memory

## Configuration

```bash
cp .env.prod.example .env.prod
chmod 600 .env.prod
```

Edit `.env.prod` and replace every placeholder, especially:

- `DB_PASSWORD` (use a URL-safe value because the monitoring exporter embeds it in a URI)
- `JWT_SECRET` (at least 32 bytes; for example `openssl rand -base64 48`)
- `ANALYTICS_SECRET_KEY` (long random string)
- `FRONTEND_DOMAIN`, `API_DOMAIN`, `ANALYTICS_DOMAIN`, `ACME_EMAIL`
- `ANALYTICS_CORS_ORIGINS` (match `https://<ANALYTICS_DOMAIN>`)
- `GRAFANA_ADMIN_PASSWORD` (used by the monitoring profile; keep it set so Compose validation succeeds)

The Compose file fails fast with a clear message if a required value is missing.
Never commit `.env.prod`; it is ignored by git.

## Start and update

```bash
# Start the application stack
docker compose --env-file .env.prod -f docker-compose-prod.yaml up -d --build

# Include monitoring (Prometheus, Grafana, PostgreSQL and Redis exporters)
docker compose --env-file .env.prod -f docker-compose-prod.yaml --profile monitoring up -d --build
```

Database migrations run automatically at startup (Spring/Flyway for the core
database, Alembic for the analytics database). The Compose project name is
`sarv-prod`, so its volumes are separate from the development stack.

To update after pulling new code:

```bash
docker compose --env-file .env.prod -f docker-compose-prod.yaml up -d --build
```

## Verification

```bash
docker compose --env-file .env.prod -f docker-compose-prod.yaml ps

curl -fsS https://$FRONTEND_DOMAIN/health
curl -fsS https://$API_DOMAIN/actuator/health
curl -fsS https://$ANALYTICS_DOMAIN/health
curl -I https://$API_DOMAIN/actuator/prometheus   # must return 404
```

Other checks:

- Open the web client, register a user, and confirm the feed loads.
- Open the analytics dashboard and create the single administrator account on
  first visit.
- Check Caddy logs if certificates are not issued: `docker compose --env-file .env.prod -f docker-compose-prod.yaml logs caddy`.
- With monitoring enabled, every target under Prometheus **Status → Target
  health** should be `UP` (the `core-backend` target relies on the network alias
  defined in the Compose file).

## Monitoring access

Prometheus and Grafana bind only to `127.0.0.1` on the host. Use an SSH tunnel:

```bash
ssh -L 3001:127.0.0.1:3001 -L 9090:127.0.0.1:9090 user@your-server
```

Then open `http://localhost:3001` (Grafana, credentials from `.env.prod`) or
`http://localhost:9090` (Prometheus).

## Backups

Back up both databases and the uploads volume regularly. Example:

```bash
# PostgreSQL dumps
docker compose --env-file .env.prod -f docker-compose-prod.yaml exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$POSTGRES_DB" -Fc' > "backup-sarv-$(date +%F).dump"
docker compose --env-file .env.prod -f docker-compose-prod.yaml exec -T postgres \
  sh -c 'pg_dump -U "$POSTGRES_USER" -d "$ANALYTICS_DB_NAME" -Fc' > "backup-analytics-$(date +%F).dump"

# Uploaded media
docker run --rm \
  -v sarv-prod_uploads:/data:ro \
  -v "$PWD":/backup \
  alpine tar czf "/backup/uploads-$(date +%F).tar.gz" -C /data .
```

Copy backups off the host. The `postgres_data`, `uploads`, and `caddy_data`
volumes should be included in disaster-recovery procedures. Keep
`caddy_data` so TLS certificates and ACME account state survive recreated
containers. Restore a dump with `pg_restore` into a freshly initialized
database before starting the application.

## Operations notes

- All services log to Docker's `json-file` driver with 10 MB rotation (3 files)
  to avoid filling the disk.
- Only Caddy publishes host ports. Keep the firewall restricted to `80` and
  `443` (plus SSH for administration).
- `docker compose --env-file .env.prod -f docker-compose-prod.yaml down`
  stops the stack without deleting volumes. Avoid `down -v` in production.
- Rotate `.env.prod` secrets carefully: changing `JWT_SECRET` invalidates all
  active user sessions, and changing `ANALYTICS_SECRET_KEY` invalidates
  dashboard sessions.
