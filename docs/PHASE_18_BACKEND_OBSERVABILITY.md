# SkillForge AI — Phase 18, Stage 18.4: Backend Observability

## 1. Logging & Correlation Architecture

| Component | File | Behavior |
| :--- | :--- | :--- |
| `StructuredLoggerService` | `apps/api/src/observability/structured-logger.service.ts` | Single-line JSON in `production`, compact readable format in development. Never throws on unserializable metadata. |
| Recursive Redaction | `apps/api/src/observability/redaction.ts` | Recursively strips passwords, JWTs, cookies, API keys, DB credentials, answers, and hidden test cases; handles circular references. |
| Request Context Middleware | `apps/api/src/observability/request-context.middleware.ts` | Sanitizes/generates `x-request-id` and `x-correlation-id` (blocks CRLF/injection), logs method/route/status/duration/outcome, **never logs raw request bodies**. |
| Slow-Query Logging | `apps/api/src/prisma/prisma.service.ts` | Logs warning when query execution `>= 500 ms` (configurable via `SLOW_QUERY_THRESHOLD_MS`); verb + duration only (zero PII/params). |

## 2. In-Memory Metrics (`MetricsService`)
File: [metrics.service.ts](file:///d:/skillforge-ai/apps/api/src/observability/metrics.service.ts)

Bounded-memory rolling window (`MAX_LATENCY_SAMPLES = 1000`):
- `totalRequests`, `status4xx`, `status5xx`, `errorRate5xx`
- `inFlightRequests` (newly added; guarded by `settled` boolean across `close` and `finish` events so counts never go negative)
- `slowRequestsOver1s` (newly added count of HTTP responses `>= 1000 ms`)
- `latencyMs`: `p50`, `p95`, `p99`, `max`
- Security & subsystem counters: `authFailures`, `emailFailures`, `storageFailures`, `malwareScanFailures`, `aiErrors`

> **Limitation:** Metrics are stored in-memory per API process instance. Multi-replica deployments would require a shared time-series collector (e.g., Prometheus/OTel) — not provisioned on the current zero-cost single-instance setup (`NOT TESTED` multi-replica).

## 3. Distributed Worker Lease Uniqueness Fix
File: [evaluation-worker.service.ts](file:///d:/skillforge-ai/apps/api/src/evaluation/evaluation-worker.service.ts)

- **Before:** `worker-${process.pid}` — in Docker containers, every container commonly runs Node as `PID 1`, allowing two replicas to produce the exact same `worker-1` lock identifier and bypass lease fencing!
- **After:** `worker-${hostname()}-${process.pid}-${randomUUID().slice(0, 8)}` — guaranteed unique per container/process instance while preserving existing atomic `updateMany` claim, completion, and failure-path lease fencing.
