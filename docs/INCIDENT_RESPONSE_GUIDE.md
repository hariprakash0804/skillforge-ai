# SkillForge AI — Incident Response Guide (Controlled Beta)

**Date:** 2026-12-28  
**Key Endpoints:** `/api/v1/health/live` | `/api/v1/health/ready` | `GET /api/v1/admin/monitoring` (`SUPER_ADMIN`)

## 1. Severity Levels
- **SEV-1 (Critical):** Cross-tenant data leak, auth bypass, active credential compromise, API/DB completely down, malware scanner bypass. Response: immediate containment + rollback/pause beta.
- **SEV-2 (High):** Elevated `5xx` (`>= 2%`), failed assessment submissions, stuck evaluation worker queue, email outage blocking invites.
- **SEV-3 (Medium):** Slow queries / high p95 latency (`>= 1000 ms`), free-tier cold start, non-critical UI defect.

## 2. Playbooks by Failure Scenario

| Scenario | Immediate Triage | Containment / Mitigation | Recovery |
| :--- | :--- | :--- | :--- |
| **API downtime** | Probe `/health/live` & Render logs | Check recent deploy SHA; restart or roll back to previous GHCR SHA tag / Render deploy | Confirm `/health/ready` returns `200` |
| **Database outage** | Probe `/health/ready` (`503` = DB unreachable); check Neon status | Do **not** restart-loop API (`/health/live` stays `200`); verify pooled vs. `DIRECT_URL` | Restore Neon connectivity; verify active queries & pool latency |
| **Authentication failure spike** | Check `httpMetrics.counters.authFailures` & `429` logs | Confirm `TRUST_PROXY=true` on Render so rate limits isolate per client IP | Block offending IP at edge if credential stuffing |
| **Refresh-token compromise** | Inspect `audit_logs` & revocation logs | Trigger `logout-all` for affected user or suspend via `PATCH /admin/users/:id/status` (immediately revokes all refresh sessions!); rotate `JWT_REFRESH_SECRET` if systemic | Force re-login; notify affected org admin |
| **Tenant-isolation incident** | Identify affected `orgId`s & `requestId` from structured logs | **SEV-1:** Freeze affected endpoints/orgs immediately; preserve logs (no destructive edits) | Patch authorization guard, add regression E2E test, notify impacted orgs |
| **Data exposure / secret leak** | Identify leaked secret/key or exposed record | Rotate leaked credential immediately (never just delete from git); revoke sessions if JWT secret | Run secret scan, audit access logs, document postmortem |
| **Resume storage / malware incident** | Check `counters.storageFailures` / `malwareScanFailures` | Verify `STORAGE_ALLOW_PRODUCTION_UPLOADS=false` stays set (fail-closed); quarantine suspicious `StoredFile` rows | Never bypass ClamAV scanning to clear backlog |
| **AI provider failure** | Check `counters.aiErrors` & quota logs | Switch `AI_PROVIDER=mock` temporarily if external LLM quota/outage impacts UX | Confirm human review remains enforced on drafts |
| **Evaluation worker failure** | Inspect `GET /admin/monitoring` `queue` (`oldestQueuedJobAgeSeconds`, `deadLetter`) | Confirm unique worker IDs (`hostname-pid-uuid8`); call `recoverStaleJobs()` / re-evaluate safely via idempotency keys | Monitor dead-letter count back to `0` |
| **Backup restoration** | Confirm target is a **disposable recovery DB** first | Use `infrastructure/scripts/verify-restore-postgres.sh` on custom-format `pg_dump` | Verify row counts & schema before cutover; **never** run `prisma migrate reset` on prod |

## 3. Rollback Procedure
1. **Frontend (Vercel):** Promote the previous known-good deployment in Vercel Dashboard.
2. **Backend (Render / GHCR):** Roll back Render image/deploy to the previous verified commit SHA tag.
3. **Database:** Additive migrations (`CREATE INDEX`, new nullable columns/tables) remain backwards-compatible with previous app versions; never drop columns blindly during an outage.

## 4. Communication & Escalation
- Always share **impact, start time, workaround, and ETA** — never share raw stack traces, secret names/values, or other tenants' data.
- Capture a short postmortem within 48 hours of any SEV-1/SEV-2 incident (root cause, timeline, regression test added).
