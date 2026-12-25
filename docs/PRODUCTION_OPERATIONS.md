# Production Operations Runbook

## Health & Monitoring Endpoints
- **Liveness / DB Health:** `GET /api/v1/health` (returns `status: "ok"` when PostgreSQL ping succeeds).
- **Platform Monitoring (SUPER_ADMIN only):** `GET /api/v1/admin/monitoring` (DB status, uptime, AI provider, Judge0 configuration flag, evaluation queue counts, active worker leases, dead-letter jobs).

## Operational Tasks
- **Stale evaluation job recovery:** Run `EvaluationWorker.recoverStaleJobs()` on a schedule (e.g., every 5 minutes) to requeue expired `RUNNING` worker leases or move exhausted jobs to `DEAD_LETTER`.
- **Logging:** NestJS structured logger prints warnings for refresh-token reuse, stale worker leases, and database connectivity failures without exposing secrets, passwords, or raw DB credentials.
- **External monitoring (not yet connected):** Connect Sentry (error tracking) and Uptime Kuma / Better Stack (HTTP health polling) before going live with real users.

## Incident Response
1. Check `GET /api/v1/health` and `GET /api/v1/admin/monitoring`.
2. Verify container status and logs (`docker compose -f docker-compose.prod.yml logs -f api web postgres`).
3. To roll back a bad release, re-deploy the previous immutable image tag from GHCR via `.github/workflows/cd.yml`.
4. For suspected account compromise, suspend the user via `PATCH /api/v1/admin/users/:userId/status` (immediately revokes all refresh tokens AND blocks unexpired access tokens).
