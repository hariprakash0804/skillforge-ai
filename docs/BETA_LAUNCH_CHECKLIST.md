# SkillForge AI — Controlled Beta Launch Checklist

**Date:** 2026-12-28  
Status labels: `PASS` | `FAIL` | `BLOCKED` | `NOT TESTED`

| Domain | Check Item | Status | Evidence / Action |
| :--- | :--- | :--- | :--- |
| **Deployment** | Vercel frontend responds `HTTP 200` over HTTPS | **PASS** | Live probe `2026-12-28T09:37:31Z` |
| **Deployment** | Render API `/health`, `/health/live`, `/health/ready` return `200` | **PASS** | Neon connected (`347 ms` RTT), `x-request-id` live |
| **Deployment** | Vercel same-origin API proxy (`API_PROXY_TARGET` + `NEXT_PUBLIC_API_URL=/api/v1`) | **BLOCKED (F-01)** | Live `GET vercel.../api/v1/health/live` returned `404`; operator must set env vars in Vercel Dashboard & redeploy |
| **Deployment** | Confirm `TRUST_PROXY=true` on Render | **NOT TESTED** | Verify in Render Dashboard so rate limits isolate per client IP |
| **Database** | Local migrations `11/11` applied on `skillforge_e2e_test` | **PASS** | Verified with `prisma migrate deploy` + `EXPLAIN ANALYZE` |
| **Database** | 3 pending migrations applied on Neon staging (`DIRECT_URL`) | **BLOCKED** | Neon `DIRECT_URL` not available locally; operator confirmation/action required (`120000`, `130000`, `140000`) |
| **Database** | Idempotent beta demo seed script (`seed-beta-demo.ts`) verified locally | **PASS** | Safe prod-abort + double-run idempotency test executed on `skillforge_e2e_test` |
| **Auth** | Local login, refresh rotation, reuse revocation, logout, reset-password, verify-email | **PASS** | Jest + Vitest (`5/5`, `15/15`) + Playwright E2E suites |
| **Auth** | Live staging end-to-end auth flows (#1–#12) | **NOT TESTED** | Blocked behind F-01 Vercel proxy, pending Neon migration `130000`, and SMTP |
| **Org Workflows** | Org registration, members, invites, question bank, publish, analytics, CSV | **PASS (Local)** | Phase 17 `organization.spec.ts` (`5/5`) + analytics unit tests |
| **Candidate Workflows** | Portal, instructions, timer, autosave, flag, submit, results | **PASS (Local)** | Phase 17 `candidate.spec.ts` (`6/6`) + `assessment-integrity.spec.ts` (`4/4`) |
| **Security** | Secret hygiene scan (`0` `.env` tracked, `0` hardcoded secrets) | **PASS** | Verified via `git ls-files` + `git grep` |
| **Security** | CORS allowlist blocks untrusted origin (`https://evil.example.com`) | **PASS (Live)** | No `access-control-allow-origin` echoed |
| **Security** | Production `npm audit --omit=dev` | **PASS (Conditional)** | `0` Critical, `8` High, `6` Moderate (NestJS 12 / Next 16 deferred post-beta) |
| **Security** | Resume uploads fail-closed (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false`) | **PASS (Design)** | Live R2 + ClamAV not provisioned; uploads safely disabled |
| **Security** | Coding sandbox safely `BLOCKED` without Judge0 CE | **PASS (Design)** | Zero unsafe local execution paths |
| **Privacy** | Privacy/consent/retention engineering review complete | **PASS** | [PRIVACY_AND_DATA_RETENTION_REVIEW.md](file:///d:/skillforge-ai/docs/PRIVACY_AND_DATA_RETENTION_REVIEW.md); legal review required before GA |
| **Monitoring** | Structured JSON logs, `GlobalExceptionFilter`, `GET /admin/monitoring` | **PASS (Code)** | Live `x-request-id` confirmed on Render |
| **Monitoring** | External uptime monitor & alert webhook | **NOT TESTED** | Requires external account (`UptimeRobot` / `ALERT_WEBHOOK_URL`) |
| **Backups** | Backup & restore scripts exist (`infrastructure/scripts/`) | **PASS (Scripts)** | Live `pg_dump`/`pg_restore` drill **`NOT TESTED`** (binaries absent locally) |
| **Support** | Incident guide, org guide, candidate guide, metrics framework | **PASS** | All Phase 20 guides created in `docs/` |
| **Final Approval** | Operator signs off F-01 proxy + Neon migrations + beta orgs notified | **BLOCKED** | Awaiting operator actions |
