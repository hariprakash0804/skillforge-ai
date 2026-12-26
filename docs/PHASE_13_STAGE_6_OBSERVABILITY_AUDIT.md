# Phase 13 — Stage 6: Observability, Logging & Alerting Audit

**Date:** 2026-12-26  
**Scope:** Centralized structured JSON logging, request/correlation ID propagation, recursive secret redaction, liveness/readiness probe separation, in-memory metrics, and provider-independent alerting.

## 1. Architecture Changes (`apps/api/src/observability/`)
- **[redaction.ts](file:///d:/skillforge-ai/apps/api/src/observability/redaction.ts):** Recursive redactor protecting `password`, `secret`, `token`, `authorization`, `cookie`, `apiKey`, `smtpPass`, `signedUrl`, `resumeUrl`, `answer`, `answers`, `code`, `sourceCode`, `expectedOutput`, `stdin`/`stdout`/`stderr`, JWT strings, and PostgreSQL URL credentials. Handles circular references and never throws.
- **[structured-logger.service.ts](file:///d:/skillforge-ai/apps/api/src/observability/structured-logger.service.ts):** Single-line JSON output in production (`timestamp`, `level`, `service`, `environment`, `requestId`, `correlationId`, `message`, redacted `meta`); compact readable format in development. Logging errors are swallowed safely.
- **[request-context.middleware.ts](file:///d:/skillforge-ai/apps/api/src/observability/request-context.middleware.ts):** Sanitizes/propagates `x-request-id` and `x-correlation-id` (rejecting CRLF/oversized headers), sets response headers, measures duration, logs HTTP outcome without raw request bodies, and records metrics.
- **[metrics.service.ts](file:///d:/skillforge-ai/apps/api/src/observability/metrics.service.ts):** Rolling p50/p95/p99 latency samples (max 1000), request/4xx/5xx totals, and counters for auth, email, storage, malware scan, and AI failures.
- **[alerting.service.ts](file:///d:/skillforge-ai/apps/api/src/observability/alerting.service.ts):** Threshold evaluator + optional webhook hook (`ALERT_WEBHOOK_URL`). Defaults to log-only mode — **does NOT claim external alerting is operational until configured**.
- **Separated Health Probes ([health.controller.ts](file:///d:/skillforge-ai/apps/api/src/health/health.controller.ts)):**
  - `GET /api/v1/health/live` — Process liveness only (never checks DB/external deps).
  - `GET /api/v1/health/ready` — PostgreSQL ping + latency; returns `503` when DB unavailable.
  - `GET /api/v1/health` — Preserved unchanged for backwards compatibility.
- **Process Resilience ([main.ts](file:///d:/skillforge-ai/apps/api/src/main.ts)):** Added structured `unhandledRejection` / `uncaughtException` logging, non-secret startup configuration diagnostics, and preserved `app.enableShutdownHooks()` + `PrismaService.onModuleDestroy()`.

## 2. Recommended Alert Thresholds
| Alert Code | Severity | Default Threshold |
| :--- | :--- | :--- |
| `HIGH_5XX_ERROR_RATE` | critical | ≥ 2% (min 20 requests) |
| `HIGH_P95_LATENCY` | warning | ≥ 1000 ms |
| `AUTH_FAILURE_SPIKE` | warning | ≥ 25 auth 401/403 per window |
| `MALWARE_SCANNER_DEGRADED` | critical | ≥ 3 scanner failures |
| `STORAGE_FAILURES` | critical | ≥ 3 storage failures |
| `EMAIL_DELIVERY_FAILURES` | warning | ≥ 5 email failures |
| `DATABASE_UNAVAILABLE` | critical | `/health/ready` returns `503` for ≥ 2 consecutive checks |
| `MISSING_DAILY_BACKUP` | critical | No verified `.dump.sha256` artifact in > 26 hours |

## 3. Environment Variables Added
- `TRUST_PROXY` (`true`/`false`, default `false`)
- `ALERT_WEBHOOK_URL` (optional; blank = structured log-only alerts)

## 4. Remaining Limitations
- Metrics are in-memory per API instance (suitable for single-instance beta; export to Prometheus/Grafana or hosted APM for multi-replica production).
- External alert webhook (`ALERT_WEBHOOK_URL`) is **NOT TESTED** / unconfigured in this environment.
