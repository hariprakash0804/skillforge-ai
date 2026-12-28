# SkillForge AI — Phase 19: Production Readiness Report

**Date:** 2026-12-28  
**Overall Launch Readiness Decision:** **GO FOR CONTROLLED BETA ONLY (with staging proxy + migrations completed first)** — **NO-GO for unrestricted public GA** until external infrastructure (`R2`, `ClamAV`, `SMTP`, `Judge0`, automated backups, alerts, and framework major upgrades) is provisioned and live-verified.

---

## 1. Readiness Scorecard

| Domain | Status | Evidence |
| :--- | :--- | :--- |
| Core Auth, RBAC, Multi-Tenant Isolation | **PASS (Locally & E2E)** | Argon2id, atomic refresh-token reuse revocation, CSRF Origin check, self-deletion `403`, Phase 17 E2E (`41/41` per-spec) |
| Stage 16.1 Auth Action UI (`/reset-password`, `/verify-email`, `/forgot-password`) | **PASS (Locally)** | Implemented + backend email links updated + Vitest unit tests passing |
| Live Staging Health & Headers | **PASS (Read-Only Probe)** | Vercel `200`, Render `/health`, `/health/live`, `/health/ready` `200`, Neon connected (`347 ms`), HSTS/CSP/CORS untrusted-origin block verified |
| Live Cross-Site Refresh Cookie | **ACTION REQUIRED (F-01)** | Render returns `SameSite=Lax`; configure Vercel `API_PROXY_TARGET` + `NEXT_PUBLIC_API_URL=/api/v1` (or custom domain) |
| Database Migrations | **ACTION REQUIRED** | 3 additive migrations pending on Neon staging (`120000`, `130000`, `140000`) |
| Production Dependency Audit | **CONDITIONAL PASS** | `0` Critical; `8` High / `6` Moderate (semver-major NestJS 12 / Next 16 upgrade planned post-beta) |
| Secrets Hygiene | **PASS** | `0` tracked `.env` files; `0` hardcoded secret patterns in source |
| Observability & Error Handling | **PASS (Code Live on Render)** | `x-request-id` & `GlobalExceptionFilter` confirmed on live Render; external webhook alerting `NOT TESTED` |
| Private File Storage & Malware Scan | **SAFELY DISABLED** | Fail-closed (`STORAGE_ALLOW_PRODUCTION_UPLOADS=false`); live R2 + ClamAV `NOT TESTED` |
| Coding Execution (Judge0 CE) | **SAFELY BLOCKED** | Zero unsafe local code exec; live Judge0 sandbox `NOT TESTED` |
| Transactional Email (SMTP) | **EXTERNAL INFRA REQUIRED** | Code & templates ready (`EMAIL_PROVIDER=mock` locally); live SMTP `NOT TESTED` |
| AI Features (Gemini / Ollama) | **MOCK-READY / LIVE UNVERIFIED** | `x-goog-api-key`, Zod validation, prompt-injection stripping, mandatory human review; live provider calls `NOT TESTED` |
| Database Backups & Restore Drill | **NOT TESTED LIVE** | Encrypted `pg_dump` / restore scripts ready; live drill requires `pg_dump`/`pg_restore` CLI |
| Load Testing (`k6`) & Lighthouse | **NOT TESTED** | Suite ready (`skillforge-k6.js`); CLIs absent on local Windows host |

---

## 2. Mandatory Pre-Beta Operator Checklist (Must Complete Before Inviting External Users)
1. **Apply 3 pending Prisma migrations** to Neon staging/beta using `DIRECT_URL` (`npx prisma migrate deploy --schema apps/api/prisma/schema.prisma`):
   - `20261228120000_add_stored_files`
   - `20261228130000_add_auth_action_tokens`
   - `20261228140000_add_performance_indexes`
2. **Fix cross-site refresh cookies (F-01):** Set `API_PROXY_TARGET=https://skillforge-ai-4zq3.onrender.com` and `NEXT_PUBLIC_API_URL=/api/v1` on Vercel and redeploy; verify browser reload stays signed in!
3. **Confirm `TRUST_PROXY=true`** on Render so `ThrottlerGuard` isolates real client IPs behind Cloudflare/Render.
4. **Verify Stage 16.1 token flows on staging DB** after migrations apply (request reset, reset password, verify email, resend link).
5. **Keep unsafe unbacked features disabled:** Leave `STORAGE_ALLOW_PRODUCTION_UPLOADS=false` and `JUDGE0_API_URL` blank until real ClamAV+R2 and isolated Judge0 CE hosts exist.
6. **Configure free-tier uptime alerts:** Point UptimeRobot / Better Stack at `/api/v1/health/live` and `/api/v1/health/ready`, and optionally set `ALERT_WEBHOOK_URL` / `ERROR_TRACKING_WEBHOOK_URL`.
7. **Run backup/restore drill** on a host with `pg_dump`/`pg_restore` before storing real user data.
