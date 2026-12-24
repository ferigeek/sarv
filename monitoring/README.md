# Monitoring

The monitoring stack runs through the root `docker-compose.yaml`:

| Service | URL | Purpose |
|---|---|---|
| Prometheus | http://localhost:9090 | Metrics collection, target health, alert rules |
| Grafana | http://localhost:3001 | Provisioned dashboards (default local login `admin` / `admin`) |
| PostgreSQL exporter | http://localhost:9187/metrics | PostgreSQL metrics |
| Redis exporter | http://localhost:9121/metrics | Redis metrics |

## Targets

`prometheus.yml` scrapes:

- `core_backend:8080/actuator/prometheus`
- `postgres_exporter:9187/metrics`
- `redis_exporter:9121/metrics`
- `recommendation:8000/metrics`
- `analytics_api:8001/metrics`

Check target health under **Prometheus → Status → Target health**. A target must
report `UP` before expecting its Grafana panels to populate.

The analytics API exposes process-local request counters and duration summaries,
plus `sarv_analytics_cache_events_total{result="HIT|MISS|BYPASS"}`.

The backend exposes Spring Boot and Micrometer metrics, including:
- HTTP request latency and status counts
- `sarv_event_log_persisted_total`
- `sarv_event_log_failed_total`

## Alerts

`alert-rules.yml` contains availability, error-rate, and p99-latency rules.
View active alerts under **Prometheus → Alerts**. Prometheus evaluates alerts,
but notification delivery requires an Alertmanager instance and receiver
configuration appropriate for the deployment environment. No credentials or
webhook URLs are committed to the repository.

## Dashboards

Dashboards are provisioned from `grafana/dashboards`. Save local changes by
exporting and replacing the corresponding JSON file; direct UI edits are lost
when a provisioned file changes.

After changing dashboards or scrape configuration:

```bash
docker compose up -d --build prometheus grafana
```

Then verify:
1. Every Prometheus target is `UP`.
2. PostgreSQL, Redis, backend, and analytics panels contain data.
3. Stopping a service causes the corresponding availability alert to fire.
4. Restarting the service returns the alert to normal.

Environment-specific Grafana credentials should be overridden through Grafana's
standard deployment configuration rather than committed here.
