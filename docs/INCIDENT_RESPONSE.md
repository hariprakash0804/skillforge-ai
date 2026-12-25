# SkillForge AI — Incident Response Runbook

## Severity Levels
- **SEV-1 (Critical):** Complete outage, suspected data breach, cross-tenant leakage, or compromised secrets.
- **SEV-2 (High):** Evaluation queue stalled, auth refresh failures, DB connectivity degraded.
- **SEV-3 (Medium):** Single integration down (AI provider, Judge0, email).

## Immediate Containment
1. Check `GET /api/v1/health` and `GET /api/v1/admin/monitoring` (requires `SUPER_ADMIN`).
2. **Suspected compromised user:** Suspend immediately via `PATCH /api/v1/admin/users/:userId/status` (`status: SUSPENDED`). This atomically revokes all active refresh tokens **and** causes `JwtAuthGuard` to reject any unexpired access token immediately (`401`).
3. **Suspected secret leak:** Rotate `JWT_ACCESS_SECRET` / `JWT_REFRESH_SECRET` (invalidates all active tokens), rotate DB/AI keys, and redeploy.
4. **Bad release:** Re-run `.github/workflows/cd.yml` via `workflow_dispatch` with the previous immutable image SHA tag from GHCR.
5. **Database corruption / bad migration:** Restore the latest verified `pg_dump` snapshot into a fresh database, verify counts, then switch traffic.
