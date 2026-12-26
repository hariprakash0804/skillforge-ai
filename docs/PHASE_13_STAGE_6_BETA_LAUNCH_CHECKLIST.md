# Phase 13 — Stage 6: Controlled Beta Launch Checklist

**Date:** 2026-12-26  
**Recommendation:** **CONDITIONAL GO for Internal / Mock-Mode Beta** · **NO-GO for External Public Production** until `BLOCKED` and `NOT TESTED` items below are verified on live infrastructure.

| Category | Item | Status | Evidence / Blocker |
| :--- | :--- | :--- | :--- |
| Security & Auth | Argon2id, rotating HTTP-only refresh cookies, reuse detection, CSRF origin check, self-delete/PATCH protection | **PASS** | Verified in unit tests (`auth.service.spec.ts`, `stage2-security.spec.ts`, `organizations.service.spec.ts`) |
| Security & Auth | Global `APP_GUARD` throttling + exam-safe overrides + HTTP security headers | **PASS** | Verified in Stage 1 & Stage 2 audits, `next.config.js`, `main.ts` |
| Tenant Isolation & RBAC | `OrgMembershipGuard` + active-member check in `EvaluationService` | **PASS** | Verified across all 12 controllers + `stage2-security.spec.ts` |
| Production Deps | Zero critical production advisories | **PASS** | `npm audit --omit=dev`: `critical: 0` (`nodemailer@11.3.0` clean) |
| Production Deps | High/Moderate NestJS 10 & Next.js 15 advisories | **BLOCKED** | Requires dedicated major upgrades (`NestJS 12`, `Next.js 16`) |
| Frontend QA | `typecheck`, `typecheck:test`, `lint:eslint`, Vitest, `next build` | **PASS** | All green (`11/11` Vitest, `36/36` static pages) |
| Frontend QA | Interactive live Chrome visual/hydration check | **NOT TESTED** | `chrome_devtools` MCP unavailable; Playwright not installed |
| Database | Prisma schema, live PostgreSQL integration tests | **PASS** | `db.integration.spec.ts` (`2/2` pass) |
| Database Backups | Automated `pg_dump` + disposable restore drill | **NOT TESTED** | Scripts ready; `pg_dump`/`pg_restore` not installed on this host |
| File Storage | Magic-byte checks, path-traversal block, SigV4 presigned URLs | **PASS (unit)** | `storage.service.spec.ts` (`8/8` pass) |
| File Storage | Live S3 / Cloudflare R2 private bucket integration | **BLOCKED** | Requires bucket credentials (`S3_*`) |
| Malware Scanning | Fail-closed ClamAV `INSTREAM` client & EICAR rejection | **PASS (unit)** | `storage.service.spec.ts` |
| Malware Scanning | Live ClamAV daemon (`clamd`) verification | **BLOCKED** | Requires deployed ClamAV host (`CLAMAV_HOST`) |
| Transactional Email | Patched `nodemailer@11.3.0`, 6 templates, XSS escaping, safe URLs | **PASS (unit)** | `email.service.spec.ts` (`8/8` pass) |
| Transactional Email | Live SMTP delivery + SPF/DKIM/DMARC | **BLOCKED** | Requires SMTP provider credentials (`EMAIL_PROVIDER=smtp`) |
| Coding Sandbox | Hardened async Judge0 adapter + candidate sanitization | **PASS (unit)** | `coding-evaluation.spec.ts` (`9/9` pass) |
| Coding Sandbox | Live isolated Judge0 CE sandbox test | **BLOCKED** | Returns `BLOCKED` safely until `JUDGE0_API_URL` is provisioned |
| AI Providers | Provider abstraction, Zod validation, quotas (Mock/Gemini/Ollama) | **PASS (unit)** | `ai.spec.ts` green; live Gemini/Ollama keys optional |
| Observability | Structured JSON logs, redaction, request IDs, `/health/live`, `/health/ready` | **PASS (unit)** | `observability.spec.ts` green |
| Alerting | External webhook alert delivery | **BLOCKED** | Requires `ALERT_WEBHOOK_URL` connected to PagerDuty/Slack/Opsgenie |
| Performance | k6 smoke/baseline/load execution | **NOT TESTED** | `k6` not installed; no staging target provisioned |
| Operations | Rollback procedure, incident runbook, privacy/terms pages | **PASS** | Documented in Stage 6 Runbook + `/privacy`, `/terms` |
