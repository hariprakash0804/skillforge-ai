# Phase 13 — Stage 6: Operations & Rollback Runbook

**Date:** 2026-12-26

## 1. Health & Readiness Endpoints
- **Liveness:** `GET /api/v1/health/live` — Configure orchestrator restart probe here (never fails on transient DB/SMTP/ClamAV outages).
- **Readiness:** `GET /api/v1/health/ready` — Configure load-balancer traffic routing here (returns `503` if PostgreSQL is unreachable).
- **Composite:** `GET /api/v1/health` — Returns service version, uptime, and DB status.

## 2. Graceful Shutdown & Worker Safety
- `app.enableShutdownHooks()` triggers `PrismaService.onModuleDestroy()` to close DB connections cleanly on `SIGTERM` / `SIGINT`.
- In-flight `EvaluationJob` rows remain `RUNNING` with a 5-minute `leaseExpiresAt`; after restart, `EvaluationWorker.recoverStaleJobs()` moves expired jobs back to `QUEUED` (or `DEAD_LETTER` when `attempts >= maxAttempts`) — **no jobs are silently lost**.

## 3. Incident Playbooks
- **API 5xx Spike / DB Outage:** Check `/health/ready` latency & status, inspect JSON logs filtered by `level=error` and `requestId`, verify Neon/PostgreSQL connection limits and recent migrations.
- **ClamAV Outage:** Uploads intentionally return `503` (fail closed). Restore `clamd` immediately — **never** flip `MALWARE_SCAN_REQUIRED=false` in production as a shortcut.
- **Judge0 Outage / Poll Timeouts:** Coding evaluations fall back safely to `FAILED`/`BLOCKED` with `needsHumanReview=true`. Verify `judge0-server` / `judge0-workers` container health and queue depth.
- **Auth Failure Spike:** Check logs for `AUTH_FAILURE_SPIKE` and `requestId` / IP patterns; verify `TRUST_PROXY=true` behind reverse proxy so rate limiting targets client IPs rather than the proxy IP.

## 4. Deployment Rollback Procedure
1. Redeploy previous known-good GHCR commit-SHA image tags (`skillforge-api:<prev-sha>`, `skillforge-web:<prev-sha>`).
2. Confirm `/api/v1/health/live` and `/api/v1/health/ready` return HTTP `200`.
3. Never run `prisma migrate reset` on production. If a schema migration must be reverted, restore from the latest verified `.dump` into a fresh database using [verify-restore-postgres.sh](file:///d:/skillforge-ai/infrastructure/scripts/verify-restore-postgres.sh) first.

## 5. Daily Backup & Weekly Restore Drill
- Schedule `infrastructure/scripts/backup-postgres.sh` daily with `BACKUP_ENCRYPTION_KEY` stored in your secret manager and copy `.dump.enc` + `.sha256` to a private off-site bucket.
- Run `infrastructure/scripts/verify-restore-postgres.sh` weekly against a disposable `_verify` database.
