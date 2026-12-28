# SkillForge AI — Phase 18, Stage 18.7: Alerting Runbook

> **Delivery Status:** Built-in threshold evaluation (`AlertingService`) is **implemented and unit-tested**. External webhook delivery (`ALERT_WEBHOOK_URL`) is **`NOT TESTED`** because no webhook destination is provisioned yet. Do not treat webhook alerts as active until verified with a test alert.

## 1. Configured Alert Thresholds (`apps/api/src/observability/alerting.service.ts`)

| Alert Code | Severity | Threshold | Primary Signal | Immediate Operator Action |
| :--- | :--- | :--- | :--- | :--- |
| `HIGH_5XX_ERROR_RATE` | `critical` | `>= 2%` (min `20` reqs) | `MetricsService.errorRate5xx` | Inspect Render logs filtered by `level=error` and `requestId`; check DB connectivity via `/health/ready`; roll back recent deploy if correlated. |
| `HIGH_P95_LATENCY` | `warning` | `>= 1000 ms` | `MetricsService.latencyMs.p95` | Check `slowRequestsOver1s`, slow-query logs (`>= 500 ms`), Neon pool saturation, and Argon2id login burst rate. |
| `AUTH_FAILURE_SPIKE` | `warning` | `>= 25` failures/window | `counters.authFailures` | Check rate-limit `429` logs for credential-stuffing IPs; confirm `TRUST_PROXY=true` so real client IPs are isolated. |
| `MALWARE_SCANNER_DEGRADED` | `critical` | `>= 3` failures/window | `counters.malwareScanFailures` | Verify ClamAV container/host health; confirm `STORAGE_ALLOW_PRODUCTION_UPLOADS=false` stays engaged (fail-closed — never bypass scanning). |
| `EMAIL_DELIVERY_FAILURES` | `warning` | `>= 5` failures/window | `counters.emailFailures` | Check SMTP credentials/quota/bounce status in provider console; verify invites remain recoverable via resend. |
| `STORAGE_FAILURES` | `critical` | `>= 3` failures/window | `counters.storageFailures` | Verify Cloudflare R2 bucket availability, quota thresholds (`STORAGE_MAX_TOTAL_BYTES`), and scoped API key validity. |

## 2. Recommended Operational Alerts (External Monitor / Scheduled Check)

| Condition | Recommended Threshold | Free-Tier Tool Option | Status |
| :--- | :--- | :--- | :--- |
| API liveness down | `2` consecutive failed checks (`1 min` interval) | UptimeRobot / Better Stack free tier | `NOT TESTED` |
| DB readiness down (`503`) | `2` consecutive failures on `/api/v1/health/ready` | External HTTP monitor | `NOT TESTED` |
| Evaluation queue backlog | `oldestQueuedJobAgeSeconds > 300` or `deadLetter > 0` | Poll `GET /api/v1/admin/monitoring` | `NOT TESTED` |
| Missed PostgreSQL backup | `> 26h` since last successful encrypted dump | Scheduled CI/cron check | `NOT TESTED` |
| Unhandled crash spike | `>= 3` `GlobalExceptionFilter` `500` events in `5 min` | `ERROR_TRACKING_WEBHOOK_URL` | `NOT TESTED` |

## 3. Incident Escalation & Safe Rollback Rules
1. **Never disable** `ThrottlerGuard`, CSRF checks, ClamAV fail-closed mode, or tenant authorization guards during an incident.
2. Collect `requestId` / `correlationId` from the user error payload to trace structured logs cleanly without exposing candidate PII.
3. For broken releases: roll back to the previous GHCR commit SHA tag / Vercel deployment first, then diagnose offline on disposable local/staging infrastructure.
4. For database issues: verify Neon status and pooled vs. direct connections before running any manual SQL; **never** run `prisma migrate reset` on staging or production.
