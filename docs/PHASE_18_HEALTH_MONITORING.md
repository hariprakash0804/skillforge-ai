# SkillForge AI — Phase 18, Stage 18.6: Health & Platform Monitoring

## 1. Public Health Endpoints (Separated Liveness vs. Readiness)

| Endpoint | Throttle | DB Query? | Behavior | Use Case |
| :--- | :--- | :--- | :--- | :--- |
| `GET /api/v1/health/live` | `@SkipThrottle()` | **No** | Returns `200 { status: "ok", service, uptimeSeconds, timestamp }` | Container/Render liveness probe (avoids restart storms on transient DB blips) |
| `GET /api/v1/health/ready` | `@SkipThrottle()` | **Yes** (`SELECT 1`) | Returns `200` with `database.latencyMs` when connected; **`503 Service Unavailable`** when disconnected | Load balancer / deployment readiness probe |
| `GET /api/v1/health` | `@SkipThrottle()` | **Yes** (`SELECT 1`) | Returns `status: "ok" \| "degraded"` + safe metadata (no secrets/internal URLs) | General human/status-page health check |

## 2. Authenticated Super Admin Monitoring (`GET /api/v1/admin/monitoring`)
Protected by `JwtAuthGuard` + `RolesGuard` (`UserRole.SUPER_ADMIN` only).

Upgraded in [admin.service.ts](file:///d:/skillforge-ai/apps/api/src/admin/admin.service.ts) to expose:
- `uptimeSeconds`
- `database` (`connected` | `disconnected` | `unconfigured`) & `databaseLatencyMs`
- `subsystems` (non-secret status flags only):
  - `emailProvider`, `storageProvider`, `clamavConfigured`, `aiProvider`, `judge0Configured`, `errorTrackingConfigured`
- `queue`:
  - `queued`, `running`, `failed`, `deadLetter`, `activeLeases`, **`oldestQueuedJobAgeSeconds`**
- `httpMetrics` (rolling in-memory `MetricsService` snapshot: `totalRequests`, `inFlightRequests`, `slowRequestsOver1s`, `status4xx`, `status5xx`, `errorRate5xx`, `latencyMs.p50/p95/p99/max`, `counters`)
- `alerting`:
  - `webhookConfigured` (`false` by default unless `ALERT_WEBHOOK_URL` is set)
  - `activeAlerts` (live evaluation of `ALERT_THRESHOLDS`)
- `memoryMb`: `{ rss, heapUsed, heapTotal }`

Zero secrets, credentials, DSNs, candidate data, or internal SQL strings are returned.

## 3. External Uptime Monitoring Status
- Local probes verified (`PASS`, `2.27 ms` live / `3.54 ms` ready p50).
- Third-party external uptime monitors (e.g., UptimeRobot / Better Stack free tier pointing at `/api/v1/health/live` and `/api/v1/health/ready`): **`NOT TESTED`** (requires external account configuration).
